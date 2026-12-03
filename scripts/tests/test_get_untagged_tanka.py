#!/usr/bin/env python3
"""
未タグ付け短歌の取得（タグ付き tweet_id の除外有無・data が None・例外時の空リスト）のテストケース
"""

import unittest
from unittest.mock import MagicMock, patch

from collector_support import create_tagger

LIMIT = 50
TANKA_COLUMNS = 'tweet_id, tanka, original_text'
TAGGED_ROWS = [{'tweet_id': 1}, {'tweet_id': 2}]
# 経路ごとに中身を変え、別の経路の data を返す取り違えを見分ける
EXCLUDED_ROWS = [{'tweet_id': 3, 'tanka': 'しろたへの 雲のゆくへを 見送りて', 'original_text': '#短歌 しろたへの 雲のゆくへを 見送りて'}]
ALL_ROWS = [{'tweet_id': 4, 'tanka': '窓辺にひとり 冬をむかふる', 'original_text': '#短歌 窓辺にひとり 冬をむかふる'}]


class TestGetUntaggedTanka(unittest.TestCase):
    """get_untagged_tanka はタグ付きの tweet_id があるときだけ除外してから limit をかける"""

    def setUp(self):
        self.tagger = create_tagger()
        # collector_support の supabase モックは全インスタンスで共有されるため、テストごとに新しいモックへ替える
        self.supabase = self.enterContext(patch.object(self.tagger, 'supabase'))
        self.tags_table = MagicMock()
        self.tanka_table = MagicMock()
        self.supabase.table.side_effect = lambda name: {
            'tanka_tags': self.tags_table,
            'tanka': self.tanka_table,
        }[name]

        self.tanka_query = self.tanka_table.select.return_value
        self.excluded_limit = self.tanka_query.not_.in_.return_value.limit
        self.all_limit = self.tanka_query.limit
        self.excluded_limit.return_value.execute.return_value.data = EXCLUDED_ROWS
        self.all_limit.return_value.execute.return_value.data = ALL_ROWS

    def set_tagged_rows(self, rows):
        self.tags_table.select.return_value.execute.return_value.data = rows

    def test_excludes_tagged_ids_before_limit(self):
        """タグ付きの tweet_id を not_.in_ で除いてから limit をかけ、その data を返すテスト"""
        # Given
        self.set_tagged_rows(TAGGED_ROWS)

        # When
        result = self.tagger.get_untagged_tanka(limit=LIMIT)

        # Then
        self.assertEqual(result, EXCLUDED_ROWS)
        self.tags_table.select.assert_called_once_with('tweet_id')
        self.tanka_table.select.assert_called_once_with(TANKA_COLUMNS)
        self.tanka_query.not_.in_.assert_called_once_with('tweet_id', [1, 2])
        self.excluded_limit.assert_called_once_with(LIMIT)
        self.all_limit.assert_not_called()

    def test_applies_only_limit_without_tagged_ids(self):
        """タグ付きの短歌が無いときは not_.in_ を呼ばず、limit だけをかけた data を返すテスト"""
        # Given
        self.set_tagged_rows([])

        # When
        result = self.tagger.get_untagged_tanka(limit=LIMIT)

        # Then
        self.assertEqual(result, ALL_ROWS)
        self.tanka_table.select.assert_called_once_with(TANKA_COLUMNS)
        self.tanka_query.not_.in_.assert_not_called()
        self.all_limit.assert_called_once_with(LIMIT)

    def test_returns_empty_list_when_tanka_data_is_none(self):
        """tanka 側の data が None のときは空リストを返すテスト"""
        # Given
        self.set_tagged_rows(TAGGED_ROWS)
        self.excluded_limit.return_value.execute.return_value.data = None

        # When
        result = self.tagger.get_untagged_tanka(limit=LIMIT)

        # Then
        self.assertEqual(result, [])

    def test_returns_empty_list_when_table_raises(self):
        """supabase.table が例外を出したときは空リストを返すテスト"""
        # Given
        self.supabase.table.side_effect = Exception('table failed')

        # When
        result = self.tagger.get_untagged_tanka(limit=LIMIT)

        # Then
        self.assertEqual(result, [])


if __name__ == '__main__':
    unittest.main()
