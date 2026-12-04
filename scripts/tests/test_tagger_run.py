#!/usr/bin/env python3
"""
TankaTagger.run のモード振り分けと終了コードのテストケース
"""

import os
import sys
import unittest
from unittest.mock import patch

# scripts から tests.test_tagger_run として読み込んだときも collector_support を import できるようにする
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from collector_support import create_tagger

LIMIT = 5
NO_COUNTS = {'processed': 0, 'errors': 0}


class TestTankaTaggerRun(unittest.TestCase):
    """mode に応じて未タグ付けの処理か再処理のどちらか一方を呼び、例外が出たらコード1で終わる"""

    def setUp(self):
        self.tagger = create_tagger()
        self.process_untagged_tanka = self.enterContext(patch.object(self.tagger, 'process_untagged_tanka'))
        self.retag_existing_tanka = self.enterContext(patch.object(self.tagger, 'retag_existing_tanka'))

        self.process_untagged_tanka.return_value = NO_COUNTS
        self.retag_existing_tanka.return_value = NO_COUNTS

    def test_untagged_mode_processes_untagged_tanka_only(self):
        """untagged モードでは limit を渡して未タグ付けの処理だけを1回呼ぶテスト"""
        # Given: 既定の戻り値

        # When
        self.tagger.run('untagged', LIMIT)

        # Then
        self.process_untagged_tanka.assert_called_once_with(LIMIT)
        self.retag_existing_tanka.assert_not_called()

    def test_retag_mode_retags_existing_tanka_only(self):
        """retag モードでは limit を渡して再処理だけを1回呼ぶテスト"""
        # Given: 既定の戻り値

        # When
        self.tagger.run('retag', LIMIT)

        # Then
        self.retag_existing_tanka.assert_called_once_with(LIMIT)
        self.process_untagged_tanka.assert_not_called()

    def test_defaults_to_untagged_mode_without_limit(self):
        """引数を省くと limit なしで未タグ付けの処理を呼ぶテスト"""
        # Given: 既定の戻り値

        # When
        self.tagger.run()

        # Then
        self.process_untagged_tanka.assert_called_once_with(None)
        self.retag_existing_tanka.assert_not_called()

    def test_invalid_mode_returns_without_processing(self):
        """無効なモードではどちらの処理も呼ばず、SystemExit を出さずに戻るテスト"""
        # Given: 既定の戻り値

        # When: SystemExit が出ればテストはエラーで落ちる
        result = self.tagger.run('unknown', LIMIT)

        # Then
        self.assertIsNone(result)
        self.process_untagged_tanka.assert_not_called()
        self.retag_existing_tanka.assert_not_called()

    def test_exits_with_code_1_when_processing_untagged_raises(self):
        """未タグ付けの処理で例外が出たらコード1で終わるテスト"""
        # Given
        self.process_untagged_tanka.side_effect = Exception('process failed')

        # When
        with self.assertRaises(SystemExit) as context:
            self.tagger.run('untagged', LIMIT)

        # Then
        self.assertEqual(context.exception.code, 1)

    def test_exits_with_code_1_when_retagging_raises(self):
        """再処理で例外が出たらコード1で終わるテスト"""
        # Given
        self.retag_existing_tanka.side_effect = Exception('retag failed')

        # When
        with self.assertRaises(SystemExit) as context:
            self.tagger.run('retag', LIMIT)

        # Then
        self.assertEqual(context.exception.code, 1)


if __name__ == '__main__':
    unittest.main()
