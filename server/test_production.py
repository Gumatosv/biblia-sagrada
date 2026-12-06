import os
import unittest
from unittest.mock import patch

from production import create_application


class ProductionTests(unittest.TestCase):
    def test_production_refuses_http_and_insecure_cookies(self):
        for origin, secure in [('http://app.example', 'true'), ('https://app.example', 'false')]:
            with self.subTest(origin=origin, secure=secure), patch.dict(os.environ, {'APP_ORIGIN': origin, 'COOKIE_SECURE': secure}):
                with self.assertRaises(RuntimeError):
                    create_application()

    def test_proxy_ip_is_used_and_external_origin_stays_blocked(self):
        config = {'APP_ORIGIN': 'https://app.example', 'COOKIE_SECURE': 'true',
                  'DB_HOST': 'db', 'DB_USER': 'bibliavida', 'DB_NAME': 'bibliavida', 'DB_PASSWORD': 'test-only'}
        with patch.dict(os.environ, config), patch('app.query', return_value=[]):
            app = create_application()
            client = app.test_client()
            response = client.get('/api/auth/session', headers={'X-Forwarded-For': '192.0.2.12', 'X-Forwarded-Proto': 'https'})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(client.post('/api/auth/logout', headers={'Origin': 'https://other.example'}).status_code, 403)
            response = client.post('/api/auth/logout', headers={'Origin': 'https://app.example'})
            self.assertEqual(response.status_code, 200)
            self.assertIn('Secure', response.headers['Set-Cookie'])
