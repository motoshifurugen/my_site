#!/usr/bin/env python3
"""
HistoricalTankaCollector.run の分岐と終了コードのテストケース
"""

import unittest
from unittest.mock import call, patch

from collector_support import create_historical_collector

UNTIL_ID = '999'
MAX_BATCHES = 3
CURRENT_SINCE_ID = '1'
TWEET_IDS = ['9', '10']
TWEETS = [
    {
        'id': '10',
        'author_id': '123456789',
        'created_at': '2026-12-01T00:00:00.000Z',
        'text': '#短歌 しろたへの 雲のゆくへを 見送りて 窓辺にひとり 冬をむかふる',
    }
]


class TestHistoricalTankaCollectorRun(unittest.TestCase):
    """過去の短歌を集めて upsert し、since_id は書き換えない"""

    def setUp(self):
        self.collector = create_historical_collector()
        self.get_since_id = self.enterContext(patch.object(self.collector, 'get_since_id'))
        self.get_historical_tweet_ids = self.enterContext(
            patch.object(self.collector, 'get_historical_tweet_ids')
        )
        self.fetch_posts_by_ids = self.enterContext(patch.object(self.collector, 'fetch_posts_by_ids'))
        self.upsert_tanka = self.enterContext(patch.object(self.collector, 'upsert_tanka'))
        self.supabase = self.enterContext(patch.object(self.collector, 'supabase'))

        self.get_since_id.return_value = CURRENT_SINCE_ID
        self.get_historical_tweet_ids.return_value = TWEET_IDS
        self.fetch_posts_by_ids.return_value = TWEETS
        self.upsert_tanka.return_value = len(TWEETS)

    def test_passes_until_id_and_max_batches_to_fetching_ids(self):
        """until_id と max_batches をそのままツイート ID の取得に渡すテスト"""
        # Given: 既定の戻り値

        # When
        self.collector.run(until_id=UNTIL_ID, max_batches=MAX_BATCHES)

        # Then
        self.get_historical_tweet_ids.assert_called_once_with(UNTIL_ID, MAX_BATCHES)

    def test_skips_fetching_posts_and_upsert_when_no_ids(self):
        """ツイート ID が0件なら投稿の取得も upsert もしないテスト"""
        # Given
        self.get_historical_tweet_ids.return_value = []

        # When
        self.collector.run(until_id=UNTIL_ID, max_batches=MAX_BATCHES)

        # Then
        self.fetch_posts_by_ids.assert_not_called()
        self.upsert_tanka.assert_not_called()

    def test_skips_upsert_when_no_posts(self):
        """投稿が0件なら upsert しないテスト"""
        # Given
        self.fetch_posts_by_ids.return_value = []

        # When
        self.collector.run(until_id=UNTIL_ID, max_batches=MAX_BATCHES)

        # Then
        self.upsert_tanka.assert_not_called()

    def test_upserts_fetched_tweets_once_on_success(self):
        """ID と投稿が取れたら、取れた投稿で upsert を1回だけ呼ぶテスト"""
        # Given: 既定の戻り値

        # When
        self.collector.run(until_id=UNTIL_ID, max_batches=MAX_BATCHES)

        # Then
        self.upsert_tanka.assert_called_once_with(TWEETS)

    def test_does_not_touch_metadata_table_on_success(self):
        """全部成功しても metadata テーブル（since_id）に触れないテスト"""
        # Given: 既定の戻り値

        # When
        self.collector.run(until_id=UNTIL_ID, max_batches=MAX_BATCHES)

        # Then
        self.assertNotIn(call('metadata'), self.supabase.table.call_args_list)

    def test_exits_with_code_1_when_upsert_raises(self):
        """upsert で例外が出たらコード1で終わるテスト"""
        # Given
        self.upsert_tanka.side_effect = Exception('upsert failed')

        # When
        with self.assertRaises(SystemExit) as context:
            self.collector.run(until_id=UNTIL_ID, max_batches=MAX_BATCHES)

        # Then
        self.assertEqual(context.exception.code, 1)


if __name__ == '__main__':
    unittest.main()
