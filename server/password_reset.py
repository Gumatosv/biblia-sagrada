"""Recuperação por e-mail com link de uso único e validade de 30 minutos."""
import os
import re
import secrets
import time
from concurrent.futures import ThreadPoolExecutor
from email.message import EmailMessage
from threading import BoundedSemaphore, Lock
from urllib.parse import urlsplit

from flask import jsonify, request

from db import connect, query
from security import digest, hash_password
from smtp_transport import open_smtp

MAIL_EXECUTOR = ThreadPoolExecutor(max_workers=2, thread_name_prefix='reset-mail')
MAIL_SLOTS = BoundedSemaphore(20)


class InvalidResetToken(Exception):
    pass


def mail_configured():
    return all(os.getenv(key) for key in ('SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM'))


def send_reset_email(email, link):
    message = EmailMessage()
    message['Subject'] = 'Redefina sua senha — Bibliavida'
    message['From'] = os.environ['SMTP_FROM']
    message['To'] = email
    message.set_content('Você solicitou uma nova senha para sua conta Bibliavida.\n\n'
                        f'Abra este link para escolher sua nova senha:\n{link}\n\n'
                        'O link é válido por 30 minutos e pode ser usado uma única vez.\n'
                        'Se você não fez este pedido, ignore esta mensagem. Sua senha não foi alterada.')
    with open_smtp(os.environ['SMTP_HOST'], int(os.getenv('SMTP_PORT', '465'))) as smtp:
        smtp.login(os.environ['SMTP_USER'], os.environ['SMTP_PASSWORD'])
        smtp.send_message(message)


def consume_reset(token, password):
    """Atualiza senha, consome todos os links e revoga sessões em uma transação."""
    hashed = digest(token)
    password_hash = hash_password(password)
    connection = connect()
    try:
        connection.begin()
        with connection.cursor() as cursor:
            cursor.execute('SELECT user_id FROM password_reset_tokens WHERE token_hash=%s '
                           'AND expires_at > UTC_TIMESTAMP()', (hashed,))
            row = cursor.fetchone()
            if not row:
                raise InvalidResetToken()
            user_id = row['user_id']
            # Serializa trocas da mesma conta antes de consumir qualquer link.
            cursor.execute('SELECT id FROM users WHERE id=%s FOR UPDATE', (user_id,))
            if not cursor.fetchone():
                raise InvalidResetToken()
            cursor.execute('SELECT user_id FROM password_reset_tokens WHERE token_hash=%s '
                           'AND expires_at > UTC_TIMESTAMP() FOR UPDATE', (hashed,))
            if not cursor.fetchone():
                raise InvalidResetToken()
            cursor.execute('UPDATE users SET password_hash=%s WHERE id=%s', (password_hash, user_id))
            cursor.execute('DELETE FROM sessions WHERE user_id=%s', (user_id,))
            cursor.execute('DELETE FROM password_reset_tokens WHERE user_id=%s', (user_id,))
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def register_password_reset(app):
    attempts = {}
    lock = Lock()

    def deliver(user_id, email, origin):
        with app.app_context():
            token = secrets.token_hex(32)
            try:
                query('DELETE FROM password_reset_tokens WHERE expires_at <= UTC_TIMESTAMP()')
                query('INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) '
                      'VALUES (%s, %s, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))', (digest(token), user_id))
                send_reset_email(email, f'{origin}/redefinir-senha#token={token}')
            except Exception as error:
                try:
                    query('DELETE FROM password_reset_tokens WHERE token_hash=%s', (digest(token),))
                except Exception:
                    pass
                app.logger.error('Falha no envio de recuperação: %s', type(error).__name__)
            finally:
                MAIL_SLOTS.release()

    def limited(key, maximum):
        with lock:
            now = time.monotonic()
            for expired in list(attempts):
                if attempts[expired]['until'] < now:
                    del attempts[expired]
            attempt = attempts.setdefault(key, {'count': 0, 'until': now + 900})
            attempt['count'] += 1
            return attempt['count'] > maximum

    @app.post('/api/auth/password-reset/request')
    def request_reset():
        if limited(('request', request.remote_addr), 5):
            return jsonify(message='Muitas solicitações. Aguarde 15 minutos e tente novamente.'), 429
        data = request.get_json()
        email = data.get('email') if isinstance(data, dict) else None
        email = email.strip().lower() if isinstance(email, str) else ''
        if len(email) > 254 or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email):
            return jsonify(message='Informe um e-mail válido.'), 400
        if not mail_configured():
            return jsonify(message='A recuperação por e-mail ainda não está disponível. Tente mais tarde.'), 503
        origin = app.config['APP_ORIGIN'].rstrip('/')
        parsed = urlsplit(origin)
        if parsed.scheme != 'https' and not (parsed.scheme == 'http' and parsed.hostname in ('localhost', '127.0.0.1')):
            return jsonify(message='A recuperação de senha está indisponível.'), 503
        response = {'message': 'Se este e-mail estiver cadastrado, você receberá um link para redefinir sua senha.'}
        # Mesma resposta para endereços inexistentes ou temporariamente limitados.
        if limited(('email', digest(email)), 3):
            return jsonify(response)
        users = query('SELECT id FROM users WHERE email=%s', (email,))
        if users and MAIL_SLOTS.acquire(blocking=False):
            # Entrega em segundo plano evita revelar a conta pelo tempo do SMTP.
            try:
                MAIL_EXECUTOR.submit(deliver, users[0]['id'], email, origin)
            except RuntimeError:
                MAIL_SLOTS.release()
        return jsonify(response)

    @app.post('/api/auth/password-reset/confirm')
    def confirm_reset():
        if limited(('confirm', request.remote_addr), 10):
            return jsonify(message='Muitas tentativas. Aguarde 15 minutos.'), 429
        data = request.get_json()
        token = data.get('token') if isinstance(data, dict) else None
        password = data.get('password') if isinstance(data, dict) else None
        if not isinstance(token, str) or not re.fullmatch(r'[a-f0-9]{64}', token):
            return jsonify(message='Este link é inválido ou expirou. Solicite um novo.'), 400
        if not isinstance(password, str) or not 8 <= len(password) <= 128:
            return jsonify(message='Use uma senha com 8 a 128 caracteres.'), 400
        try:
            consume_reset(token, password)
        except InvalidResetToken:
            return jsonify(message='Este link é inválido ou expirou. Solicite um novo.'), 400
        response = jsonify(message='Senha atualizada. Entre na sua conta com a nova senha.')
        response.set_cookie('bibliavida_session', '', max_age=0, httponly=True,
                            secure=app.config['COOKIE_SECURE'], samesite='Lax', path='/')
        return response
