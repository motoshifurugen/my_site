#!/usr/bin/env python3
"""
TankaCollector のツイート ID 取得と本文取得のテストケース
"""

import unittest
from unittest.mock import MagicMock, call, patch

from collector_support import DUMMY_ENV, create_collector

SINCE_ID = '100'
USER_TIMELINE_URL = f"https://api.x.com/2/users/{DUMMY_ENV['X_USER_ID']}/tweets"
TWEETS_LOOKUP_URL = 'https://api.x.com/2/tweets'
BATCH_SIZE = 50
IDS_FOR_TWO_BATCHES = [str(n) for n in range(1, BATCH_SIZE + 2)]
FIRST_BATCH_TWEET = {'id': '1', 'text': '#短歌 一つ目のバッチ'}
SECOND_BATCH_TWEET = {'id': '51', 'text': '#短歌 二つ目のバッチ'}


def create_response(body):
    return MagicMock(**{'json.return_value': body})


class CollectorRequestTestCase(unittest.TestCase):
    """外へつながず、待たずに TankaCollector を動かす"""

    def setUp(self):
        self.collector = create_collector()
        self.request = self.enterContext(patch.object(self.collector, '_make_request_with_retry'))
        self.sleep = self.enterContext(patch('fetch_and_store_tanka_supabase.time.sleep'))

    def sent_params(self, index):
        return self.request.call_args_list[index].args[1]


class TestGetRecentTweetIds(CollectorRequestTestCase):
    """応答の data から ID を集め、リクエストは1回までにする"""

    def test_returns_ids_on_success(self):
        """data の ID を集めて成功フラグ True と一緒に返すテスト"""
        # Given
        self.request.return_value = create_response({'data': [{'id': '1'}, {'id': '2'}]})

        # When
        result = self.collector.get_recent_tweet_ids(SINCE_ID)

        # Then
        self.assertEqual(result, (['1', '2'], True))
        self.assertEqual(self.request.call_count, 1)
        self.sleep.assert_not_called()

    def test_requests_user_timeline_with_since_id(self):
        """ユーザーのタイムラインへ since_id を付けて頼むテスト"""
        # Given
        self.request.return_value = create_response({'data': [{'id': '1'}]})

        # When
        self.collector.get_recent_tweet_ids(SINCE_ID)

        # Then
        self.assertEqual(self.request.call_args_list[0].args[0], USER_TIMELINE_URL)
        self.assertEqual(
            self.sent_params(0),
            {'max_results': 50, 'since_id': SINCE_ID, 'tweet.fields': 'created_at'},
        )

    def test_returns_empty_and_false_when_response_is_none(self):
        """応答が None なら ([], False) を返すテスト"""
        # Given
        self.request.return_value = None

        # When
        result = self.collector.get_recent_tweet_ids(SINCE_ID)

        # Then
        self.assertEqual(result, ([], False))

    def test_returns_false_when_response_has_no_data(self):
        """data の無い応答では成功フラグが False のままになるテスト"""
        # Given
        self.request.return_value = create_response({'meta': {'result_count': 0}})

        # When
        result = self.collector.get_recent_tweet_ids(SINCE_ID)

        # Then
        self.assertEqual(result, ([], False))

    def test_sends_one_request_even_with_next_token(self):
        """next_token があってもリクエストは1回だけ送るテスト"""
        # Given
        self.request.return_value = create_response(
            {'data': [{'id': '1'}], 'meta': {'next_token': 'abc'}}
        )

        # When
        result = self.collector.get_recent_tweet_ids(SINCE_ID)

        # Then
        self.assertEqual(result, (['1'], True))
        self.assertEqual(self.request.call_count, 1)

    def test_waits_60_seconds_once_when_next_token_exists(self):
        """next_token があると60秒を1回だけ待つテスト"""
        # Given
        self.request.return_value = create_response(
            {'data': [{'id': '1'}], 'meta': {'next_token': 'abc'}}
        )

        # When
        self.collector.get_recent_tweet_ids(SINCE_ID)

        # Then
        self.assertEqual(self.sleep.call_args_list, [call(60)])


class TestFetchPostsByIds(CollectorRequestTestCase):
    """ID を50件ずつに分けて頼み、バッチの間だけ60秒待つ"""

    def test_splits_51_ids_into_two_batches(self):
        """51件を50件と1件の2バッチに分けて ids に入れるテスト"""
        # Given
        self.request.side_effect = [
            create_response({'data': [FIRST_BATCH_TWEET]}),
            create_response({'data': [SECOND_BATCH_TWEET]}),
        ]

        # When
        self.collector.fetch_posts_by_ids(IDS_FOR_TWO_BATCHES)

        # Then
        self.assertEqual(self.request.call_count, 2)
        self.assertEqual(self.sent_params(0)['ids'].split(','), IDS_FOR_TWO_BATCHES[:BATCH_SIZE])
        self.assertEqual(self.sent_params(1)['ids'].split(','), IDS_FOR_TWO_BATCHES[BATCH_SIZE:])

    def test_requests_tweets_lookup_with_comma_joined_ids(self):
        """ツイート取得 API へ ID をカンマでつないで頼むテスト"""
        # Given
        self.request.return_value = create_response({'data': [FIRST_BATCH_TWEET]})

        # When
        self.collector.fetch_posts_by_ids(['1', '2'])

        # Then
        self.assertEqual(self.request.call_args_list[0].args[0], TWEETS_LOOKUP_URL)
        self.assertEqual(
            self.sent_params(0),
            {'ids': '1,2', 'tweet.fields': 'created_at,text,author_id'},
        )

    def test_returns_tweets_from_all_batches(self):
        """全バッチの投稿をつないで成功フラグ True と一緒に返すテスト"""
        # Given
        self.request.side_effect = [
            create_response({'data': [FIRST_BATCH_TWEET]}),
            create_response({'data': [SECOND_BATCH_TWEET]}),
        ]

        # When
        result = self.collector.fetch_posts_by_ids(IDS_FOR_TWO_BATCHES)

        # Then
        self.assertEqual(result, ([FIRST_BATCH_TWEET, SECOND_BATCH_TWEET], True))

    def test_sleeps_only_between_batches(self):
        """sleep は2バッチの間で1回だけ呼ぶテスト"""
        # Given
        self.request.side_effect = [
            create_response({'data': [FIRST_BATCH_TWEET]}),
            create_response({'data': [SECOND_BATCH_TWEET]}),
        ]

        # When
        self.collector.fetch_posts_by_ids(IDS_FOR_TWO_BATCHES)

        # Then
        self.assertEqual(self.sleep.call_args_list, [call(60)])

    def test_does_not_sleep_for_exactly_one_full_batch(self):
        """ちょうど50件なら1バッチで終わり、待たないテスト"""
        # Given
        self.request.return_value = create_response({'data': [FIRST_BATCH_TWEET]})

        # When
        self.collector.fetch_posts_by_ids(IDS_FOR_TWO_BATCHES[:BATCH_SIZE])

        # Then
        self.assertEqual(self.request.call_count, 1)
        self.sleep.assert_not_called()

    def test_returns_first_batch_and_false_when_second_batch_fails(self):
        """2バッチ目が失敗すると1バッチ目の結果と False を返すテスト"""
        # Given
        self.request.side_effect = [
            create_response({'data': [FIRST_BATCH_TWEET]}),
            None,
        ]

        # When
        result = self.collector.fetch_posts_by_ids(IDS_FOR_TWO_BATCHES)

        # Then
        self.assertEqual(result, ([FIRST_BATCH_TWEET], False))

    def test_skips_batch_without_data(self):
        """data の無いバッチは飛ばして次のバッチへ進むテスト"""
        # Given
        self.request.side_effect = [
            create_response({}),
            create_response({'data': [SECOND_BATCH_TWEET]}),
        ]

        # When
        result = self.collector.fetch_posts_by_ids(IDS_FOR_TWO_BATCHES)

        # Then
        self.assertEqual(result, ([SECOND_BATCH_TWEET], True))
        self.assertEqual(self.request.call_count, 2)

    def test_returns_empty_and_false_without_request_for_no_ids(self):
        """ID が0件なら頼まずに ([], False) を返すテスト"""
        # When
        result = self.collector.fetch_posts_by_ids([])

        # Then
        self.assertEqual(result, ([], False))
        self.request.assert_not_called()


if __name__ == '__main__':
    unittest.main()
