"""Prévia local do build PWA e API na mesma origem: npm.cmd run pwa:preview."""
import os
from pathlib import Path

from flask import abort, send_from_directory
from waitress import serve

from app import create_app

BUILD = Path(__file__).resolve().parent.parent / 'build'


def create_preview_app(port=4173):
    app = create_app({'APP_ORIGIN': f'http://localhost:{port}'})

    @app.get('/')
    @app.get('/<path:route>')
    def web_app(route=''):
        if route == 'api' or route.startswith('api/'):
            abort(404)
        if route and (BUILD / route).is_file():
            return send_from_directory(BUILD, route)
        if '.' in route.rsplit('/', 1)[-1]:
            abort(404)
        return send_from_directory(BUILD, 'index.html')

    return app


if __name__ == '__main__':
    if not (BUILD / 'service-worker.js').exists():
        raise SystemExit('Gere o build primeiro: npm.cmd run build')
    port = int(os.getenv('PWA_PREVIEW_PORT', '4173'))
    print(f'Previa PWA + API: http://localhost:{port}', flush=True)
    print('Esta previa usa o MariaDB local. Leitura e pesquisa via API.Bible precisam de internet.', flush=True)
    serve(create_preview_app(port), host='127.0.0.1', port=port)
