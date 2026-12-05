"""Configura Gmail sem colocar a senha de app no chat ou no histórico do terminal."""
from getpass import getpass
from pathlib import Path
import re
import smtplib
import socket
import ssl

from dotenv import set_key
from smtp_transport import open_smtp


def explain_error(error):
    if isinstance(error, ssl.SSLCertVerificationError):
        print('O certificado da conexão não pôde ser verificado. Confira a data/hora do Windows e a inspeção de e-mail do antivírus.')
    elif isinstance(error, PermissionError):
        print('O Windows ou uma restrição de rede bloqueou a conexão SMTP.')
    elif isinstance(error, (TimeoutError, socket.timeout)):
        print('A conexão demorou demais. Confira sua internet, VPN ou bloqueio de SMTP na rede.')
    elif isinstance(error, socket.gaierror):
        print('Não foi possível localizar smtp.gmail.com. Confira a internet e o DNS.')
    elif isinstance(error, smtplib.SMTPServerDisconnected):
        print('O servidor encerrou a conexão durante a autenticação.')
    elif isinstance(error, smtplib.SMTPNotSupportedError):
        print('O servidor não ofereceu a autenticação ou a conexão segura necessária.')
    else:
        print('A conexão falhou:', type(error).__name__)
    # Código técnico sem mensagens do servidor que possam conter dados privados.
    code = getattr(error, 'smtp_code', None) or getattr(error, 'winerror', None) or getattr(error, 'errno', None)
    if code:
        print('Código técnico:', code)


def main():
    env = Path(__file__).with_name('.env')
    if not env.exists():
        print('Configure primeiro o banco: python setup_local.py')
        return 1
    print('Crie uma senha de app em https://myaccount.google.com/apppasswords')
    print('Ela é diferente da senha normal do Gmail. A digitação ficará oculta.')
    email = input('Gmail que enviará os links: ').strip().lower()
    if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email):
        print('Endereço inválido. Nenhuma configuração foi alterada.')
        return 1
    password = None
    selected_port = None
    for port in (465, 587):
        print(f'Testando conexão segura com o Gmail na porta {port}…')
        try:
            with open_smtp('smtp.gmail.com', port) as smtp:
                print('Conexão segura estabelecida.')
                if password is None:
                    password = ''.join(getpass('Senha de app do Google: ').split())
                    if not password:
                        print('Nenhuma senha informada. Configuração cancelada.')
                        return 1
                smtp.login(email, password)
            selected_port = port
            break
        except smtplib.SMTPAuthenticationError as error:
            print('O Gmail recusou o login. Use a senha de app de 16 caracteres desse mesmo endereço, não a senha normal do Gmail.')
            print('Código de autenticação:', error.smtp_code)
            return 1
        except (OSError, smtplib.SMTPException) as error:
            explain_error(error)
    if selected_port is None:
        print('Nenhuma configuração foi alterada. Envie as mensagens e códigos acima, sem a senha.')
        return 1
    for key, value in {'SMTP_HOST': 'smtp.gmail.com', 'SMTP_PORT': str(selected_port),
                       'SMTP_USER': email, 'SMTP_FROM': email, 'SMTP_PASSWORD': password}.items():
        set_key(str(env), key, value)
    print('Gmail configurado e autenticação verificada. Reinicie a API.')
    print('Depois abra http://localhost:3000/esqueci-senha e solicite o link.')
    return 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (KeyboardInterrupt, EOFError):
        print('\nConfiguração cancelada.')
