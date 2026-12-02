#!/usr/bin/env python3
"""
短歌とタグ辞書の一致判定のテストケース
"""

import unittest

from collector_support import create_collector, create_tagger


def create_entry(keyword, match_type, priority, tag_id, tag_name):
    """_get_tag_dictionary と get_tag_dictionary が select する列に合わせた辞書の1件"""
    return {
        'keyword': keyword,
        'match_type': match_type,
        'priority': priority,
        'tags': {
            'id': tag_id,
            'name': tag_name,
            'slug': f'tag-{tag_id}',
            'category': 'テスト',
        },
    }


class MatchKeywordsCases:
    """タグ判定を持つクラスに共通のケース。サブクラスの setUp で self.match_keywords(tanka_text, dictionary) を用意する"""

    def assert_matches(self, actual, expected):
        self.assertEqual(
            [tag_id for tag_id, _ in actual],
            [tag_id for tag_id, _ in expected],
        )
        for (tag_id, actual_score), (_, expected_score) in zip(actual, expected):
            self.assertAlmostEqual(actual_score, expected_score, msg=f'tag_id={tag_id}')

    def test_match_keywords_exact(self):
        """exact に一致したときの点数のテスト"""
        # Given
        dictionary = [create_entry('桜', 'exact', 100, 1, '春')]

        # When
        result = self.match_keywords('桜咲く', dictionary)

        # Then
        self.assert_matches(result, [(1, 1.1)])

    def test_match_keywords_lemma(self):
        """lemma に一致したときの点数のテスト"""
        # Given
        dictionary = [create_entry('桜', 'lemma', 100, 1, '春')]

        # When
        result = self.match_keywords('桜咲く', dictionary)

        # Then
        self.assert_matches(result, [(1, 0.88)])

    def test_match_keywords_regex(self):
        """regex に一致したときの点数のテスト"""
        # Given
        dictionary = [create_entry('咲.', 'regex', 100, 1, '春')]

        # When
        result = self.match_keywords('桜咲く', dictionary)

        # Then
        self.assert_matches(result, [(1, 0.99)])

    def test_match_keywords_invalid_regex(self):
        """正規表現が不正で、キーワードが本文に含まれるときの点数のテスト"""
        # Given
        dictionary = [create_entry('(花', 'regex', 100, 1, '春')]

        # When
        result = self.match_keywords('(花咲く', dictionary)

        # Then
        self.assert_matches(result, [(1, 0.77)])

    def test_match_keywords_partial(self):
        """正規表現は一致せず、2文字以上のキーワードが本文に含まれるときの点数のテスト"""
        # Given
        dictionary = [create_entry('^咲', 'regex', 100, 1, '春')]

        # When
        result = self.match_keywords('桜^咲く', dictionary)

        # Then
        self.assert_matches(result, [(1, 0.33)])

    def test_match_keywords_partial_single_character(self):
        """match_type が3種のどれでもないとき、1文字のキーワードは一致しないことのテスト"""
        # Given
        dictionary = [create_entry('桜', 'unknown', 100, 1, '春')]

        # When
        result = self.match_keywords('桜咲く', dictionary)

        # Then
        self.assert_matches(result, [])

    def test_match_keywords_sorted_by_score(self):
        """一致が複数あるとき、点数の高い順に並ぶことのテスト"""
        # Given
        dictionary = [
            create_entry('桜', 'lemma', 0, 1, '春'),
            create_entry('咲', 'exact', 0, 2, '花'),
            create_entry('桜.', 'regex', 0, 3, '植物'),
        ]

        # When
        result = self.match_keywords('桜咲く', dictionary)

        # Then
        self.assert_matches(result, [(2, 1.0), (3, 0.9), (1, 0.8)])

    def test_match_keywords_default_tags(self):
        """一致が無いとき、辞書にある既定の3タグが決まった点数で返ることのテスト"""
        # Given
        dictionary = [
            create_entry('涙', 'exact', 100, 1, '感情'),
            create_entry('山', 'exact', 100, 2, '自然'),
            create_entry('駅', 'exact', 100, 3, '日常'),
        ]

        # When
        result = self.match_keywords('桜咲く', dictionary)

        # Then
        self.assert_matches(result, [(3, 0.5), (2, 0.4), (1, 0.3)])

    def test_match_keywords_default_tags_not_added_when_matched(self):
        """一致があるとき、辞書にある既定の3タグが加わらないことのテスト"""
        # Given
        dictionary = [
            create_entry('桜', 'exact', 100, 1, '春'),
            create_entry('駅', 'exact', 100, 2, '日常'),
            create_entry('山', 'exact', 100, 3, '自然'),
            create_entry('涙', 'exact', 100, 4, '感情'),
        ]

        # When
        result = self.match_keywords('桜咲く', dictionary)

        # Then
        self.assert_matches(result, [(1, 1.1)])

    def test_match_keywords_default_tags_once_per_tag_in_dictionary(self):
        """一致が無いとき、辞書にある既定タグだけが1タグにつき1件返ることのテスト"""
        # Given
        dictionary = [
            create_entry('山', 'exact', 100, 2, '自然'),
            create_entry('森', 'exact', 90, 2, '自然'),
            create_entry('駅', 'exact', 100, 3, '日常'),
            create_entry('街', 'exact', 90, 3, '日常'),
        ]

        # When
        result = self.match_keywords('桜咲く', dictionary)

        # Then
        self.assert_matches(result, [(3, 0.5), (2, 0.4)])

    def test_match_keywords_no_default_tags(self):
        """一致が無く、辞書に既定の3タグも無いとき、空のリストが返ることのテスト"""
        # Given
        dictionary = [create_entry('海', 'exact', 100, 1, '夏')]

        # When
        result = self.match_keywords('桜咲く', dictionary)

        # Then
        self.assertEqual(result, [])


class TestMatchKeywords(MatchKeywordsCases, unittest.TestCase):
    def setUp(self):
        self.match_keywords = create_collector()._match_keywords


class TestTaggerMatchKeywords(MatchKeywordsCases, unittest.TestCase):
    def setUp(self):
        self.match_keywords = create_tagger().match_keywords


if __name__ == '__main__':
    unittest.main()
