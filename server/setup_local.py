"""Configuração inicial local: execute no seu terminal e informe a senha root."""
from getpass import getpass
from pathlib import Path
import secrets
import sys

import pymysql


def main():
    directory = Path(__file__).resolve().parent
    env_path = directory / '.env'
    if env_path.exists():
        print('server/.env já existe. Nenhuma configuração foi substituída.')
        return 1

    print('Vamos criar o banco bibliavida e as tabelas do aplicativo.')
    print('Use a senha root escolhida na instalação do MariaDB.')
    password = getpass('Senha root (a digitação fica oculta): ')
    username = 'bibliavida_' + secrets.token_hex(4)
    app_password = secrets.token_urlsafe(32)
    connection = None
    try:
        connection = pymysql.connect(host='127.0.0.1', port=3306, user='root',
                                     password=password, charset='utf8mb4',
                                     autocommit=True, connect_timeout=5)
        with connection.cursor() as cursor:
            cursor.execute('CREATE DATABASE IF NOT EXISTS bibliavida CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
            connection.select_db('bibliavida')
            for statement in (directory / 'schema.sql').read_text(encoding='utf-8').split(';'):
                if statement.strip():
                    cursor.execute(statement)
            # A API usa uma conta própria; a senha root não será salva.
            for host in ('127.0.0.1', 'localhost'):
                cursor.execute('CREATE USER %s@%s IDENTIFIED BY %s', (username, host, app_password))
                cursor.execute('GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES '
                               'ON bibliavida.* TO %s@%s', (username, host))

        # Confere a conta do aplicativo antes de salvar a configuração.
        app_connection = pymysql.connect(host='127.0.0.1', port=3306, user=username,
                                         password=app_password, database='bibliavida',
                                         connect_timeout=5)
        try:
            with app_connection.cursor() as cursor:
                cursor.execute('SELECT COUNT(*) FROM users')
                cursor.fetchone()
        finally:
            app_connection.close()

        # Modo 'x' impede substituir um .env criado durante a execução.
        with env_path.open('x', encoding='utf-8') as env_file:
            env_file.write(f'DB_HOST=127.0.0.1\nDB_PORT=3306\nDB_USER={username}\n'
                           f'DB_PASSWORD={app_password}\nDB_NAME=bibliavida\n'
                           'PORT=3001\nAPP_ORIGIN=http://localhost:3000\nCOOKIE_SECURE=false\n')
        print('\nPronto! Banco, tabelas e server/.env configurados.')
        print('Tabelas: users, sessions, capitulos_lidos, metas_leitura.')
        print('Reinicie a API: Ctrl+C e npm.cmd run server na pasta biblia.')
        print('Depois, teste o cadastro em http://localhost:3000/cadastro.')
        return 0
    except pymysql.err.OperationalError as error:
        if error.args[0] == 1045:
            print('Acesso recusado. Confira a senha root e execute novamente.')
        elif error.args[0] == 2059 and 'auth_gssapi_client' in str(error):
            print('O MariaDB tentou autenticar pela conta do Windows (GSSAPI).')
            print('Isso pode ocorrer quando a senha root não é aceita.')
            print('Execute novamente e use a senha definida na instalação do MariaDB, não a senha do site.')
            print('Se não lembrar essa senha, interrompa e peça ajuda para recuperar o acesso.')
        else:
            print('Falha ao conectar ou configurar o MariaDB. Código:', error.args[0])
        return 1
    except pymysql.MySQLError as error:
        print('Falha ao preparar o banco. Código:', error.args[0])
        return 1
    except OSError:
        print('Não foi possível salvar server/.env. Confira as permissões da pasta.')
        return 1
    finally:
        if connection is not None:
            connection.close()


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (KeyboardInterrupt, EOFError):
        print('\nConfiguração interrompida.')
        sys.exit(1)
