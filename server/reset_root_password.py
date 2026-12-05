"""Redefine a senha usando acesso Windows já autorizado, sem desativar autenticação."""
import ctypes
from getpass import getpass
from pathlib import Path
import subprocess
import sys

import pymysql


def find_client():
    candidates = sorted(Path('C:/Program Files').glob('MariaDB */bin/mariadb.exe'))
    if not candidates:
        raise FileNotFoundError('Cliente MariaDB não encontrado.')
    return candidates[-1]


def execute(client, sql):
    # O SQL vai pela entrada padrão; senhas não entram nos argumentos do processo.
    return subprocess.run(
        [str(client), '--no-defaults', '--protocol=tcp', '--host=127.0.0.1',
         '--port=3306', '--user=root', '--skip-password', '--connect-timeout=5',
         '--batch', '--skip-column-names', '--default-character-set=utf8mb4'],
        input=sql, text=True, encoding='utf-8', errors='replace',
        capture_output=True, timeout=20,
    )


def main():
    if sys.platform != 'win32' or not ctypes.windll.shell32.IsUserAnAdmin():
        print('Abra o PowerShell com Executar como administrador e rode este comando novamente.')
        return 1
    client = find_client()
    result = execute(client, 'SELECT CURRENT_USER();\n')
    if result.returncode != 0 or not result.stdout.strip().startswith('root@'):
        print('O Windows não autorizou o acesso root. Nenhuma senha foi alterada.')
        print('Envie apenas esta mensagem para continuarmos a recuperação por outro método.')
        return 1

    print('Acesso administrativo confirmado pelo Windows.')
    print('Escolha uma nova senha root e guarde-a. A digitação fica oculta.')
    password = getpass('Nova senha root: ')
    confirmation = getpass('Repita a nova senha: ')
    if password != confirmation:
        print('As senhas não coincidem. Execute novamente; nada foi alterado.')
        return 1
    if len(password) < 8:
        print('Use pelo menos 8 caracteres. Execute novamente; nada foi alterado.')
        return 1

    # Hex evita problemas de aspas, barras e injeção no SQL.
    result = execute(client, f'SET PASSWORD = PASSWORD(0x{password.encode("utf-8").hex()});\n')
    if result.returncode != 0:
        print('Não foi possível alterar a senha. Nenhum detalhe contendo a senha será exibido.')
        return 1
    try:
        connection = pymysql.connect(host='127.0.0.1', port=3306, user='root',
                                     password=password, connect_timeout=5)
        connection.close()
    except pymysql.MySQLError:
        print('O comando de alteração foi aceito, mas a confirmação de login falhou.')
        print('Guarde a nova senha e informe esta mensagem antes de continuar.')
        return 1
    print('Senha root atualizada e login confirmado!')
    print('Agora execute: .\\server\\.venv\\Scripts\\python.exe .\\server\\setup_local.py')
    print('Quando pedir a senha root, use a nova senha.')
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (KeyboardInterrupt, EOFError):
        print('\nOperação interrompida. Se já havia enviado a nova senha, informe antes de tentar novamente.')
        sys.exit(1)
    except (OSError, subprocess.TimeoutExpired):
        print('Não foi possível concluir a operação. Informe esta mensagem antes de tentar novamente.')
        sys.exit(1)
