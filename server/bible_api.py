"""Public Bible endpoints; provider credentials and content stay out of logs."""
import json
import os
import re
import time
import unicodedata
from collections import OrderedDict
from pathlib import Path
from threading import Lock
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, build_opener, HTTPRedirectHandler

from flask import jsonify, request

SCHEMA = json.loads((Path(__file__).parent.parent / 'src/data/apiBible.json').read_text(encoding='utf-8'))
BASE = 'https://rest.api.bible/v1'


class BibleError(Exception):
    def __init__(self, status, message):
        self.status, self.message = status, message


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def provider_get(key, path, params):
    if not key:
        raise BibleError(503, 'A leitura está aguardando a configuração da API.Bible no servidor.')
    req = Request(BASE + path + '?' + urlencode(params), headers={'api-key': key, 'Accept': 'application/json'})
    try:
        with build_opener(NoRedirect()).open(req, timeout=10) as response:
            raw = response.read(8 * 1024 * 1024 + 1)
            if len(raw) > 8 * 1024 * 1024:
                raise BibleError(502, 'Resposta da API.Bible excedeu o tamanho permitido.')
            result = json.loads(raw)
            if not isinstance(result, dict) or result.get('data') is None:
                raise ValueError()
            return result
    except HTTPError as error:
        if error.code == 429:
            raise BibleError(429, 'O limite de consultas da API.Bible foi atingido. Aguarde e tente novamente.') from None
        if error.code in (401, 403):
            raise BibleError(503, 'A API.Bible não autorizou esta edição. Verifique a chave e as edições liberadas no servidor.') from None
        if error.code == 404:
            raise BibleError(404, 'Esta passagem não está disponível na edição selecionada.') from None
        raise BibleError(503, 'API.Bible indisponível no momento. Tente novamente em instantes.') from None
    except (URLError, TimeoutError, OSError):
        raise BibleError(503, 'API.Bible indisponível no momento. Tente novamente em instantes.') from None
    except (ValueError, UnicodeError):
        raise BibleError(502, 'A API.Bible retornou uma resposta inválida. Tente novamente.') from None


def normalize(value):
    value = unicodedata.normalize('NFD', str(value or ''))
    return re.sub('[^A-Z0-9]', '', value.upper())


def enabled_editions(rows):
    enabled = []
    for edition in SCHEMA['editions']:
        aliases = {normalize(name) for name in [edition['code'], *edition['names']]}
        matches = sorted((row for row in rows if row.get('language', {}).get('id') == 'por'
                          and row.get('type', 'text') == 'text'
                          and re.fullmatch(r'[a-zA-Z0-9-]+', row.get('id', ''))
                          and any(normalize(row.get(field)) in aliases for field in ('abbreviation', 'abbreviationLocal', 'name', 'nameLocal'))), key=lambda row: row['id'])
        if matches:
            row = matches[0]
            enabled.append({'id': row['id'], 'code': edition['code'], 'name': row.get('nameLocal') or row.get('name') or edition['names'][0], 'copyright': row.get('copyright') or ''})
    return enabled


class BibleService:
    def __init__(self, fetcher=provider_get, clock=time.monotonic):
        self.fetcher, self.clock = fetcher, clock
        self.catalog = None
        self.lock = Lock()
        self.content_lock = Lock()
        self.content_key = None
        self.content_cache = OrderedDict()

    def versions(self, key):
        if not key:
            raise BibleError(503, 'A leitura está aguardando a configuração da API.Bible no servidor.')
        with self.lock:
            if self.catalog and self.catalog[0] == key and self.catalog[1] > self.clock():
                return self.catalog[2]
            data = self.fetcher(key, '/bibles', {'language': 'por', 'include-full-details': 'true'})['data']
            if not isinstance(data, list):
                raise BibleError(502, 'Catálogo da API.Bible inválido.')
            rows = enabled_editions(data)
            self.catalog = (key, self.clock() + 300, rows)
            return rows

    def handle(self, path, args, key):
        if path not in ('/api/bible/chapter', '/api/bible/search') or not key:
            return self._handle(path, args, key)
        # Bound memory and lifetime; credentials never enter cache identifiers or disk.
        identity = (path, args.get('version', ''), args.get('chapter', '') if path.endswith('/chapter')
                    else (args.get('q', '').strip(), args.get('offset', '0')))
        with self.content_lock:
            if self.content_key != key:
                self.content_cache.clear()
                self.content_key = key
            now = self.clock()
            for item in list(self.content_cache):
                if self.content_cache[item][0] <= now:
                    del self.content_cache[item]
            if identity in self.content_cache:
                self.content_cache.move_to_end(identity)
                return self.content_cache[identity][1]
            result = self._handle(path, args, key)
            size = len(json.dumps(result, ensure_ascii=False).encode('utf-8'))
            if size <= 512 * 1024:
                ttl = 3600 if path.endswith('/chapter') else 300
                self.content_cache[identity] = (self.clock() + ttl, result, size)
                while len(self.content_cache) > 64 or sum(item[2] for item in self.content_cache.values()) > 8 * 1024 * 1024:
                    self.content_cache.popitem(last=False)
            return result

    def _handle(self, path, args, key):
        rows = self.versions(key)
        if path == '/api/bible/versions':
            return {'versions': rows, 'defaultId': rows[0]['id'] if rows else None}
        edition = next((row for row in rows if row['id'] == args.get('version')), None)
        if not edition:
            raise BibleError(400, 'Selecione uma edição habilitada da Bíblia.')
        if path == '/api/bible/chapter':
            chapter = args.get('chapter', '')
            match = re.fullmatch(r'([A-Z0-9]{3})\.([1-9][0-9]*)', chapter)
            book = next((item for item in SCHEMA['books'].values() if match and item['id'] == match[1]), None)
            if not book or int(match[2]) > book['chapters']:
                raise BibleError(400, 'Livro ou capítulo inválido.')
            result = self.fetcher(key, f"/bibles/{edition['id']}/chapters/{chapter}", {
                'content-type': 'json', 'include-notes': 'false', 'include-titles': 'false',
                'include-chapter-numbers': 'false', 'include-verse-numbers': 'true'})
        elif path == '/api/bible/search':
            query = args.get('q', '').strip()
            offset = args.get('offset', '0')
            if not query or len(query) > 200 or not re.fullmatch(r'\d+', offset) or int(offset) > 10000:
                raise BibleError(400, 'Informe uma busca válida com até 200 caracteres.')
            result = self.fetcher(key, f"/bibles/{edition['id']}/search", {'query': query, 'limit': '20', 'offset': offset, 'sort': 'relevance'})
        else:
            raise BibleError(404, 'Rota bíblica não encontrada.')
        data = result.get('data')
        if not isinstance(data, dict) or (path.endswith('/chapter') and not isinstance(data.get('content'), list)) or (path.endswith('/search') and not any(isinstance(data.get(field), list) for field in ('verses', 'passages'))):
            raise BibleError(502, 'A API.Bible retornou um formato de conteúdo inválido. Tente novamente.')
        token = result.get('meta', {}).get('fumsToken')
        if not isinstance(token, str) or not token:
            raise BibleError(502, 'A API.Bible não retornou os dados de uso necessários. Tente novamente.')
        copyright = result['data'].get('copyright') or edition['copyright']
        if not copyright:
            copyright = self.fetcher(key, f"/bibles/{edition['id']}", {})['data'].get('copyright')
            if copyright:
                edition['copyright'] = copyright
        if not copyright:
            raise BibleError(502, 'Os créditos desta edição estão temporariamente indisponíveis.')
        return {'data': result['data'], 'meta': {'fumsToken': token}, 'edition': {**edition, 'copyright': copyright}}


def register_bible_api(app):
    service = BibleService()

    @app.get('/api/bible/<operation>')
    def bible_api(operation):
        try:
            return jsonify(service.handle('/api/bible/' + operation, request.args, os.getenv('API_BIBLE_KEY', '')))
        except BibleError as error:
            return jsonify(message=error.message), error.status
        except Exception:
            # Never return or log raw upstream errors, headers or credentials.
            return jsonify(message='Não foi possível consultar a API.Bible.'), 503
