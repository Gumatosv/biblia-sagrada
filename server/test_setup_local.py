import io
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch

import pymysql
import setup_local


class SetupLocalTests(unittest.TestCase):
    def test_authentication_failures_explain_next_step_without_echoing_password(self):
        errors = [
            (1045, 'Access denied', 'Confira a senha root'),
            (2059, "Authentication plugin 'auth_gssapi_client' not configured", 'GSSAPI'),
        ]
        for code, detail, expected in errors:
            with self.subTest(code=code), patch('pathlib.Path.exists', return_value=False), \
                    patch('setup_local.getpass', return_value='secret-test-only'), \
                    patch('setup_local.pymysql.connect', side_effect=pymysql.err.OperationalError(code, detail)):
                output = io.StringIO()
                with redirect_stdout(output):
                    self.assertEqual(setup_local.main(), 1)
                self.assertIn(expected, output.getvalue())
                self.assertNotIn('secret-test-only', output.getvalue())


if __name__ == '__main__':
    unittest.main()
