#!/usr/bin/env python3
"""
Отдельная отправка POST /api/game/finish через curl_cffi.

Запускается кнопкой Run в PyCharm. SID и свежий Telegram initData можно
вставить в настройки ниже либо ввести в консоли. Все числовые показатели
результата намеренно равны нулю.
"""

from __future__ import annotations

from getpass import getpass
import json
import os
import sys
import uuid
from pathlib import Path
from urllib.parse import parse_qs


BASE_URL = "https://aidcrypto.blog"

# Можно вставить SID сюда. Если оставить пустым, скрипт спросит его при запуске.
SID = "ac4b5321-8e60-4914-bb2f-67136d17f9ef"

# Рекомендуется оставить пустым и вставлять свежий initData при запуске.
# Альтернативы: файл INIT_DATA_FILE или переменная окружения AID_INIT_DATA.
INIT_DATA = ""
INIT_DATA_FILE = ""

TIMEOUT_SECONDS = 30.0
IMPERSONATE = "chrome"

ZERO_RESULT = {
    "surviveS": 15,
    "kills": 27901,
    "score": 9713901,
    "level": 38,
    "maxLevel": 38,
    "evolutions": 2,
    "gifts": 4,
    "bosses": 4,
    "collectorKills": 0,
}


def require_curl_cffi():
    try:
        from curl_cffi import requests as curl_requests
    except ImportError as error:
        raise SystemExit(
            "Не установлена curl_cffi. Выполните в интерпретаторе PyCharm:\n"
            "  python3 -m pip install curl_cffi"
        ) from error
    return curl_requests


def read_sid() -> str:
    sid = SID.strip() or input("Вставьте SID игровой сессии: ").strip()
    if not sid:
        raise SystemExit("SID не введён.")
    return sid


def read_init_data() -> str:
    if INIT_DATA.strip():
        value = INIT_DATA.strip()
    elif INIT_DATA_FILE:
        value = Path(INIT_DATA_FILE).expanduser().read_text(encoding="utf-8").strip()
    else:
        value = os.environ.get("AID_INIT_DATA", "").strip()
    if not value:
        value = getpass("Вставьте свежий Telegram WebApp.initData: ").strip()
    if not value:
        raise SystemExit("Telegram initData не введён.")

    parsed = parse_qs(value, keep_blank_values=True)
    missing = sorted({"auth_date", "hash", "user"}.difference(parsed))
    if missing:
        raise SystemExit(f"initData неполный; отсутствуют поля: {', '.join(missing)}")
    return value


def main() -> int:
    sid = read_sid()
    init_data = read_init_data()
    idem_key = str(uuid.uuid4())
    headers = {
        "accept": "*/*",
        "accept-language": "ru,en-US;q=0.9,en;q=0.8",
        "content-type": "application/json",
        "origin": BASE_URL,
        "referer": f"{BASE_URL}/",
        "x-init-data": init_data,
        "x-idem-key": idem_key,
    }
    payload = {"sid": sid, **ZERO_RESULT}

    curl_requests = require_curl_cffi()
    response = curl_requests.post(
        f"{BASE_URL}/api/game/finish",
        headers=headers,
        json=payload,
        timeout=TIMEOUT_SECONDS,
        impersonate=IMPERSONATE,
    )

    try:
        response.raise_for_status()
    except Exception as error:
        snippet = response.text[:500].replace("\n", " ")
        raise RuntimeError(
            f"POST /api/game/finish: HTTP {response.status_code}: {snippet}"
        ) from error

    try:
        result = response.json()
        print(json.dumps(result, ensure_ascii=False, indent=2))
    except Exception:
        print(response.text)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, RuntimeError, json.JSONDecodeError) as error:
        print(f"Ошибка: {error}", file=sys.stderr)
        raise SystemExit(1)
