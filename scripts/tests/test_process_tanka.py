#!/usr/bin/env python3
"""
未タグ付け短歌の処理と既存短歌の再処理で数える処理件数とエラー件数のテストケース
"""

import unittest
from unittest.mock import call, patch

from collector_support import create_tagger

DICTIONARY = [
    {
        'keyword': '雲',
        'match_type': 'exact',
        'priority': 10,
        'tags': {'id': 1, 'name': '空', 'slug': 'tag-1', 'category': 'テスト'},
    }
]
TANKA_ROWS = [
    {'tweet_id': 101, 'tanka': 'しろたへの 雲のゆくへを 見送りて', 'original_text': '#短歌 しろたへの 雲のゆくへを 見送りて'},
    {'tweet_id': 102, 'tanka': '窓辺にひとり 冬をむかふる', 'original_text': '#短歌 窓辺にひとり 冬をむかふる'},
    {'tweet_id': 103, 'tanka': 'あかねさす 雲の端に 日は沈む', 'original_text': '#短歌 あかねさす 雲の端に 日は沈む'},
]
MATCHES = [(1, 0.9)]
NO_COUNTS = {'processed': 0, 'errors': 0}
WHOLE_FAILURE = {'processed': 0, 'errors': 1}


class TankaTaggerProcessTestCase(unittest.TestCase):
    """外へつながないよう、2つのメソッドが使う TankaTagger の部品を替える"""

    def setUp(self):
        self.tagger = create_tagger()
        self.get_tag_dictionary = self.enterContext(patch.object(self.tagger, 'get_tag_dictionary'))
        self.get_untagged_tanka = self.enterContext(patch.object(self.tagger, 'get_untagged_tanka'))
        self.match_keywords = self.enterContext(patch.object(self.tagger, 'match_keywords'))
        self.assign_tags_to_tanka = self.enterContext(patch.object(self.tagger, 'assign_tags_to_tanka'))
        # collector_support の supabase モックは全インスタンスで共有されるため、テストごとに新しいモックへ替える
        self.supabase = self.enterContext(patch.object(self.tagger, 'supabase'))

        self.get_tag_dictionary.return_value = DICTIONARY
        self.get_untagged_tanka.return_value = TANKA_ROWS
        self.match_keywords.return_value = MATCHES


class TestProcessUntaggedTanka(TankaTaggerProcessTestCase):
    """process_untagged_tanka はタグを1件以上割り当てた短歌だけを processed に数える"""

    def test_counts_only_tanka_with_assigned_tags(self):
        """割り当てたタグが0件の短歌は processed に数えないテスト"""
        # Given
        self.assign_tags_to_tanka.side_effect = [2, 0, 1]

        # When
        result = self.tagger.process_untagged_tanka()

        # Then
        self.assertEqual(result, {'processed': 2, 'errors': 0})

    def test_passes_tweet_id_and_matches_without_assigned_by(self):
        """各短歌の tweet_id と一致結果を assign_tags_to_tanka に渡し、assigned_by は渡さないテスト"""
        # Given
        self.assign_tags_to_tanka.return_value = 1

        # When
        self.tagger.process_untagged_tanka()

        # Then
        self.assertEqual(
            self.assign_tags_to_tanka.call_args_list,
            [call(row['tweet_id'], MATCHES) for row in TANKA_ROWS],
        )

    def test_counts_error_and_continues_when_one_tanka_fails(self):
        """1件の短歌で例外が出たら errors に1を足して次の短歌へ進むテスト"""
        # Given
        self.assign_tags_to_tanka.side_effect = [2, Exception('insert failed'), 1]

        # When
        result = self.tagger.process_untagged_tanka()

        # Then
        self.assertEqual(result, {'processed': 2, 'errors': 1})
        self.assertEqual(self.assign_tags_to_tanka.call_count, 3)

    def test_returns_zero_counts_when_dictionary_is_empty(self):
        """タグ辞書が空なら短歌を取得せずに processed 0・errors 0 を返すテスト"""
        # Given
        self.get_tag_dictionary.return_value = []

        # When
        result = self.tagger.process_untagged_tanka()

        # Then
        self.assertEqual(result, NO_COUNTS)
        self.get_untagged_tanka.assert_not_called()
        self.assign_tags_to_tanka.assert_not_called()

    def test_returns_zero_counts_when_no_untagged_tanka(self):
        """未タグ付けの短歌が無ければ processed 0・errors 0 を返すテスト"""
        # Given
        self.get_untagged_tanka.return_value = []

        # When
        result = self.tagger.process_untagged_tanka()

        # Then
        self.assertEqual(result, NO_COUNTS)
        self.assign_tags_to_tanka.assert_not_called()

    def test_returns_one_error_when_whole_method_fails(self):
        """メソッド全体で例外が出たら processed 0・errors 1 を返すテスト"""
        # Given
        self.get_tag_dictionary.side_effect = Exception('dictionary failed')

        # When
        result = self.tagger.process_untagged_tanka()

        # Then
        self.assertEqual(result, WHOLE_FAILURE)


class TestRetagExistingTanka(TankaTaggerProcessTestCase):
    """retag_existing_tanka は割り当てたタグが0件の短歌も processed に数える"""

    def setUp(self):
        super().setUp()
        self.query = self.supabase.table.return_value.select.return_value
        self.query.execute.return_value.data = TANKA_ROWS

    def test_counts_tanka_without_assigned_tags(self):
        """割り当てたタグが0件の短歌も processed に数えるテスト"""
        # Given
        self.assign_tags_to_tanka.side_effect = [2, 0, 1]

        # When
        result = self.tagger.retag_existing_tanka()

        # Then
        self.assertEqual(result, {'processed': 3, 'errors': 0})

    def test_counts_error_and_continues_when_one_tanka_fails(self):
        """1件の短歌で例外が出たら errors に1を足して次の短歌へ進むテスト"""
        # Given
        self.assign_tags_to_tanka.side_effect = [2, Exception('insert failed'), 0]

        # When
        result = self.tagger.retag_existing_tanka()

        # Then
        self.assertEqual(result, {'processed': 2, 'errors': 1})
        self.assertEqual(self.assign_tags_to_tanka.call_count, 3)

    def test_returns_zero_counts_when_dictionary_is_empty(self):
        """タグ辞書が空なら短歌を取得せずに processed 0・errors 0 を返すテスト"""
        # Given
        self.get_tag_dictionary.return_value = []

        # When
        result = self.tagger.retag_existing_tanka()

        # Then
        self.assertEqual(result, NO_COUNTS)
        self.supabase.table.assert_not_called()
        self.assign_tags_to_tanka.assert_not_called()

    def test_returns_one_error_when_whole_method_fails(self):
        """メソッド全体で例外が出たら processed 0・errors 1 を返すテスト"""
        # Given
        self.get_tag_dictionary.side_effect = Exception('dictionary failed')

        # When
        result = self.tagger.retag_existing_tanka()

        # Then
        self.assertEqual(result, WHOLE_FAILURE)

    def test_passes_auto_retag_as_assigned_by(self):
        """各短歌の tweet_id と一致結果に 'auto_retag' を添えて assign_tags_to_tanka に渡すテスト"""
        # Given
        self.assign_tags_to_tanka.return_value = 1

        # When
        self.tagger.retag_existing_tanka()

        # Then
        self.assertEqual(
            self.assign_tags_to_tanka.call_args_list,
            [call(row['tweet_id'], MATCHES, 'auto_retag') for row in TANKA_ROWS],
        )

    def test_applies_limit_when_given(self):
        """limit を渡したらクエリに .limit(limit) を付け、絞り込んだクエリの結果を処理するテスト"""
        # Given
        self.assign_tags_to_tanka.return_value = 1
        self.query.limit.return_value.execute.return_value.data = TANKA_ROWS[:1]

        # When
        result = self.tagger.retag_existing_tanka(limit=5)

        # Then
        self.query.limit.assert_called_once_with(5)
        self.assertEqual(result, {'processed': 1, 'errors': 0})

    def test_does_not_apply_limit_when_omitted(self):
        """limit を渡さなければクエリに .limit を付けないテスト"""
        # Given
        self.assign_tags_to_tanka.return_value = 1

        # When
        result = self.tagger.retag_existing_tanka()

        # Then
        self.query.limit.assert_not_called()
        self.assertEqual(result, {'processed': 3, 'errors': 0})


if __name__ == '__main__':
    unittest.main()
