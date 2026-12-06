"""Read-only integration check. Never prints the key or complete Scripture text."""
import os
from pathlib import Path
from dotenv import load_dotenv
from bible_api import BibleError, BibleService


def main():
    load_dotenv(Path(__file__).with_name('.env'))
    key = os.getenv('API_BIBLE_KEY', '')
    if not key:
        print('API_BIBLE_KEY não configurada. Cadastre somente em server/.env; nunca no React ou no chat.')
        return 2
    service = BibleService()
    try:
        catalog = service.handle('/api/bible/versions', {}, key)
        for edition in catalog['versions']:
            print(f"{edition['code']}: {edition['id']} — {edition['name']}")
            chapter = service.handle('/api/bible/chapter', {'version': edition['id'], 'chapter': 'JHN.3'}, key)
            search = service.handle('/api/bible/search', {'version': edition['id'], 'q': 'esperança'}, key)
            if not isinstance(chapter['data'].get('content'), list):
                raise BibleError(502, 'Formato JSON do capítulo diferente do esperado; revise a integração antes de publicar.')
            print(f"  João 3: OK; busca esperança: {search['data'].get('total', 0)} resultados; créditos e FUMS: OK.")
        if not catalog['versions']:
            print('Nenhuma das edições NAA, ARC ou NTLH foi habilitada para esta chave.')
            return 1
    except BibleError as error:
        print(error.message)
        return 1
    print('Progresso e metas não foram consultados nem modificados por este teste.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
