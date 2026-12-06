"""Empacota apenas o build estático e verifica credenciais locais antes do ZIP."""
import json
import os
from pathlib import Path
import re
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / 'build-public'


def main():
    info = json.loads((BUILD / 'release-info.json').read_text())
    online = info == {'mode': 'supabase', 'accounts': True, 'backend': 'supabase'}
    if not online and info != {'mode': 'reading-only', 'accounts': False, 'backend': False}:
        raise ValueError('Este pacote deve conter somente a versão pública de leitura.')
    sensitive = []
    if os.getenv('API_BIBLE_KEY'):
        sensitive.append(os.environ['API_BIBLE_KEY'].encode('utf-8'))
    for env_file in (ROOT / '.env', ROOT / 'server/.env'):
        if env_file.exists():
            for line in env_file.read_text(encoding='utf-8').splitlines():
                key, separator, value = line.partition('=')
                value = value.strip().strip('\"\'')
                # Supabase publishable keys are intentionally browser-safe.
                public_key = value.startswith('sb_publishable_') and 'SUPABASE' in key
                if separator and not public_key and re.search(r'PASSWORD|SECRET|TOKEN|KEY', key) and len(value) >= 10:
                    sensitive.append(value.encode('utf-8'))
    files = sorted(file for file in BUILD.rglob('*') if file.is_file())
    if len(files) > 1000:
        raise ValueError('O pacote excede o limite de arquivos para upload manual.')
    for file in files:
        relative = file.relative_to(BUILD)
        if file.is_symlink() or not file.resolve().is_relative_to(BUILD.resolve()):
            raise ValueError('Links para arquivos externos não são permitidos.')
        if file.name.startswith('.env') or file.suffix in ('.py', '.sql', '.map', '.msi', '.zip') or any(part in ('server', 'node_modules', '.venv', '.git') for part in relative.parts):
            raise ValueError(f'Arquivo privado ou desnecessário no build: {relative}')
        if file.stat().st_size > 25 * 1024 * 1024:
            raise ValueError(f'Arquivo excede 25 MiB: {relative}')
        if any(secret in file.read_bytes() for secret in sensitive):
            raise ValueError(f'Credencial local detectada no build: {relative}')
    output = ROOT / ('release/bibliavida-online.zip' if online else 'release/bibliavida-pwa.zip')
    output.parent.mkdir(exist_ok=True)
    with ZipFile(output, 'w', compression=ZIP_DEFLATED) as archive:
        for file in files:
            archive.write(file, file.relative_to(BUILD).as_posix())
    print(f'Pacote público verificado: {len(files)} arquivos, {output.stat().st_size:,} bytes.')
    print(f'Arquivo: {output.relative_to(ROOT)}')
    print('Supabase online: apenas chave publicável no frontend.' if online else 'Somente leitura. API, banco, configurações locais e credenciais não fazem parte do pacote.')


if __name__ == '__main__':
    main()
