#!/usr/bin/env python3
"""
短歌の upsert（抜き出し・1回の upsert・例外の投げ直し・自動タグ付け）のテストケース
"""

import unittest
from unittest.mock import call, patch

from collector_support import create_collector, create_historical_collector

AUTHOR_ID = '123456789'
CREATED_AT = '2026-12-01T00:00:00.000Z'

TWEET_PLAIN = {
    'id': '1001',
    'author_id': AUTHOR_ID,
    'created_at': CREATED_AT,
    'text': 'しろたへの 雲のゆくへを 見送りて 窓辺にひとり 冬をむかふる #短歌',
}
TANKA_PLAIN = 'しろたへの 雲のゆくへを 見送りて 窓辺にひとり 冬をむかふる'

TWEET_BRACKET = {
    'id': '1002',
    'author_id': AUTHOR_ID,
    'created_at': '2026-12-02T00:00:00.000Z',
    'text': '【春】春風に ほどけてゆける 結び目の ゆるさをいまは 許してゐたり #短歌 #tanka',
}
TANKA_BRACKET = '春風に ほどけてゆける 結び目の ゆるさをいまは 許してゐたり'

TWEET_THIRD = {
    'id': '1003',
    'author_id': AUTHOR_ID,
    'created_at': '2026-12-03T00:00:00.000Z',
    'text': 'あをぞらに 鳥のかたちの 雲ひとつ 名前を呼べば ほどけてしまふ #短歌',
}

# #短歌 を含まない
TWEET_WITHOUT_TAG = {
    'id': '2001',
    'author_id': AUTHOR_ID,
    'created_at': CREATED_AT,
    'text': 'きょうは海辺を散歩した',
}
# #短歌 はあるが、抜き出すと空になる
TWEET_EMPTY_TANKA = {
    'id': '2002',
    'author_id': AUTHOR_ID,
    'created_at': CREATED_AT,
    'text': '#短歌 ',
}

UNEXTRACTABLE_TWEETS = [TWEET_WITHOUT_TAG, TWEET_EMPTY_TANKA]


class UpsertTankaCases:
    """upsert_tanka を持つクラスに共通のケース。サブクラスの setUp で self.target を用意する"""

    def setUp(self):
        # collector_support の supabase モックは全インスタンスで共有されるため、テストごとに新しいモックへ替える
        self.supabase = self.enterContext(patch.object(self.target, 'supabase'))
        self.upsert = self.supabase.table.return_value.upsert

    def check_returns_zero_without_table_call_when_nothing_extracted(self):
        """短歌を抜き出せないツイートだけなら 0 を返し、supabase.table を呼ばない"""
        # Given
        tweets = UNEXTRACTABLE_TWEETS

        # When
        result = self.target.upsert_tanka(tweets)

        # Then
        self.assertEqual(result, 0)
        self.supabase.table.assert_not_called()

    def check_upserts_only_extracted_rows_once(self):
        """抜き出せたツイートだけを tanka テーブルへの1回の upsert に渡し、件数を返す"""
        # Given
        tweets = [TWEET_PLAIN, TWEET_WITHOUT_TAG, TWEET_BRACKET]

        # When
        result = self.target.upsert_tanka(tweets)

        # Then
        self.assertEqual(result, 2)
        self.supabase.table.assert_called_once_with('tanka')
        self.upsert.assert_called_once()
        self.upsert.return_value.execute.assert_called_once_with()
        rows = self.upsert.call_args.args[0]
        self.assertEqual([row['tweet_id'] for row in rows], [1001, 1002])

    def check_row_has_converted_ids_and_original_values(self):
        """upsert する行の tweet_id・author_id は int、created_at・original_text・tanka は元の値で、extracted_at のキーがある"""
        # Given
        tweets = [TWEET_PLAIN, TWEET_BRACKET]

        # When
        self.target.upsert_tanka(tweets)

        # Then
        rows = self.upsert.call_args.args[0]
        self.assertEqual(len(rows), 2)
        for row, tweet, tanka in zip(rows, tweets, [TANKA_PLAIN, TANKA_BRACKET]):
            self.assertIsInstance(row['tweet_id'], int)
            self.assertEqual(row['tweet_id'], int(tweet['id']))
            self.assertIsInstance(row['author_id'], int)
            self.assertEqual(row['author_id'], int(tweet['author_id']))
            self.assertEqual(row['created_at'], tweet['created_at'])
            self.assertEqual(row['original_text'], tweet['text'])
            self.assertEqual(row['tanka'], tanka)
            # extracted_at は実行時刻で決まるため、値ではなくキーの有無を見る
            self.assertIn('extracted_at', row)

    def check_reraises_execute_error(self):
        """upsert の execute() が投げた例外を、同じオブジェクトのまま呼び出し元へ投げ直す"""
        # Given
        error = Exception('upsert failed')
        self.upsert.return_value.execute.side_effect = error

        # When
        with self.assertRaises(Exception) as raised:
            self.target.upsert_tanka([TWEET_PLAIN])

        # Then
        self.assertIs(raised.exception, error)


class TestCollectorUpsertTanka(UpsertTankaCases, unittest.TestCase):
    def setUp(self):
        self.target = create_collector()
        super().setUp()
        self.match_keywords = self.enterContext(patch.object(self.target, '_match_keywords'))
        self.assign_tags = self.enterContext(patch.object(self.target, '_assign_tags_to_tanka'))
        self.match_keywords.return_value = []
        self.assign_tags.return_value = 0

    def test_returns_zero_without_table_call_when_nothing_extracted(self):
        """TankaCollector: 抜き出せないツイートだけなら 0 を返し、supabase.table を呼ばないテスト"""
        self.check_returns_zero_without_table_call_when_nothing_extracted()

    def test_does_not_assign_tags_when_nothing_extracted(self):
        """TankaCollector: 抜き出せないツイートだけならタグ付けもしないテスト"""
        # Given
        tweets = UNEXTRACTABLE_TWEETS

        # When
        self.target.upsert_tanka(tweets)

        # Then
        self.match_keywords.assert_not_called()
        self.assign_tags.assert_not_called()

    def test_upserts_only_extracted_rows_once(self):
        """TankaCollector: 抜き出せたツイートだけを1回の upsert に渡し、件数を返すテスト"""
        self.check_upserts_only_extracted_rows_once()

    def test_row_has_converted_ids_and_original_values(self):
        """TankaCollector: upsert する行の型と値、extracted_at キーのテスト"""
        self.check_row_has_converted_ids_and_original_values()

    def test_reraises_execute_error(self):
        """TankaCollector: upsert の execute() の例外を投げ直すテスト"""
        self.check_reraises_execute_error()

    def test_does_not_assign_tags_when_upsert_fails(self):
        """TankaCollector: upsert が失敗したらタグ付けをしないテスト"""
        # Given
        self.upsert.return_value.execute.side_effect = Exception('upsert failed')

        # When
        with self.assertRaises(Exception):
            self.target.upsert_tanka([TWEET_PLAIN])

        # Then
        self.assign_tags.assert_not_called()

    def test_matches_keywords_with_tag_dictionary_for_each_tanka(self):
        """TankaCollector: upsert した各件の短歌と tag_dictionary で _match_keywords を呼ぶテスト"""
        # Given
        tweets = [TWEET_PLAIN, TWEET_WITHOUT_TAG, TWEET_BRACKET]

        # When
        self.target.upsert_tanka(tweets)

        # Then
        self.assertEqual(self.match_keywords.call_args_list, [
            call(TANKA_PLAIN, self.target.tag_dictionary),
            call(TANKA_BRACKET, self.target.tag_dictionary),
        ])

    def test_assigns_tags_to_each_upserted_tanka(self):
        """TankaCollector: upsert した各件に _assign_tags_to_tanka(tweet_id, matches, 'auto_collect') を呼ぶテスト"""
        # Given
        matches_plain = [(1, 0.9)]
        matches_bracket = [(2, 0.8), (3, 0.7)]
        self.match_keywords.side_effect = [matches_plain, matches_bracket]
        self.assign_tags.return_value = 1
        tweets = [TWEET_PLAIN, TWEET_WITHOUT_TAG, TWEET_BRACKET]

        # When
        self.target.upsert_tanka(tweets)

        # Then
        self.assertEqual(self.assign_tags.call_args_list, [
            call(1001, matches_plain, 'auto_collect'),
            call(1002, matches_bracket, 'auto_collect'),
        ])

    def test_continues_tagging_after_one_tag_error(self):
        """TankaCollector: 1件のタグ付けが例外を投げても残りを続け、upsert した件数を返すテスト"""
        # Given
        self.assign_tags.side_effect = [Exception('tag failed'), 1, 0]
        tweets = [TWEET_PLAIN, TWEET_BRACKET, TWEET_THIRD]

        # When
        result = self.target.upsert_tanka(tweets)

        # Then
        self.assertEqual(result, 3)
        self.assertEqual(
            [c.args[0] for c in self.assign_tags.call_args_list],
            [1001, 1002, 1003],
        )

    def test_continues_tagging_after_keyword_match_error(self):
        """TankaCollector: 1件のキーワード照合が例外を投げても残りを続け、upsert した件数を返すテスト"""
        # Given
        self.match_keywords.side_effect = [[(1, 0.9)], Exception('match failed'), [(2, 0.8)]]
        self.assign_tags.return_value = 1
        tweets = [TWEET_PLAIN, TWEET_BRACKET, TWEET_THIRD]

        # When
        result = self.target.upsert_tanka(tweets)

        # Then
        self.assertEqual(result, 3)
        self.assertEqual(self.assign_tags.call_args_list, [
            call(1001, [(1, 0.9)], 'auto_collect'),
            call(1003, [(2, 0.8)], 'auto_collect'),
        ])


class TestHistoricalCollectorUpsertTanka(UpsertTankaCases, unittest.TestCase):
    def setUp(self):
        self.target = create_historical_collector()
        super().setUp()

    def test_returns_zero_without_table_call_when_nothing_extracted(self):
        """HistoricalTankaCollector: 抜き出せないツイートだけなら 0 を返し、supabase.table を呼ばないテスト"""
        self.check_returns_zero_without_table_call_when_nothing_extracted()

    def test_upserts_only_extracted_rows_once(self):
        """HistoricalTankaCollector: 抜き出せたツイートだけを1回の upsert に渡し、件数を返すテスト"""
        self.check_upserts_only_extracted_rows_once()

    def test_row_has_converted_ids_and_original_values(self):
        """HistoricalTankaCollector: upsert する行の型と値、extracted_at キーのテスト"""
        self.check_row_has_converted_ids_and_original_values()

    def test_reraises_execute_error(self):
        """HistoricalTankaCollector: upsert の execute() の例外を投げ直すテスト"""
        self.check_reraises_execute_error()


if __name__ == '__main__':
    unittest.main()
