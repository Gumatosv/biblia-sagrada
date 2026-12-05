import io
import smtplib
import ssl
import unittest
from contextlib import redirect_stdout
from unittest.mock import MagicMock, patch

import setup_gmail
from smtp_transport import open_smtp


class SetupGmailTests(unittest.TestCase):
    def test_failed_465_uses_587_and_saves_only_after_login(self):
        smtp = MagicMock()
        smtp.__enter__.return_value = smtp
        with patch('pathlib.Path.exists', return_value=True), \
                patch('builtins.input', return_value='reader@gmail.com'), \
                patch('setup_gmail.getpass', return_value='test-secret'), \
                patch('setup_gmail.open_smtp', side_effect=[TimeoutError(), smtp]) as connection, \
                patch('setup_gmail.set_key') as save, redirect_stdout(io.StringIO()) as output:
            self.assertEqual(setup_gmail.main(), 0)
        self.assertEqual(connection.call_args_list[1].args, ('smtp.gmail.com', 587))
        smtp.login.assert_called_once_with('reader@gmail.com', 'test-secret')
        self.assertTrue(any(call.args[1:] == ('SMTP_PORT', '587') for call in save.call_args_list))
        self.assertNotIn('test-secret', output.getvalue())

    def test_network_failure_does_not_ask_for_password_or_save(self):
        with patch('pathlib.Path.exists', return_value=True), \
                patch('builtins.input', return_value='reader@gmail.com'), \
                patch('setup_gmail.getpass') as prompt, \
                patch('setup_gmail.open_smtp', side_effect=PermissionError(13, 'private-details')), \
                patch('setup_gmail.set_key') as save, redirect_stdout(io.StringIO()):
            self.assertEqual(setup_gmail.main(), 1)
        prompt.assert_not_called()
        save.assert_not_called()

    def test_authentication_error_is_distinguished_from_network_error(self):
        smtp = MagicMock()
        smtp.__enter__.return_value = smtp
        smtp.login.side_effect = smtplib.SMTPAuthenticationError(535, b'private server details')
        with patch('pathlib.Path.exists', return_value=True), \
                patch('builtins.input', return_value='reader@gmail.com'), \
                patch('setup_gmail.getpass', return_value='test-secret'), \
                patch('setup_gmail.open_smtp', return_value=smtp), \
                patch('setup_gmail.set_key') as save, redirect_stdout(io.StringIO()) as output:
            self.assertEqual(setup_gmail.main(), 1)
        self.assertIn('535', output.getvalue())
        self.assertNotIn('private server details', output.getvalue())
        save.assert_not_called()

    def test_port_587_requires_starttls_with_certificate_verification(self):
        with patch('smtp_transport.smtplib.SMTP') as factory:
            smtp = factory.return_value
            self.assertIs(open_smtp('smtp.gmail.com', 587), smtp)
            context = smtp.starttls.call_args.kwargs['context']
            self.assertTrue(context.check_hostname)
            self.assertEqual(context.verify_mode, ssl.CERT_REQUIRED)

    def test_certificate_failure_never_falls_back_to_plaintext(self):
        with patch('smtp_transport.smtplib.SMTP') as factory:
            smtp = factory.return_value
            smtp.starttls.side_effect = ssl.SSLCertVerificationError('invalid certificate')
            with self.assertRaises(ssl.SSLCertVerificationError):
                open_smtp('smtp.gmail.com', 587)
            smtp.close.assert_called_once()


if __name__ == '__main__':
    unittest.main()
