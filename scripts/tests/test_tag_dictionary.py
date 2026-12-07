#!/usr/bin/env python3
"""
タグ辞書の取得（tag_dictionary テーブルからの select・並び替え・例外の扱い）のテストケース
"""

import os
import sys
import unittest
from unittest.mock import call, patch

# scripts から tests.test_tag_dictionary として読み込んだときも collector_support を import できるようにする
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from collector_support import create_collector, create_tagger

DICTIONARY_COLUMNS = 'keyword, match_type, priority, tags(id, name, slug, category)'

# 受け取った順のまま返すことを見るため、priority の降順に並べた2件にする
STORED_DICTIONARY = [
    {
        'keyword': '桜',
        'match_type': 'exact',
        'priority': 100,
        'tags': {'id': 1, 'name': '春', 'slug': 'spring', 'category': '季節'},
    },
    {
        'keyword': '月',
        'match_type': 'partial',
        'priority': 50,
        'tags': {'id': 2, 'name': '秋', 'slug': 'autumn', 'category': '季節'},
    },
]


class GetTagDictionaryCases:
    """タグ辞書の取得を持つクラスに共通のケース。サブクラスの setUp で self.target と self.get_tag_dictionary を用意する"""

    def setUp(self):
        # collector_support の supabase モックは全インスタンスで共有され、TankaCollector は __init__ でも
        # 辞書を取得して呼び出し記録が残るため、テストごとに新しいモックへ替える
        self.supabase = self.enterContext(patch.object(self.target, 'supabase'))
        self.execute = self.supabase.table.return_value.select.return_value.order.return_value.execute

    def check_returns_stored_dictionary(self):
        """execute() の data に入っている辞書の一覧を、そのまま返す"""
        # Given
        self.execute.return_value.data = STORED_DICTIONARY

        # When
        result = self.get_tag_dictionary()

        # Then
        self.assertEqual(result, STORED_DICTIONARY)

    def check_returns_empty_list_when_data_is_none(self):
        """data が None なら [] を返す"""
        # Given
        self.execute.return_value.data = None

        # When
        result = self.get_tag_dictionary()

        # Then
        self.assertEqual(result, [])

    def check_returns_empty_list_when_execute_raises(self):
        """execute() が例外を投げたら [] を返し、例外を外に出さない"""
        # Given
        self.execute.side_effect = Exception('select failed')

        # When
        # assertRaises で囲まないことで、例外が外に出ないことも確かめる
        result = self.get_tag_dictionary()

        # Then
        self.assertEqual(result, [])

    def check_queries_tag_dictionary_by_priority_desc(self):
        """table('tag_dictionary')、select(列)、order('priority', desc=True)、execute() の順に呼ぶ"""
        # Given
        self.execute.return_value.data = STORED_DICTIONARY

        # When
        self.get_tag_dictionary()

        # Then
        self.assertEqual(self.supabase.mock_calls, [
            call.table('tag_dictionary'),
            call.table().select(DICTIONARY_COLUMNS),
            call.table().select().order('priority', desc=True),
            call.table().select().order().execute(),
        ])


class TestTaggerGetTagDictionary(GetTagDictionaryCases, unittest.TestCase):
    def setUp(self):
        self.target = create_tagger()
        self.get_tag_dictionary = self.target.get_tag_dictionary
        super().setUp()

    def test_returns_stored_dictionary(self):
        """TankaTagger: execute() の data に入っている辞書の一覧をそのまま返すテスト"""
        self.check_returns_stored_dictionary()

    def test_returns_empty_list_when_data_is_none(self):
        """TankaTagger: data が None なら [] を返すテスト"""
        self.check_returns_empty_list_when_data_is_none()

    def test_returns_empty_list_when_execute_raises(self):
        """TankaTagger: execute() が例外を投げたら [] を返し、例外を外に出さないテスト"""
        self.check_returns_empty_list_when_execute_raises()

    def test_queries_tag_dictionary_by_priority_desc(self):
        """TankaTagger: table('tag_dictionary')・select(列)・order('priority', desc=True) の順に呼ぶテスト"""
        self.check_queries_tag_dictionary_by_priority_desc()


class TestCollectorGetTagDictionary(GetTagDictionaryCases, unittest.TestCase):
    def setUp(self):
        self.target = create_collector()
        self.get_tag_dictionary = self.target._get_tag_dictionary
        super().setUp()

    def test_returns_stored_dictionary(self):
        """TankaCollector: execute() の data に入っている辞書の一覧をそのまま返すテスト"""
        self.check_returns_stored_dictionary()

    def test_returns_empty_list_when_data_is_none(self):
        """TankaCollector: data が None なら [] を返すテスト"""
        self.check_returns_empty_list_when_data_is_none()

    def test_returns_empty_list_when_execute_raises(self):
        """TankaCollector: execute() が例外を投げたら [] を返し、例外を外に出さないテスト"""
        self.check_returns_empty_list_when_execute_raises()

    def test_queries_tag_dictionary_by_priority_desc(self):
        """TankaCollector: table('tag_dictionary')・select(列)・order('priority', desc=True) の順に呼ぶテスト"""
        self.check_queries_tag_dictionary_by_priority_desc()


if __name__ == '__main__':
    unittest.main()
