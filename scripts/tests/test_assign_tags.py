#!/usr/bin/env python3
"""
短歌へのタグ割り当て（上位3件・重複除去・例外時0）のテストケース
"""

import unittest
from unittest.mock import patch

from collector_support import create_collector, create_tagger

TWEET_ID = 1234567890
ASSIGNED_BY = 'manual'


def create_row(tag_id, score):
    """tanka_tags に insert する1行"""
    return {
        'tweet_id': TWEET_ID,
        'tag_id': tag_id,
        'score': score,
        'assigned_by': ASSIGNED_BY,
    }


class AssignTagsCases:
    """タグ割り当てを持つクラスに共通のケース。サブクラスの setUp で self.target と self.assign_tags(tweet_id, tag_matches, assigned_by) を用意する"""

    def setUp(self):
        # collector_support の supabase モックは全インスタンスで共有されるため、テストごとに新しいモックへ替える
        self.supabase = self.enterContext(patch.object(self.target, 'supabase'))
        self.table = self.supabase.table.return_value

    def check_inserts_top_three(self):
        """4件の候補から先頭3件だけを insert し、3 を返す"""
        # Given
        tag_matches = [(1, 0.9), (2, 0.8), (3, 0.7), (4, 0.6)]

        # When
        result = self.assign_tags(TWEET_ID, tag_matches, ASSIGNED_BY)

        # Then
        self.assertEqual(result, 3)
        self.supabase.table.assert_any_call('tanka_tags')
        self.table.insert.assert_called_once_with([
            create_row(1, 0.9),
            create_row(2, 0.8),
            create_row(3, 0.7),
        ])

    def check_merges_duplicate_tag_ids(self):
        """先頭3件に同じ tag_id があれば最初の1件だけを insert し、まとめた後の件数を返す"""
        # Given
        tag_matches = [(1, 0.9), (1, 0.8), (2, 0.7), (3, 0.6)]

        # When
        result = self.assign_tags(TWEET_ID, tag_matches, ASSIGNED_BY)

        # Then
        self.assertEqual(result, 2)
        self.table.insert.assert_called_once_with([
            create_row(1, 0.9),
            create_row(2, 0.7),
        ])

    def check_row_has_columns_and_assigned_by(self):
        """insert する行が tweet_id・tag_id・score・assigned_by を持ち、assigned_by に引数の値が入る"""
        # Given
        tag_matches = [(5, 0.75)]

        # When
        self.assign_tags(TWEET_ID, tag_matches, ASSIGNED_BY)

        # Then
        rows = self.table.insert.call_args.args[0]
        self.assertEqual(len(rows), 1)
        self.assertEqual(set(rows[0]), {'tweet_id', 'tag_id', 'score', 'assigned_by'})
        self.assertEqual(rows[0]['tweet_id'], TWEET_ID)
        self.assertEqual(rows[0]['tag_id'], 5)
        self.assertEqual(rows[0]['score'], 0.75)
        self.assertEqual(rows[0]['assigned_by'], ASSIGNED_BY)

    def check_empty_matches_deletes_without_insert(self):
        """候補が空のとき、delete().eq('tweet_id', ...) は呼ぶが insert は呼ばずに 0 を返す"""
        # Given
        tag_matches = []

        # When
        result = self.assign_tags(TWEET_ID, tag_matches, ASSIGNED_BY)

        # Then
        self.assertEqual(result, 0)
        self.supabase.table.assert_any_call('tanka_tags')
        self.table.delete.assert_called_once_with()
        self.table.delete.return_value.eq.assert_called_once_with('tweet_id', TWEET_ID)
        self.table.insert.assert_not_called()

    def check_execute_error_returns_zero(self):
        """execute() が例外を投げたとき、例外を外に出さずに 0 を返す"""
        # Given
        self.table.delete.return_value.eq.return_value.execute.side_effect = Exception('execute failed')
        tag_matches = [(1, 0.9), (2, 0.8)]

        # When
        result = self.assign_tags(TWEET_ID, tag_matches, ASSIGNED_BY)

        # Then
        self.assertEqual(result, 0)


class TestCollectorAssignTags(AssignTagsCases, unittest.TestCase):
    def setUp(self):
        self.target = create_collector()
        self.assign_tags = self.target._assign_tags_to_tanka
        super().setUp()

    def test_inserts_top_three(self):
        """TankaCollector: 4件の候補から先頭3件だけを insert し、3 を返すテスト"""
        self.check_inserts_top_three()

    def test_merges_duplicate_tag_ids(self):
        """TankaCollector: 先頭3件の重複 tag_id を1件にまとめ、まとめた後の件数を返すテスト"""
        self.check_merges_duplicate_tag_ids()

    def test_row_has_columns_and_assigned_by(self):
        """TankaCollector: insert する行の列と assigned_by の値のテスト"""
        self.check_row_has_columns_and_assigned_by()

    def test_empty_matches_deletes_without_insert(self):
        """TankaCollector: 候補が空なら delete だけ呼び、0 を返すテスト"""
        self.check_empty_matches_deletes_without_insert()

    def test_execute_error_returns_zero(self):
        """TankaCollector: execute() の例外を外に出さず 0 を返すテスト"""
        self.check_execute_error_returns_zero()


class TestTaggerAssignTags(AssignTagsCases, unittest.TestCase):
    def setUp(self):
        self.target = create_tagger()
        self.assign_tags = self.target.assign_tags_to_tanka
        super().setUp()

    def test_inserts_top_three(self):
        """TankaTagger: 4件の候補から先頭3件だけを insert し、3 を返すテスト"""
        self.check_inserts_top_three()

    def test_merges_duplicate_tag_ids(self):
        """TankaTagger: 先頭3件の重複 tag_id を1件にまとめ、まとめた後の件数を返すテスト"""
        self.check_merges_duplicate_tag_ids()

    def test_row_has_columns_and_assigned_by(self):
        """TankaTagger: insert する行の列と assigned_by の値のテスト"""
        self.check_row_has_columns_and_assigned_by()

    def test_empty_matches_deletes_without_insert(self):
        """TankaTagger: 候補が空なら delete だけ呼び、0 を返すテスト"""
        self.check_empty_matches_deletes_without_insert()

    def test_execute_error_returns_zero(self):
        """TankaTagger: execute() の例外を外に出さず 0 を返すテスト"""
        self.check_execute_error_returns_zero()


if __name__ == '__main__':
    unittest.main()
