"""Entrada de produção para API atrás de um único proxy privado (Caddy)."""
import os
from pathlib import Path
from urllib.parse import urlsplit

from werkzeug.middleware.proxy_fix import ProxyFix


def create_application():
    origin = os.getenv('APP_ORIGIN', '')
    parsed = urlsplit(origin)
    if (parsed.scheme != 'https' or not parsed.hostname or parsed.path not in ('', '/')
            or parsed.query or parsed.fragment or parsed.username or parsed.password):
        raise RuntimeError('APP_ORIGIN deve conter uma origem HTTPS válida.')
    if os.getenv('COOKIE_SECURE', '').lower() != 'true':
        raise RuntimeError('COOKIE_SECURE=true é obrigatório em produção.')
    for key in ('DB_PASSWORD', 'SMTP_PASSWORD'):
        file = os.getenv(f'{key}_FILE')
        if file:
            os.environ[key] = Path(file).read_text(encoding='utf-8').strip()
    if not all(os.getenv(key) for key in ('DB_HOST', 'DB_USER', 'DB_NAME', 'DB_PASSWORD')):
        raise RuntimeError('Configure a conexão privada com o banco antes de iniciar.')
    from app import create_app
    application = create_app({'APP_ORIGIN': origin.rstrip('/'), 'COOKIE_SECURE': True})
    # Só usar atrás de Caddy; a porta da API não é publicada no Compose.
    application.wsgi_app = ProxyFix(application.wsgi_app, x_for=1, x_proto=1, x_host=0)
    return application
