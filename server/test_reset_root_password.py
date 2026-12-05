import io
from contextlib import redirect_stdout
from types import SimpleNamespace
import unittest
from unittest.mock import patch, MagicMock

import reset_root_password as reset


class ResetRootTests(unittest.TestCase):
    def run_reset(self, access, passwords):
        output = io.StringIO()
        with patch.object(reset.sys, 'platform', 'win32'), \
                patch.object(reset.ctypes, 'windll', create=True) as windows, \
                patch.object(reset, 'find_client', return_value='mariadb.exe'), \
                patch.object(reset, 'execute', side_effect=access) as execute, \
                patch.object(reset, 'getpass', side_effect=passwords) as prompt, \
                patch.object(reset.pymysql, 'connect', return_value=MagicMock()), redirect_stdout(output):
            windows.shell32.IsUserAnAdmin.return_value = True
            status = reset.main()
        return status, execute, prompt, output.getvalue()

    def test_refused_access_never_prompts_or_changes_password(self):
        status, execute, prompt, output = self.run_reset([SimpleNamespace(returncode=1, stdout='')], [])
        self.assertEqual(status, 1)
        prompt.assert_not_called()
        self.assertEqual(execute.call_count, 1)

    def test_mismatch_never_sends_password_change(self):
        status, execute, prompt, output = self.run_reset([SimpleNamespace(returncode=0, stdout='root@localhost\n')], ['first-secret', 'second-secret'])
        self.assertEqual(status, 1)
        self.assertEqual(execute.call_count, 1)
        self.assertNotIn('first-secret', output)

    def test_password_is_encoded_and_not_printed(self):
        password = "test-'secret\\á"
        status, execute, prompt, output = self.run_reset([
            SimpleNamespace(returncode=0, stdout='root@localhost\n'),
            SimpleNamespace(returncode=0, stdout=''),
        ], [password, password])
        self.assertEqual(status, 0)
        self.assertIn('0x' + password.encode('utf-8').hex(), execute.call_args.args[1])
        self.assertNotIn(password, output)


if __name__ == '__main__':
    unittest.main()
