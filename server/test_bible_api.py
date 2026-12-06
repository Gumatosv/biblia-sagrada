import os
import unittest
from unittest.mock import patch, Mock
from urllib.error import HTTPError

from app import create_app
from bible_api import BibleService, BibleError, provider_get

KEY = 'fake-test-key-never-a-real-secret'
CATALOG = {'data': [
    {'id': 'arc-fixture', 'abbreviation': 'ARC', 'language': {'id': 'por'}, 'copyright': 'ARC fixture'},
    {'id': 'naa-fixture', 'abbreviationLocal': 'NAA', 'language': {'id': 'por'}, 'copyright': 'NAA fixture'},
    {'id': 'nvi-fixture', 'abbreviation': 'NVI', 'language': {'id': 'por'}},
]}


class BibleTests(unittest.TestCase):
    def test_content_expiry_version_and_key_isolation(self):
        now = [0]
        def fixture(key, path, params):
            return CATALOG if path == '/bibles' else {'data': {'content': [], 'verses': []}, 'meta': {'fumsToken': 'track'}}
        fetcher = Mock(side_effect=fixture)
        service = BibleService(fetcher, lambda: now[0])
        chapter = {'version': 'naa-fixture', 'chapter': 'JHN.3'}
        for _ in range(2):
            service.handle('/api/bible/chapter', chapter, KEY)
        self.assertEqual(fetcher.call_count, 2)
        service.handle('/api/bible/chapter', {**chapter, 'version': 'arc-fixture'}, KEY)
        self.assertEqual(fetcher.call_count, 3)
        search = {'version': 'naa-fixture', 'q': 'hope'}
        service.handle('/api/bible/search', search, KEY)
        service.handle('/api/bible/search', search, KEY)
        service.handle('/api/bible/search', {**search, 'offset': '20'}, KEY)
        self.assertEqual(fetcher.call_count, 5)
        now[0] = 301
        service.handle('/api/bible/search', search, KEY)
        service.handle('/api/bible/chapter', chapter, KEY)
        self.assertEqual(fetcher.call_count, 7)
        now[0] = 3601
        service.handle('/api/bible/chapter', chapter, KEY)
        self.assertEqual(fetcher.call_count, 9)
        service.handle('/api/bible/chapter', chapter, 'different-test-key')
        self.assertEqual(fetcher.call_count, 11)

    def service(self):
        fetcher = Mock(side_effect=[CATALOG, {'data': {'content': []}, 'meta': {'fumsToken': 'tracking-fixture'}}])
        return BibleService(fetcher), fetcher

    def test_missing_key_is_clear_and_never_calls_provider(self):
        service, fetcher = self.service()
        with self.assertRaises(BibleError) as caught:
            service.handle('/api/bible/versions', {}, '')
        self.assertEqual(caught.exception.status, 503)
        fetcher.assert_not_called()

    def test_catalog_enables_only_returned_editions_and_naa_is_default(self):
        service, fetcher = self.service()
        result = service.handle('/api/bible/versions', {}, KEY)
        self.assertEqual([row['code'] for row in result['versions']], ['NAA', 'ARC'])
        self.assertEqual(result['defaultId'], 'naa-fixture')
        self.assertNotIn(KEY, str(result))
        service.handle('/api/bible/versions', {}, KEY)
        self.assertEqual(fetcher.call_count, 1)

    def test_john_3_and_search_map_only_real_catalog_ids(self):
        service, fetcher = self.service()
        response = service.handle('/api/bible/chapter', {'version': 'naa-fixture', 'chapter': 'JHN.3'}, KEY)
        self.assertIn('/bibles/naa-fixture/chapters/JHN.3', fetcher.call_args.args)
        self.assertEqual(response['edition']['copyright'], 'NAA fixture')
        fetcher.side_effect = None
        fetcher.return_value = {'data': {'verses': []}, 'meta': {'fumsToken': 'tracking-fixture'}}
        service.handle('/api/bible/search', {'version': 'naa-fixture', 'q': 'esperança'}, KEY)
        self.assertEqual(fetcher.call_args.args[2]['query'], 'esperança')
        with self.assertRaises(BibleError):
            service.handle('/api/bible/chapter', {'version': 'nvi-fixture', 'chapter': 'JHN.3'}, KEY)

    def test_metadata_expiry_and_scripture_cached(self):
        now = [0]
        fetcher = Mock(return_value=CATALOG)
        service = BibleService(fetcher, lambda: now[0])
        service.versions(KEY); now[0] = 301; service.versions(KEY)
        self.assertEqual(fetcher.call_count, 2)
        fetcher.return_value = {'data': {'content': []}, 'meta': {'fumsToken': 'track'}}
        args = {'version': 'naa-fixture', 'chapter': 'JHN.3'}
        service.handle('/api/bible/chapter', args, KEY); service.handle('/api/bible/chapter', args, KEY)
        self.assertEqual(fetcher.call_count, 3)

    def test_provider_header_is_server_side_and_limits_do_not_leak_credentials(self):
        opener = Mock()
        opener.open.side_effect = HTTPError('https://rest.api.bible/v1/bibles', 429, KEY, {}, None)
        with patch('bible_api.build_opener', return_value=opener):
            with self.assertRaises(BibleError) as caught:
                provider_get(KEY, '/bibles', {})
        self.assertEqual(caught.exception.status, 429)
        self.assertNotIn(KEY, caught.exception.message)
        self.assertEqual(opener.open.call_args.args[0].get_header('Api-key'), KEY)

    def test_public_endpoint_does_not_touch_auth_database_or_return_key(self):
        app = create_app({'TESTING': True})
        with patch.dict(os.environ, {'API_BIBLE_KEY': ''}), patch('app.query') as database:
            response = app.test_client().get('/api/bible/versions')
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.headers['Cache-Control'], 'no-store')
        database.assert_not_called()


if __name__ == '__main__':
    unittest.main()
