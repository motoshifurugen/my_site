#!/usr/bin/env python3
"""
HistoricalTankaCollector のツイート ID 取得と本文取得のテストケース
"""

import unittest
from unittest.mock import MagicMock, call, patch

from collector_support import create_historical_collector

UNTIL_ID = '900'
BATCH_SIZE = 100
IDS_FOR_TWO_BATCHES = [str(n) for n in range(1, BATCH_SIZE + 2)]
IDS_FOR_THREE_BATCHES = [str(n) for n in range(1, BATCH_SIZE * 2 + 2)]
FIRST_BATCH_TWEET = {'id': '1', 'text': '#短歌 一つ目のバッチ'}
THIRD_BATCH_TWEET = {'id': '201', 'text': '#短歌 三つ目のバッチ'}


def create_response(body):
    return MagicMock(**{'json.return_value': body})


def create_page(tweet_id, next_token):
    return create_response({'data': [{'id': tweet_id}], 'meta': {'next_token': next_token}})


class HistoricalCollectorRequestTestCase(unittest.TestCase):
    """外へつながず、待たずに HistoricalTankaCollector を動かす"""

    def setUp(self):
        self.collector = create_historical_collector()
        self.request = self.enterContext(patch.object(self.collector, '_make_request_with_retry'))
        self.sleep = self.enterContext(patch('backfill_historical_tanka.time.sleep'))

    def sent_params(self, index):
        return self.request.call_args_list[index].args[1]


class TestGetHistoricalTweetIds(HistoricalCollectorRequestTestCase):
    """next_token をたどって ID を集め、max_batches 回で止める"""

    def test_adds_until_id_only_to_first_request(self):
        """until_id は1回目のリクエストにだけ付けるテスト"""
        # Given
        self.request.side_effect = [
            create_page('1', 'tok1'),
            create_response({'data': [{'id': '2'}]}),
        ]

        # When
        self.collector.get_historical_tweet_ids(until_id=UNTIL_ID, max_batches=2)

        # Then
        self.assertEqual(
            self.sent_params(0),
            {'max_results': 100, 'tweet.fields': 'created_at', 'until_id': UNTIL_ID},
        )
        self.assertNotIn('until_id', self.sent_params(1))

    def test_sends_next_token_as_pagination_token(self):
        """2回目のリクエストの pagination_token に1回目の next_token を入れるテスト"""
        # Given
        self.request.side_effect = [
            create_page('1', 'tok1'),
            create_response({'data': [{'id': '2'}]}),
        ]

        # When
        self.collector.get_historical_tweet_ids(until_id=UNTIL_ID, max_batches=2)

        # Then
        self.assertNotIn('pagination_token', self.sent_params(0))
        self.assertEqual(self.sent_params(1)['pagination_token'], 'tok1')

    def test_returns_collected_ids_when_response_is_none(self):
        """応答が None なら、それまでに集めた ID を返して止まるテスト"""
        # Given
        self.request.side_effect = [create_page('1', 'tok1'), None]

        # When
        result = self.collector.get_historical_tweet_ids(max_batches=3)

        # Then
        self.assertEqual(result, ['1'])
        self.assertEqual(self.request.call_count, 2)

    def test_stops_when_response_has_no_data(self):
        """data の無い応答では next_token があっても止まるテスト"""
        # Given
        self.request.side_effect = [
            create_page('1', 'tok1'),
            create_response({'meta': {'next_token': 'tok2'}}),
        ]

        # When
        result = self.collector.get_historical_tweet_ids(max_batches=3)

        # Then
        self.assertEqual(result, ['1'])
        self.assertEqual(self.request.call_count, 2)

    def test_stops_when_response_has_no_next_token(self):
        """next_token の無い応答で止まるテスト"""
        # Given
        self.request.return_value = create_response({'data': [{'id': '1'}, {'id': '2'}]})

        # When
        result = self.collector.get_historical_tweet_ids(max_batches=3)

        # Then
        self.assertEqual(result, ['1', '2'])
        self.assertEqual(self.request.call_count, 1)

    def test_stops_after_max_batches_requests(self):
        """next_token が続いても max_batches 回のリクエストで止まるテスト"""
        # Given
        self.request.side_effect = [
            create_page('1', 'tok1'),
            create_page('2', 'tok2'),
            create_page('3', 'tok3'),
        ]

        # When
        result = self.collector.get_historical_tweet_ids(max_batches=2)

        # Then
        self.assertEqual(result, ['1', '2'])
        self.assertEqual(self.request.call_count, 2)

    def test_waits_after_each_page_with_next_token(self):
        """next_token のある応答のあとに毎回1.2秒待つテスト"""
        # Given
        self.request.side_effect = [create_page('1', 'tok1'), create_page('2', 'tok2')]

        # When
        self.collector.get_historical_tweet_ids(max_batches=2)

        # Then
        self.assertEqual(self.sleep.call_args_list, [call(1.2), call(1.2)])


class TestFetchHistoricalPostsByIds(HistoricalCollectorRequestTestCase):
    """ID を100件ずつに分けて頼み、data のある応答の投稿だけを集める"""

    def test_splits_101_ids_into_two_batches(self):
        """101件を100件と1件の2バッチに分けて ids に入れるテスト"""
        # Given
        self.request.return_value = create_response({'data': [FIRST_BATCH_TWEET]})

        # When
        self.collector.fetch_posts_by_ids(IDS_FOR_TWO_BATCHES)

        # Then
        self.assertEqual(self.request.call_count, 2)
        self.assertEqual(self.sent_params(0)['ids'].split(','), IDS_FOR_TWO_BATCHES[:BATCH_SIZE])
        self.assertEqual(self.sent_params(1)['ids'].split(','), IDS_FOR_TWO_BATCHES[BATCH_SIZE:])

    def test_skips_response_without_data(self):
        """data の無い応答を飛ばして、ほかのバッチの投稿を返すテスト"""
        # Given
        self.request.side_effect = [
            create_response({'data': [FIRST_BATCH_TWEET]}),
            create_response({}),
            create_response({'data': [THIRD_BATCH_TWEET]}),
        ]

        # When
        result = self.collector.fetch_posts_by_ids(IDS_FOR_THREE_BATCHES)

        # Then
        self.assertEqual(result, [FIRST_BATCH_TWEET, THIRD_BATCH_TWEET])
        self.assertEqual(self.request.call_count, 3)

    def test_skips_none_response(self):
        """None の応答を飛ばして、ほかのバッチの投稿を返すテスト"""
        # Given
        self.request.side_effect = [
            create_response({'data': [FIRST_BATCH_TWEET]}),
            None,
            create_response({'data': [THIRD_BATCH_TWEET]}),
        ]

        # When
        result = self.collector.fetch_posts_by_ids(IDS_FOR_THREE_BATCHES)

        # Then
        self.assertEqual(result, [FIRST_BATCH_TWEET, THIRD_BATCH_TWEET])
        self.assertEqual(self.request.call_count, 3)


if __name__ == '__main__':
    unittest.main()
