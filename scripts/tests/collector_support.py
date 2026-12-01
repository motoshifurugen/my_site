"""
TankaCollector のテストで共有する準備
"""

import os
import sys
from unittest.mock import MagicMock, patch

# パッケージが入っている環境でも外部へつながないよう、有無を調べずに替える
for package_name in ('requests', 'supabase', 'dotenv'):
    sys.modules[package_name] = MagicMock()

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from fetch_and_store_tanka_supabase import TankaCollector

DUMMY_ENV = {
    'X_BEARER_TOKEN': 'dummy_token',
    'X_USER_ID': '123456789',
    'SUPABASE_URL': 'https://dummy.supabase.co',
    'SUPABASE_SERVICE_ROLE_KEY': 'dummy_key'
}


def create_collector() -> TankaCollector:
    with patch.dict(os.environ, DUMMY_ENV):
        return TankaCollector()
