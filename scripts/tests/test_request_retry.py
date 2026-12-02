#!/usr/bin/env python3
"""
X API へのリトライ付きリクエストのテストケース
"""

import unittest
from unittest.mock import MagicMock, call, patch

from collector_support import create_collector, create_historical_collector

URL = 'https://api.x.com/2/tweets/search/recent'
PARAMS = {'query': '#短歌', 'max_results': 10}


def create_response(status_code):
    return MagicMock(status_code=status_code)


def start_patch(testcase, target):
    patcher = patch(target)
    mocked = patcher.start()
    testcase.addCleanup(patcher.stop)
    return mocked


class TestTankaCollectorRequestRetry(unittest.TestCase):
    """TankaCollector は最大2回試し、429 では 60 * 2**attempt 秒待つ"""

    def setUp(self):
        self.collector = create_collector()
        self.get = start_patch(self, 'fetch_and_store_tanka_supabase.requests.get')
        self.sleep = start_patch(self, 'fetch_and_store_tanka_supabase.time.sleep')

    def test_returns_response_on_200(self):
        """200 なら応答をそのまま返し、待たないテスト"""
        # Given
        response = create_response(200)
        self.get.side_effect = [response]

        # When
        result = self.collector._make_request_with_retry(URL, PARAMS)

        # Then
        self.assertIs(result, response)
        self.assertEqual(self.get.call_count, 1)
        self.sleep.assert_not_called()

    def test_returns_none_after_repeated_429(self):
        """429 が続くと2回試して None を返し、60秒と120秒待つテスト"""
        # Given
        self.get.side_effect = [create_response(429), create_response(429)]

        # When
        result = self.collector._make_request_with_retry(URL, PARAMS)

        # Then
        self.assertIsNone(result)
        self.assertEqual(self.get.call_count, 2)
        self.assertEqual(self.sleep.call_args_list, [call(60), call(120)])

    def test_returns_response_on_200_after_429(self):
        """429 のあと 200 なら応答を返し、待つのは60秒の1回だけのテスト"""
        # Given
        response = create_response(200)
        self.get.side_effect = [create_response(429), response]

        # When
        result = self.collector._make_request_with_retry(URL, PARAMS)

        # Then
        self.assertIs(result, response)
        self.assertEqual(self.get.call_count, 2)
        self.assertEqual(self.sleep.call_args_list, [call(60)])

    def test_returns_none_immediately_on_error_status(self):
        """401・403・500 なら1回目で None を返し、待たないテスト"""
        for status_code in (401, 403, 500):
            with self.subTest(status_code=status_code):
                # Given
                self.get.reset_mock()
                self.sleep.reset_mock()
                self.get.side_effect = [create_response(status_code)]

                # When
                result = self.collector._make_request_with_retry(URL, PARAMS)

                # Then
                self.assertIsNone(result)
                self.assertEqual(self.get.call_count, 1)
                self.sleep.assert_not_called()

    def test_returns_none_after_repeated_exceptions(self):
        """例外が続くと2回試して None を返し、待つのは最後の試行より前の60秒だけのテスト"""
        # Given
        self.get.side_effect = [ConnectionError('接続失敗'), ConnectionError('接続失敗')]

        # When
        result = self.collector._make_request_with_retry(URL, PARAMS)

        # Then
        self.assertIsNone(result)
        self.assertEqual(self.get.call_count, 2)
        self.assertEqual(self.sleep.call_args_list, [call(60)])


class TestHistoricalTankaCollectorRequestRetry(unittest.TestCase):
    """HistoricalTankaCollector は最大3回試し、429 では 900・1800・3600 秒待つ"""

    def setUp(self):
        self.collector = create_historical_collector()
        self.get = start_patch(self, 'backfill_historical_tanka.requests.get')
        self.sleep = start_patch(self, 'backfill_historical_tanka.time.sleep')

    def test_returns_response_on_200(self):
        """200 なら応答をそのまま返し、待たないテスト"""
        # Given
        response = create_response(200)
        self.get.side_effect = [response]

        # When
        result = self.collector._make_request_with_retry(URL, PARAMS)

        # Then
        self.assertIs(result, response)
        self.assertEqual(self.get.call_count, 1)
        self.sleep.assert_not_called()

    def test_returns_none_after_repeated_429(self):
        """429 が続くと3回試して None を返し、900秒・1800秒・3600秒待つテスト"""
        # Given
        self.get.side_effect = [create_response(429), create_response(429), create_response(429)]

        # When
        result = self.collector._make_request_with_retry(URL, PARAMS)

        # Then
        self.assertIsNone(result)
        self.assertEqual(self.get.call_count, 3)
        self.assertEqual(self.sleep.call_args_list, [call(900), call(1800), call(3600)])

    def test_returns_response_on_200_after_429(self):
        """429 のあと 200 なら応答を返し、待つのは900秒の1回だけのテスト"""
        # Given
        response = create_response(200)
        self.get.side_effect = [create_response(429), response]

        # When
        result = self.collector._make_request_with_retry(URL, PARAMS)

        # Then
        self.assertIs(result, response)
        self.assertEqual(self.get.call_count, 2)
        self.assertEqual(self.sleep.call_args_list, [call(900)])

    def test_returns_none_immediately_on_error_status(self):
        """401・403・500 なら1回目で None を返し、待たないテスト"""
        for status_code in (401, 403, 500):
            with self.subTest(status_code=status_code):
                # Given
                self.get.reset_mock()
                self.sleep.reset_mock()
                self.get.side_effect = [create_response(status_code)]

                # When
                result = self.collector._make_request_with_retry(URL, PARAMS)

                # Then
                self.assertIsNone(result)
                self.assertEqual(self.get.call_count, 1)
                self.sleep.assert_not_called()

    def test_returns_none_after_repeated_exceptions(self):
        """例外が続くと3回試して None を返し、待つのは最後の試行より前の60秒2回だけのテスト"""
        # Given
        self.get.side_effect = [
            ConnectionError('接続失敗'),
            ConnectionError('接続失敗'),
            ConnectionError('接続失敗'),
        ]

        # When
        result = self.collector._make_request_with_retry(URL, PARAMS)

        # Then
        self.assertIsNone(result)
        self.assertEqual(self.get.call_count, 3)
        self.assertEqual(self.sleep.call_args_list, [call(60), call(60)])


if __name__ == '__main__':
    unittest.main()
