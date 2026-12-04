#!/usr/bin/env python3
"""
短歌テキストからのキーワード抽出（改行の除去・部分文字列の長さ・1文字・定型語・重複の除去）のテストケース
"""

import os
import sys
import unittest

# scripts から tests.test_extract_keywords として読み込んだときも collector_support を import できるようにする
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from collector_support import create_collector, create_tagger

# 長さ6の部分文字列が全文と同じにならないよう、7文字以上にする
EIGHT_CHAR_TEXT = '春の夜の夢ばかり'


class ExtractKeywordsCases:
    """キーワード抽出を持つクラスに共通のケース。サブクラスの setUp で self.extract_keywords を用意する"""

    def check_includes_full_text_without_line_breaks(self):
        """\\n と \\r を除いた全文が入り、改行を含む要素は無い"""
        # Given
        text = '春の夜の\n夢ばかり\r\nなる'

        # When
        result = self.extract_keywords(text)

        # Then
        self.assertIn('春の夜の夢ばかりなる', result)
        self.assertEqual([keyword for keyword in result if '\n' in keyword or '\r' in keyword], [])

    def check_includes_substrings_of_length_two_to_five_only(self):
        """長さ2〜5の部分文字列が入り、長さ6以上の部分文字列（全文を除く）は入らない"""
        # Given
        text = EIGHT_CHAR_TEXT

        # When
        result = self.extract_keywords(text)

        # Then
        for length in range(2, 6):
            for start in range(len(text) - length + 1):
                self.assertIn(text[start:start + length], result)
        self.assertNotIn(text[0:6], result)
        self.assertNotIn(text[1:7], result)
        self.assertNotIn(text[0:7], result)
        self.assertEqual(max(len(keyword) for keyword in result if keyword != text), 5)

    def check_includes_non_blank_single_chars_only(self):
        """空白でない1文字ずつが入り、半角・全角の空白だけの要素は入らない"""
        # Given
        text = '春の 夜の　夢'

        # When
        result = self.extract_keywords(text)

        # Then
        for char in ['春', 'の', '夜', '夢']:
            self.assertIn(char, result)
        self.assertNotIn(' ', result)
        self.assertNotIn('　', result)

    def check_includes_two_char_common_patterns(self):
        """部屋・希望のような2文字の定型語が本文に含まれれば入る"""
        # Given
        text = '窓のある部屋で希望を'

        # When
        result = self.extract_keywords(text)

        # Then
        self.assertIn('部屋', result)
        self.assertIn('希望', result)

    def check_has_no_duplicates(self):
        """同じ文字や部分文字列が何度も出る本文でも、結果に重複が無い"""
        # Given
        text = '春の夜の春の夜の'

        # When
        result = self.extract_keywords(text)

        # Then
        self.assertEqual(len(result), len(set(result)))

    def check_returns_empty_string_only_for_empty_text(self):
        """空文字を渡すと [''] を返す"""
        # Given
        text = ''

        # When
        result = self.extract_keywords(text)

        # Then
        self.assertEqual(result, [''])


class TestTaggerExtractKeywords(ExtractKeywordsCases, unittest.TestCase):
    def setUp(self):
        self.extract_keywords = create_tagger().extract_keywords_from_tanka

    def test_includes_full_text_without_line_breaks(self):
        """TankaTagger: \\n と \\r を除いた全文が入るテスト"""
        self.check_includes_full_text_without_line_breaks()

    def test_includes_substrings_of_length_two_to_five_only(self):
        """TankaTagger: 長さ2〜5の部分文字列が入り、長さ6以上（全文を除く）は入らないテスト"""
        self.check_includes_substrings_of_length_two_to_five_only()

    def test_includes_non_blank_single_chars_only(self):
        """TankaTagger: 空白でない1文字が入り、空白だけの文字は入らないテスト"""
        self.check_includes_non_blank_single_chars_only()

    def test_includes_two_char_common_patterns(self):
        """TankaTagger: 部屋・希望が本文に含まれれば入るテスト"""
        self.check_includes_two_char_common_patterns()

    def test_has_no_duplicates(self):
        """TankaTagger: 結果に重複が無いテスト"""
        self.check_has_no_duplicates()

    def test_returns_empty_string_only_for_empty_text(self):
        """TankaTagger: 空文字を渡すと [''] を返すテスト"""
        self.check_returns_empty_string_only_for_empty_text()


class TestCollectorExtractKeywords(ExtractKeywordsCases, unittest.TestCase):
    def setUp(self):
        self.extract_keywords = create_collector()._extract_keywords_from_tanka

    def test_includes_full_text_without_line_breaks(self):
        """TankaCollector: \\n と \\r を除いた全文が入るテスト"""
        self.check_includes_full_text_without_line_breaks()

    def test_includes_substrings_of_length_two_to_five_only(self):
        """TankaCollector: 長さ2〜5の部分文字列が入り、長さ6以上（全文を除く）は入らないテスト"""
        self.check_includes_substrings_of_length_two_to_five_only()

    def test_includes_non_blank_single_chars_only(self):
        """TankaCollector: 空白でない1文字が入り、空白だけの文字は入らないテスト"""
        self.check_includes_non_blank_single_chars_only()

    def test_includes_two_char_common_patterns(self):
        """TankaCollector: 部屋・希望が本文に含まれれば入るテスト"""
        self.check_includes_two_char_common_patterns()

    def test_has_no_duplicates(self):
        """TankaCollector: 結果に重複が無いテスト"""
        self.check_has_no_duplicates()

    def test_returns_empty_string_only_for_empty_text(self):
        """TankaCollector: 空文字を渡すと [''] を返すテスト"""
        self.check_returns_empty_string_only_for_empty_text()


if __name__ == '__main__':
    unittest.main()
