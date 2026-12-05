#!/usr/bin/env python3
"""
短歌スクリプト3本の __init__ が環境変数を調べる処理（欠落・空文字での終了と create_client の呼び出し）のテストケース
"""

import os
import sys
import unittest
from unittest.mock import patch

# scripts から tests.test_init_env として読み込んだときも collector_support を import できるようにする
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
# requests・supabase・dotenv をモックへ替えるため、スクリプトのクラスより先に読み込む
from collector_support import DUMMY_ENV
from auto_tag_tanka import TankaTagger
from backfill_historical_tanka import HistoricalTankaCollector
from fetch_and_store_tanka_supabase import TankaCollector

SUPABASE_ENV_NAMES = ('SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY')
COLLECTOR_ENV_NAMES = ('X_BEARER_TOKEN', 'X_USER_ID') + SUPABASE_ENV_NAMES
EXIT_CODE_MISSING_ENV = 1


class InitEnvCases:
    """環境変数を調べる __init__ に共通のケース。サブクラスで target_class・create_client_target・required_env_names を決める"""

    def setUp(self):
        # collector_support の create_client モックは3モジュールで共有され呼び出しが積み上がるため、テストごとに新しいモックへ替える
        self.create_client = self.enterContext(patch(self.create_client_target))

    def create_target(self, env):
        with patch.dict(os.environ, env, clear=True):
            return self.target_class()

    def check_exits_when_each_env_is_missing(self):
        """必要な環境変数を1つずつ欠かすと、どれを欠かしても終了コード1で終わる"""
        for name in self.required_env_names:
            with self.subTest(missing=name):
                # Given
                env = {key: value for key, value in DUMMY_ENV.items() if key != name}

                # When
                with self.assertRaises(SystemExit) as raised:
                    self.create_target(env)

                # Then
                self.assertEqual(raised.exception.code, EXIT_CODE_MISSING_ENV)

    def check_exits_when_each_env_is_empty(self):
        """必要な環境変数を1つずつ空文字にすると、どれを空にしても終了コード1で終わる"""
        for name in self.required_env_names:
            with self.subTest(empty=name):
                # Given
                env = {**DUMMY_ENV, name: ''}

                # When
                with self.assertRaises(SystemExit) as raised:
                    self.create_target(env)

                # Then
                self.assertEqual(raised.exception.code, EXIT_CODE_MISSING_ENV)

    def check_calls_create_client_with_supabase_env(self):
        """環境変数がそろっていれば、create_client を SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY の値で1回呼ぶ"""
        # Given
        env = dict(DUMMY_ENV)

        # When
        self.create_target(env)

        # Then
        self.create_client.assert_called_once_with(
            DUMMY_ENV['SUPABASE_URL'], DUMMY_ENV['SUPABASE_SERVICE_ROLE_KEY']
        )


class CollectorInitEnvCases(InitEnvCases):
    """X API を使う2つのコレクターに共通のケース"""

    required_env_names = COLLECTOR_ENV_NAMES

    def check_sets_bearer_authorization_header(self):
        """headers['Authorization'] は 'Bearer ' に X_BEARER_TOKEN の値を続けた文字列になる"""
        # Given
        env = dict(DUMMY_ENV)

        # When
        target = self.create_target(env)

        # Then
        self.assertEqual(target.headers['Authorization'], f"Bearer {DUMMY_ENV['X_BEARER_TOKEN']}")


class TestTankaTaggerInit(InitEnvCases, unittest.TestCase):
    target_class = TankaTagger
    create_client_target = 'auto_tag_tanka.create_client'
    required_env_names = SUPABASE_ENV_NAMES

    def test_exits_when_each_env_is_missing(self):
        """TankaTagger: SUPABASE の環境変数を1つでも欠かすと終了コード1で終わるテスト"""
        self.check_exits_when_each_env_is_missing()

    def test_exits_when_each_env_is_empty(self):
        """TankaTagger: SUPABASE の環境変数が空文字なら終了コード1で終わるテスト"""
        self.check_exits_when_each_env_is_empty()

    def test_calls_create_client_with_supabase_env(self):
        """TankaTagger: create_client を SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY の値で1回呼ぶテスト"""
        self.check_calls_create_client_with_supabase_env()

    def test_creates_without_x_env(self):
        """TankaTagger: X_BEARER_TOKEN と X_USER_ID が無くても作れるテスト"""
        # Given
        env = {name: DUMMY_ENV[name] for name in SUPABASE_ENV_NAMES}

        # When
        # assertRaises で囲まないことで、SystemExit が出ないことも確かめる
        self.create_target(env)

        # Then
        self.create_client.assert_called_once_with(
            DUMMY_ENV['SUPABASE_URL'], DUMMY_ENV['SUPABASE_SERVICE_ROLE_KEY']
        )


class TestHistoricalTankaCollectorInit(CollectorInitEnvCases, unittest.TestCase):
    target_class = HistoricalTankaCollector
    create_client_target = 'backfill_historical_tanka.create_client'

    def test_exits_when_each_env_is_missing(self):
        """HistoricalTankaCollector: 4つの環境変数のどれを欠かしても終了コード1で終わるテスト"""
        self.check_exits_when_each_env_is_missing()

    def test_exits_when_each_env_is_empty(self):
        """HistoricalTankaCollector: 4つの環境変数のどれが空文字でも終了コード1で終わるテスト"""
        self.check_exits_when_each_env_is_empty()

    def test_calls_create_client_with_supabase_env(self):
        """HistoricalTankaCollector: create_client を SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY の値で1回呼ぶテスト"""
        self.check_calls_create_client_with_supabase_env()

    def test_sets_bearer_authorization_header(self):
        """HistoricalTankaCollector: headers['Authorization'] が 'Bearer ' + X_BEARER_TOKEN になるテスト"""
        self.check_sets_bearer_authorization_header()


class TestTankaCollectorInit(CollectorInitEnvCases, unittest.TestCase):
    target_class = TankaCollector
    create_client_target = 'fetch_and_store_tanka_supabase.create_client'

    def test_exits_when_each_env_is_missing(self):
        """TankaCollector: 4つの環境変数のどれを欠かしても終了コード1で終わるテスト"""
        self.check_exits_when_each_env_is_missing()

    def test_exits_when_each_env_is_empty(self):
        """TankaCollector: 4つの環境変数のどれが空文字でも終了コード1で終わるテスト"""
        self.check_exits_when_each_env_is_empty()

    def test_calls_create_client_with_supabase_env(self):
        """TankaCollector: create_client を SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY の値で1回呼ぶテスト"""
        self.check_calls_create_client_with_supabase_env()

    def test_sets_bearer_authorization_header(self):
        """TankaCollector: headers['Authorization'] が 'Bearer ' + X_BEARER_TOKEN になるテスト"""
        self.check_sets_bearer_authorization_header()


if __name__ == '__main__':
    unittest.main()
