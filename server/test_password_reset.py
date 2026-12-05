import os
import secrets
import unittest
from unittest.mock import patch
from uuid import uuid4

from app import create_app
from db import connect
from password_reset import InvalidResetToken
from security import hash_password, verify_password

ORIGIN = {'Origin': 'http://localhost:3000'}


class PasswordResetTests(unittest.TestCase):
    def setUp(self):
        self.client = create_app({'TESTING': True, 'APP_ORIGIN': ORIGIN['Origin']}).test_client()

    def test_missing_email_configuration_returns_clear_error(self):
        with patch('password_reset.mail_configured', return_value=False):
            response = self.client.post('/api/auth/password-reset/request', json={'email': 'reader@example.com'}, headers=ORIGIN)
        self.assertEqual(response.status_code, 503)

    def test_existing_and_unknown_email_have_identical_response_without_token(self):
        with patch('password_reset.mail_configured', return_value=True), \
                patch('password_reset.query', side_effect=[[{'id': 'reader'}], []]), \
                patch('password_reset.MAIL_EXECUTOR.submit') as submit, \
                patch('password_reset.MAIL_SLOTS') as slots:
            slots.acquire.return_value = True
            first = self.client.post('/api/auth/password-reset/request', json={'email': 'reader@example.com'}, headers=ORIGIN)
            second = self.client.post('/api/auth/password-reset/request', json={'email': 'unknown@example.com'}, headers=ORIGIN)
            self.assertEqual(first.status_code, 200)
            self.assertEqual(first.json, second.json)
            self.assertNotIn('token', first.json)
            self.assertEqual(submit.call_count, 1)

    def test_confirmation_rejects_missing_token_and_short_password(self):
        with patch('password_reset.consume_reset') as consume:
            for data in ({'password': 'new-password'}, {'token': 'a' * 64, 'password': 'short'}):
                response = self.client.post('/api/auth/password-reset/confirm', json=data, headers=ORIGIN)
                self.assertEqual(response.status_code, 400)
            consume.assert_not_called()

    def test_invalid_or_consumed_token_never_returns_success(self):
        with patch('password_reset.consume_reset', side_effect=InvalidResetToken()):
            response = self.client.post('/api/auth/password-reset/confirm', json={'token': 'a' * 64, 'password': 'new-password'}, headers=ORIGIN)
        self.assertEqual(response.status_code, 400)

    def test_reset_requires_allowed_origin(self):
        response = self.client.post('/api/auth/password-reset/confirm', json={}, headers={'Origin': 'https://other.example'})
        self.assertEqual(response.status_code, 403)

    def test_request_rate_limit(self):
        with patch('password_reset.mail_configured', return_value=False):
            for _ in range(5):
                self.client.post('/api/auth/password-reset/request', json={'email': 'reader@example.com'}, headers=ORIGIN)
            self.assertEqual(self.client.post('/api/auth/password-reset/request', json={'email': 'reader@example.com'}, headers=ORIGIN).status_code, 429)


@unittest.skipUnless(os.getenv('RUN_DB_TESTS') == '1', 'Requer MariaDB local e RUN_DB_TESTS=1')
class PasswordResetDatabaseTests(unittest.TestCase):
    def setUp(self):
        self.connection = connect()
        self.user_id = str(uuid4())
        self.email = f'{self.user_id}@example.invalid'
        self.client = create_app({'TESTING': True, 'APP_ORIGIN': ORIGIN['Origin']}).test_client()
        with self.connection.cursor() as cursor:
            cursor.execute('INSERT INTO users (id, email, password_hash, metadata) VALUES (%s,%s,%s,%s)',
                           (self.user_id, self.email, hash_password('old-test-password'), '{}'))
            cursor.execute('INSERT INTO capitulos_lidos (user_id, livro, capitulo) VALUES (%s,%s,%s)', (self.user_id, 'Salmos', 1))
            cursor.execute('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (%s,%s,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY))', (secrets.token_hex(32), self.user_id))

    def tearDown(self):
        with self.connection.cursor() as cursor:
            cursor.execute('DELETE FROM users WHERE id=%s', (self.user_id,))
        self.connection.close()

    def request_link(self):
        with patch('password_reset.mail_configured', return_value=True), \
                patch('password_reset.send_reset_email') as send, \
                patch('password_reset.MAIL_EXECUTOR.submit', side_effect=lambda fn, *args: fn(*args)):
            response = self.client.post('/api/auth/password-reset/request', json={'email': self.email}, headers=ORIGIN)
            self.assertEqual(response.status_code, 200)
            link = send.call_args.args[1]
            return link.split('#token=')[1]

    def test_full_flow_single_use_sessions_revoked_progress_preserved(self):
        token = self.request_link()
        with self.connection.cursor() as cursor:
            cursor.execute('SELECT token_hash FROM password_reset_tokens WHERE user_id=%s', (self.user_id,))
            self.assertNotEqual(cursor.fetchone()['token_hash'], token)
        response = self.client.post('/api/auth/password-reset/confirm', json={'token': token, 'password': 'new-test-password'}, headers=ORIGIN)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.post('/api/auth/password-reset/confirm', json={'token': token, 'password': 'another-test-password'}, headers=ORIGIN).status_code, 400)
        with self.connection.cursor() as cursor:
            cursor.execute('SELECT password_hash FROM users WHERE id=%s', (self.user_id,))
            stored = cursor.fetchone()['password_hash']
            self.assertTrue(verify_password('new-test-password', stored))
            self.assertFalse(verify_password('old-test-password', stored))
            cursor.execute('SELECT COUNT(*) AS total FROM sessions WHERE user_id=%s', (self.user_id,))
            self.assertEqual(cursor.fetchone()['total'], 0)
            cursor.execute('SELECT COUNT(*) AS total FROM capitulos_lidos WHERE user_id=%s', (self.user_id,))
            self.assertEqual(cursor.fetchone()['total'], 1)
        for password, status in [('old-test-password', 401), ('new-test-password', 200)]:
            self.assertEqual(self.client.post('/api/auth/login', json={'email': self.email, 'password': password}, headers=ORIGIN).status_code, status)

    def test_expired_token_cannot_change_password(self):
        token = self.request_link()
        with self.connection.cursor() as cursor:
            cursor.execute('UPDATE password_reset_tokens SET expires_at=DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 MINUTE) WHERE user_id=%s', (self.user_id,))
        response = self.client.post('/api/auth/password-reset/confirm', json={'token': token, 'password': 'new-test-password'}, headers=ORIGIN)
        self.assertEqual(response.status_code, 400)


if __name__ == '__main__':
    unittest.main()
