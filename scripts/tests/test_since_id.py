#!/usr/bin/env python3
"""
since_id の読み書き（metadata テーブルからの取得・upsert・例外の扱い）のテストケース
"""

import os
import sys
import unittest
from unittest.mock import call, patch

# scripts から tests.test_since_id として読み込んだときも collector_support を import できるようにする
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from collector_support import create_collector, create_historical_collector

# 既定値の '1' と見分けられるよう、行がある場合の値は '1' 以外にする
STORED_SINCE_ID = '1867500000000000000'
DEFAULT_SINCE_ID = '1'
NEW_SINCE_ID = '1867600000000000000'


class GetSinceIdCases:
    """get_since_id を持つクラスに共通のケース。サブクラスの setUp で self.target を用意する"""

    def setUp(self):
        # collector_support の supabase モックは全インスタンスで共有されるため、テストごとに新しいモックへ替える
        self.supabase = self.enterContext(patch.object(self.target, 'supabase'))
        self.execute = self.supabase.table.return_value.select.return_value.eq.return_value.execute

    def check_returns_value_of_stored_row(self):
        """metadata に行があれば、その value を返す"""
        # Given
        self.execute.return_value.data = [{'value': STORED_SINCE_ID}]

        # When
        result = self.target.get_since_id()

        # Then
        self.assertEqual(result, STORED_SINCE_ID)

    def check_returns_default_when_no_row(self):
        """metadata に行が無ければ（data が空なら）'1' を返す"""
        # Given
        self.execute.return_value.data = []

        # When
        result = self.target.get_since_id()

        # Then
        self.assertEqual(result, DEFAULT_SINCE_ID)

    def check_returns_default_when_execute_raises(self):
        """execute() が例外を投げたら '1' を返し、例外を外に出さない"""
        # Given
        self.execute.side_effect = Exception('select failed')

        # When
        # assertRaises で囲まないことで、例外が外に出ないことも確かめる
        result = self.target.get_since_id()

        # Then
        self.assertEqual(result, DEFAULT_SINCE_ID)

    def check_queries_metadata_by_since_id_key(self):
        """table('metadata')、select('value')、eq('key', 'since_id')、execute() の順に呼ぶ"""
        # Given
        self.execute.return_value.data = [{'value': STORED_SINCE_ID}]

        # When
        self.target.get_since_id()

        # Then
        self.assertEqual(self.supabase.mock_calls, [
            call.table('metadata'),
            call.table().select('value'),
            call.table().select().eq('key', 'since_id'),
            call.table().select().eq().execute(),
        ])


class TestCollectorGetSinceId(GetSinceIdCases, unittest.TestCase):
    def setUp(self):
        self.target = create_collector()
        super().setUp()

    def test_returns_value_of_stored_row(self):
        """TankaCollector: metadata に行があれば value を返すテスト"""
        self.check_returns_value_of_stored_row()

    def test_returns_default_when_no_row(self):
        """TankaCollector: metadata に行が無ければ '1' を返すテスト"""
        self.check_returns_default_when_no_row()

    def test_returns_default_when_execute_raises(self):
        """TankaCollector: execute() が例外を投げたら '1' を返し、例外を外に出さないテスト"""
        self.check_returns_default_when_execute_raises()

    def test_queries_metadata_by_since_id_key(self):
        """TankaCollector: table('metadata')・select('value')・eq('key', 'since_id') の順に呼ぶテスト"""
        self.check_queries_metadata_by_since_id_key()


class TestHistoricalCollectorGetSinceId(GetSinceIdCases, unittest.TestCase):
    def setUp(self):
        self.target = create_historical_collector()
        super().setUp()

    def test_returns_value_of_stored_row(self):
        """HistoricalTankaCollector: metadata に行があれば value を返すテスト"""
        self.check_returns_value_of_stored_row()

    def test_returns_default_when_no_row(self):
        """HistoricalTankaCollector: metadata に行が無ければ '1' を返すテスト"""
        self.check_returns_default_when_no_row()

    def test_returns_default_when_execute_raises(self):
        """HistoricalTankaCollector: execute() が例外を投げたら '1' を返し、例外を外に出さないテスト"""
        self.check_returns_default_when_execute_raises()

    def test_queries_metadata_by_since_id_key(self):
        """HistoricalTankaCollector: table('metadata')・select('value')・eq('key', 'since_id') の順に呼ぶテスト"""
        self.check_queries_metadata_by_since_id_key()


class TestCollectorSetSinceId(unittest.TestCase):
    def setUp(self):
        self.target = create_collector()
        # collector_support の supabase モックは全インスタンスで共有されるため、テストごとに新しいモックへ替える
        self.supabase = self.enterContext(patch.object(self.target, 'supabase'))
        self.upsert = self.supabase.table.return_value.upsert

    def test_upserts_since_id_row(self):
        """TankaCollector: metadata へ key='since_id'・value=引数・updated_at を持つ dict を upsert するテスト"""
        # Given
        since_id = NEW_SINCE_ID

        # When
        self.target.set_since_id(since_id)

        # Then
        self.supabase.table.assert_called_once_with('metadata')
        self.upsert.assert_called_once()
        self.upsert.return_value.execute.assert_called_once_with()
        row = self.upsert.call_args.args[0]
        self.assertEqual(row['key'], 'since_id')
        self.assertEqual(row['value'], since_id)
        # updated_at は実行時刻で決まるため、値ではなくキーの有無を見る
        self.assertIn('updated_at', row)

    def test_reraises_execute_error(self):
        """TankaCollector: upsert の execute() が投げた例外を、同じオブジェクトのまま投げ直すテスト"""
        # Given
        error = Exception('upsert failed')
        self.upsert.return_value.execute.side_effect = error

        # When
        with self.assertRaises(Exception) as raised:
            self.target.set_since_id(NEW_SINCE_ID)

        # Then
        self.assertIs(raised.exception, error)


if __name__ == '__main__':
    unittest.main()
