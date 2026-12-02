#!/usr/bin/env python3
"""
TankaCollector.run が since_id を更新する条件のテストケース
"""

import unittest
from unittest.mock import patch

from collector_support import create_collector

CURRENT_SINCE_ID = '1'
TWEET_IDS = ['9', '10']
NUMERIC_MAX_TWEET_ID = '10'
TWEETS = [
    {
        'id': '10',
        'author_id': '123456789',
        'created_at': '2026-12-01T00:00:00.000Z',
        'text': '#短歌 しろたへの 雲のゆくへを 見送りて 窓辺にひとり 冬をむかふる',
    }
]


class TestTankaCollectorRunSinceId(unittest.TestCase):
    """since_id は全部の処理が成功したときだけ、ID の数値の最大値で更新する"""

    def setUp(self):
        self.collector = create_collector()
        self.get_since_id = self.enterContext(patch.object(self.collector, 'get_since_id'))
        self.get_recent_tweet_ids = self.enterContext(patch.object(self.collector, 'get_recent_tweet_ids'))
        self.fetch_posts_by_ids = self.enterContext(patch.object(self.collector, 'fetch_posts_by_ids'))
        self.upsert_tanka = self.enterContext(patch.object(self.collector, 'upsert_tanka'))
        self.set_since_id = self.enterContext(patch.object(self.collector, 'set_since_id'))
        self.enterContext(patch('fetch_and_store_tanka_supabase.time.sleep'))

        self.get_since_id.return_value = CURRENT_SINCE_ID
        self.get_recent_tweet_ids.return_value = (TWEET_IDS, True)
        self.fetch_posts_by_ids.return_value = (TWEETS, True)
        self.upsert_tanka.return_value = len(TWEETS)

    def test_does_not_update_since_id_when_fetching_ids_fails(self):
        """ツイート ID の取得に失敗したら since_id を更新しないテスト"""
        # Given
        self.get_recent_tweet_ids.return_value = ([], False)

        # When
        self.collector.run()

        # Then
        self.set_since_id.assert_not_called()

    def test_does_not_update_since_id_when_no_new_ids(self):
        """新着のツイート ID が0件なら since_id を更新しないテスト"""
        # Given
        self.get_recent_tweet_ids.return_value = ([], True)

        # When
        self.collector.run()

        # Then
        self.set_since_id.assert_not_called()

    def test_does_not_update_since_id_when_fetching_posts_fails(self):
        """投稿の取得に失敗したら since_id を更新しないテスト"""
        # Given
        self.fetch_posts_by_ids.return_value = ([], False)

        # When
        self.collector.run()

        # Then
        self.set_since_id.assert_not_called()

    def test_does_not_update_since_id_when_no_posts(self):
        """投稿が0件なら since_id を更新しないテスト"""
        # Given
        self.fetch_posts_by_ids.return_value = ([], True)

        # When
        self.collector.run()

        # Then
        self.set_since_id.assert_not_called()

    def test_updates_since_id_once_with_numeric_max_id_on_success(self):
        """全部成功したら ID の数値の最大値で since_id を1回だけ更新するテスト"""
        # Given: 文字列で比べると '9' が最大になる ID の組

        # When
        self.collector.run()

        # Then
        self.set_since_id.assert_called_once_with(NUMERIC_MAX_TWEET_ID)

    def test_exits_without_updating_since_id_when_upsert_raises(self):
        """upsert で例外が出たらコード1で終わり、since_id を更新しないテスト"""
        # Given
        self.upsert_tanka.side_effect = Exception('upsert failed')

        # When
        with self.assertRaises(SystemExit) as context:
            self.collector.run()

        # Then
        self.assertEqual(context.exception.code, 1)
        self.set_since_id.assert_not_called()


if __name__ == '__main__':
    unittest.main()
