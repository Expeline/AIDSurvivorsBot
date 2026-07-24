#!/usr/bin/env python3
"""
Клиент AID Survivors на curl_cffi для трёх аккаунтов.

Для каждого аккаунта он:
  1. Пять раз вызывает POST /api/game/start.
  2. Делает паузу START_DELAY_SECONDS между запросами.
  3. Подготавливает отдельный результат для каждого SID, но намеренно не
     отправляет POST /api/game/finish.

Telegram initData является временным токеном авторизации. Значения рекомендуется
передавать через AID_INIT_DATA_1, AID_INIT_DATA_2 и AID_INIT_DATA_3.
"""

from __future__ import annotations

import base64
from getpass import getpass
import json
import os
import random
import secrets
import sys
import time
import uuid
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, parse_qsl, urlencode


BASE_URL = "https://aidcrypto.blog"
ADSGRAM_URL = "https://api.adsgram.ai/adv"
ADSGRAM_BLOCK_ID = "38327"
ADSGRAM_SDK_VERSION = "2.2.0"
TELEGRAM_PLATFORM = "weba"
TELEGRAM_WEB_APP_VERSION = "9.6"
DEFAULT_EVOS = ("star", "sea", "blackout", "storm", "heart", "raid")
RESULT_FIELDS = (
    "surviveS",
    "kills",
    "score",
    "level",
    "maxLevel",
    "evolutions",
    "gifts",
    "bosses",
    "collectorKills",
)

# ---------------------------------------------------------------------------
# НАСТРОЙКИ: этот блок заменяет аргументы командной строки.
# ---------------------------------------------------------------------------

# True — реально отправлять запросы. False — только показать безопасный preview.
EXECUTE_REQUESTS = True

# Впишите три значения сюда либо оставьте строки пустыми: тогда будут прочитаны
# AID_INIT_DATA_1..3, после чего отсутствующие значения запросятся в консоли.
INIT_DATA_ACCOUNTS = [
    "",
    "",
    ""
]
INIT_DATA_FILES = [
    "",
    "",
    "",
]

ACCOUNT_COUNT = 3
STARTS_PER_ACCOUNT = 5
START_DELAY_SECONDS = 5.0

CHAR_ID = "remix"
HYPER = True
ARCANA = "allin"
NO_FILL = False

SEND_PREFS = False
GAME_EVOS = list(DEFAULT_EVOS)

TIMEOUT_SECONDS = 30.0
IMPERSONATE = "chrome"


class AidApiError(RuntimeError):
    """Понятная ошибка ответа AID API."""


def require_curl_cffi():
    try:
        from curl_cffi import requests as curl_requests
    except ImportError as error:
        raise SystemExit(
            "Не установлена curl_cffi. Выполните:\n"
            "  python3 -m pip install curl_cffi"
        ) from error
    return curl_requests


def read_init_data(
    inline_value: str,
    path: str,
    *,
    account_number: int,
) -> str:
    if inline_value.strip():
        value = inline_value.strip()
    elif path:
        value = Path(path).expanduser().read_text(encoding="utf-8").strip()
    else:
        value = os.environ.get(f"AID_INIT_DATA_{account_number}", "").strip()
    if not value:
        value = getpass(
            f"Вставьте свежий Telegram WebApp.initData для аккаунта "
            f"{account_number}: "
        ).strip()
    if not value:
        raise SystemExit(
            f"Telegram initData для аккаунта {account_number} не введён."
        )

    parsed = parse_qs(value, keep_blank_values=True)
    required = {
        "auth_date",
        "chat_instance",
        "chat_type",
        "hash",
        "signature",
        "user",
    }
    missing = sorted(required.difference(parsed))
    if missing:
        raise SystemExit(f"initData неполный; отсутствуют поля: {', '.join(missing)}")
    return value


def validate_result(raw: dict[str, int]) -> dict[str, int]:
    if not isinstance(raw, dict):
        raise SystemExit("FINISH_RESULT должен быть словарём или None.")

    missing = [field for field in RESULT_FIELDS if field not in raw]
    extra = sorted(set(raw).difference(RESULT_FIELDS))
    if missing:
        raise SystemExit(f"В результате отсутствуют поля: {', '.join(missing)}")
    if extra:
        raise SystemExit(
            "Неизвестные поля результата: "
            f"{', '.join(extra)}. sid добавляется автоматически."
        )

    result: dict[str, int] = {}
    for field in RESULT_FIELDS:
        value = raw[field]
        if isinstance(value, bool) or not isinstance(value, int) or value < 0:
            raise SystemExit(f"{field} должен быть неотрицательным целым числом.")
        result[field] = value
    if result["maxLevel"] < result["level"]:
        raise SystemExit("maxLevel не может быть меньше level.")
    return result


def make_request_id() -> str:
    """Повторить формат SDK: три случайных uint32, склеенных без разделителя."""
    return "".join(str(secrets.randbits(32)) for _ in range(3))


def build_adsgram_request(init_data: str) -> dict[str, Any]:
    """Собрать AdsGram GET из полей Telegram WebApp.initData."""
    init_pairs = parse_qsl(init_data, keep_blank_values=True)
    init_fields = dict(init_pairs)
    try:
        user = json.loads(init_fields["user"])
        telegram_id = user["id"]
    except (KeyError, TypeError, json.JSONDecodeError) as error:
        raise SystemExit("В initData отсутствует корректный user.id.") from error

    # Telegram data-check-string: все поля initData, кроме hash и signature,
    # отсортированные по имени и соединённые переводом строки.
    data_check_string = "\n".join(
        f"{key}={value}"
        for key, value in sorted(init_pairs)
        if key not in {"hash", "signature"}
    )
    encoded_data_check_string = base64.b64encode(
        data_check_string.encode("utf-8")
    ).decode("ascii")
    encoded_data_check_string = encoded_data_check_string.replace("=", "")
    query_params = {
        "envType": "telegram",
        "blockId": ADSGRAM_BLOCK_ID,
        "platform": "MacIntel",
        "language": str(user.get("language_code") or "ru"),
        **(
            {
                "is_premium": (
                    "true" if bool(user["is_premium"]) else "false"
                )
            }
            if "is_premium" in user
            else {}
        ),
        "chat_type": init_fields["chat_type"],
        "chat_instance": init_fields["chat_instance"],
        "top_domain": "aidcrypto.blog",
        "signature": init_fields["signature"],
        "data_check_string": encoded_data_check_string,
        "sdk_version": ADSGRAM_SDK_VERSION,
        "tg_id": str(telegram_id),
        "tg_platform": TELEGRAM_PLATFORM,
        "tma_version": TELEGRAM_WEB_APP_VERSION,
        "request_id": make_request_id(),
        # raw — HMAC всей query string из официального AdsGram SDK.
        # Она меняется вместе с request_id и не равна Telegram initData.hash.
        "raw": "<GENERATED_BY_OFFICIAL_ADSGRAM_SDK>",
    }
    headers = {
        "accept": "*/*",
        "accept-language": "ru,en-US;q=0.9,en;q=0.8",
        "cache-control": "max-age=0",
        "sec-ch-ua": (
            '"Not;A=Brand";v="8", "Chromium";v="150", '
            '"Google Chrome";v="150"'
        ),
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": '"macOS"',
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "cross-site",
        "x-color-scheme": "dark",
        "x-is-fullscreen": "false",
        "referer": f"{BASE_URL}/",
    }
    return {
        "method": "GET",
        "url": f"{ADSGRAM_URL}?{urlencode(query_params)}",
        "headers": headers,
        "query_params": query_params,
    }


def redact_adsgram_request(request: dict[str, Any]) -> dict[str, Any]:
    """Подготовить безопасный вариант AdsGram-запроса для консоли."""
    redacted = {
        "method": request["method"],
        "url": ADSGRAM_URL,
        "headers": dict(request["headers"]),
        "query_params": dict(request["query_params"]),
    }
    redacted["query_params"]["data_check_string"] = redacted["query_params"]["data_check_string"][::-1]
    return redacted


def make_account_results(rng: random.Random) -> list[dict[str, int]]:
    """Создать пять результатов с уникальным surviveS для одного аккаунта."""
    survive_values = [rng.randint(270, 330)]
    survive_values.extend(rng.sample(range(901, 1_801), 4))
    rng.shuffle(survive_values)

    results: list[dict[str, int]] = []
    for survive_s in survive_values:
        level = rng.randint(46, 52)
        results.append(
            validate_result(
                {
                    "surviveS": survive_s,
                    "kills": rng.randint(24_000, 42_000),
                    "score": rng.randint(8_000_001, 10_000_000),
                    "level": level,
                    "maxLevel": level,
                    "evolutions": rng.randint(1, 3),
                    "gifts": 5,
                    "bosses": 5,
                    "collectorKills": 1,
                }
            )
        )
    return results


class AidApiClient:
    def __init__(
        self,
        init_data: str | None,
        *,
        execute: bool,
        timeout: float = 30.0,
        impersonate: str = "chrome",
    ) -> None:
        self.init_data = init_data
        self.execute = execute
        self.timeout = timeout
        self.impersonate = impersonate

    def _headers(self, idem_key: str | None = None) -> dict[str, str]:
        headers = {
            "accept": "*/*",
            "accept-language": "ru,en-US;q=0.9,en;q=0.8",
            "content-type": "application/json",
            "origin": BASE_URL,
            "referer": f"{BASE_URL}/",
            "x-init-data": self.init_data or "<TELEGRAM_INIT_DATA>",
        }
        if idem_key:
            headers["x-idem-key"] = idem_key
        return headers

    def _post(
        self,
        path: str,
        payload: dict[str, Any],
        *,
        idem_key: str | None = None,
    ) -> dict[str, Any]:
        if not self.execute:
            preview_headers = self._headers(idem_key)
            preview_headers["x-init-data"] = "<REDACTED>"
            print(
                json.dumps(
                    {
                        "method": "POST",
                        "url": f"{BASE_URL}{path}",
                        "headers": preview_headers,
                        "json": payload,
                    },
                    ensure_ascii=False,
                    indent=2,
                )
            )
            return {}

        curl_requests = require_curl_cffi()
        response = curl_requests.post(
            f"{BASE_URL}{path}",
            headers=self._headers(idem_key),
            json=payload,
            timeout=self.timeout,
            impersonate=self.impersonate,
        )
        try:
            response.raise_for_status()
        except Exception as error:
            snippet = response.text[:500].replace("\n", " ")
            raise AidApiError(
                f"POST {path}: HTTP {response.status_code}: {snippet}"
            ) from error
        try:
            data = response.json()
        except Exception as error:
            raise AidApiError(f"POST {path}: сервер вернул не JSON.") from error
        if not isinstance(data, dict):
            raise AidApiError(f"POST {path}: ожидался JSON-объект.")
        return data

    def start_game(
        self,
        *,
        char_id: str,
        hyper: bool,
        arcana: str,
        no_fill: bool,
    ) -> dict[str, Any]:
        return self._post(
            "/api/game/start",
            {
                "charId": char_id,
                "hyper": hyper,
                "arcana": arcana,
                "noFill": no_fill,
            },
        )

    def save_seen_evolutions(self, evolutions: list[str]) -> dict[str, Any]:
        return self._post("/api/prefs", {"gameEvos": evolutions})

    def finish_game(self, sid: str, result: dict[str, int]) -> dict[str, Any]:
        body: dict[str, Any] = dict(result)
        body["sid"] = sid
        return self._post(
            "/api/game/finish",
            body,
            idem_key=str(uuid.uuid4()),
        )


def main() -> int:
    if len(INIT_DATA_ACCOUNTS) != ACCOUNT_COUNT:
        raise SystemExit(
            f"INIT_DATA_ACCOUNTS должен содержать {ACCOUNT_COUNT} значения."
        )
    if len(INIT_DATA_FILES) != ACCOUNT_COUNT:
        raise SystemExit(
            f"INIT_DATA_FILES должен содержать {ACCOUNT_COUNT} значения."
        )

    init_data_accounts = (
        [
            read_init_data(
                INIT_DATA_ACCOUNTS[index],
                INIT_DATA_FILES[index],
                account_number=index + 1,
            )
            for index in range(ACCOUNT_COUNT)
        ]
        if EXECUTE_REQUESTS
        else [None] * ACCOUNT_COUNT
    )
    evolutions = [str(item).strip() for item in GAME_EVOS if str(item).strip()]
    rng = random.Random()
    account_results = [
        make_account_results(rng) for _ in range(ACCOUNT_COUNT)
    ]
    total_starts = ACCOUNT_COUNT * STARTS_PER_ACCOUNT
    start_number = 0

    request_plan: list[dict[str, Any]] = []
    for account_index, results in enumerate(account_results, start=1):
        for session_index, result in enumerate(results, start=1):
            request_plan.append(
                {
                    "account": account_index,
                    "session": session_index,
                    "start": {
                        "method": "POST",
                        "path": "/api/game/start",
                        "json": {
                            "charId": CHAR_ID,
                            "hyper": HYPER,
                            "arcana": ARCANA,
                            "noFill": NO_FILL,
                        },
                    },
                    "finish_not_sent": {
                        "method": "POST",
                        "path": "/api/game/finish",
                        "json": {
                            "sid": (
                                f"<SID_ACCOUNT_{account_index}_"
                                f"SESSION_{session_index}>"
                            ),
                            **result,
                        },
                    },
                }
            )

    # print("ПЛАН СГЕНЕРИРОВАННЫХ ЗАПРОСОВ (ДО ОТПРАВКИ START):")
    # print(json.dumps(request_plan, ensure_ascii=False, indent=2))

    for account_index, init_data in enumerate(init_data_accounts, start=1):
        client = AidApiClient(
            init_data,
            execute=EXECUTE_REQUESTS,
            timeout=TIMEOUT_SECONDS,
            impersonate=IMPERSONATE,
        )
        for session_index, result in enumerate(
            account_results[account_index - 1],
            start=1,
        ):
            if start_number:
                print(
                    f"Пауза {START_DELAY_SECONDS:g} с перед следующим start…",
                    flush=True,
                )
                time.sleep(START_DELAY_SECONDS)

            if init_data is not None:
                adsgram_request = build_adsgram_request(init_data)
                print("\nADSGRAM REQUEST (НЕ ОТПРАВЛЯЕТСЯ):")
                print(
                    json.dumps(
                        redact_adsgram_request(adsgram_request),
                        ensure_ascii=False,
                        indent=2,
                    )
                )

                # Вызов AdsGram намеренно отключён. В переменной url уже
                # находится полная query string для текущего аккаунта.
                # curl_requests = require_curl_cffi()
                # adsgram_response = curl_requests.get(
                #     adsgram_request["url"],
                #     headers=adsgram_request["headers"],
                #     timeout=TIMEOUT_SECONDS,
                #     impersonate=IMPERSONATE,
                # )
                # adsgram_response.raise_for_status()
                # print("ADSGRAM RESPONSE:")
                # print(adsgram_response.text)
            else:
                print(
                    "\nADSGRAM REQUEST (НЕ ОТПРАВЛЯЕТСЯ): "
                    "query params требуют INIT_DATA аккаунта."
                )

            start_number += 1
            start_response = client.start_game(
                char_id=CHAR_ID,
                hyper=HYPER,
                arcana=ARCANA,
                no_fill=NO_FILL,
            )
            if EXECUTE_REQUESTS:
                sid = start_response.get("sid")
                if not isinstance(sid, str) or not sid:
                    raise AidApiError(
                        f"Аккаунт {account_index}, start {session_index}: "
                        "сервер не вернул непустой sid."
                    )
            else:
                sid = (
                    f"<SID_ACCOUNT_{account_index}_"
                    f"SESSION_{session_index}>"
                )

            print(
                f"\nSTART {start_number}/{total_starts}: аккаунт "
                f"{account_index}, сессия {session_index}"
            )
            if EXECUTE_REQUESTS:
                print(json.dumps(start_response, ensure_ascii=False, indent=2))
            print("ПОДГОТОВЛЕННЫЙ FINISH (НЕ ОТПРАВЛЯЕТСЯ):")
            print(
                json.dumps(
                    {"sid": sid, **result},
                    ensure_ascii=False,
                    indent=2,
                )
            )

            if SEND_PREFS:
                prefs_response = client.save_seen_evolutions(evolutions)
                if EXECUTE_REQUESTS:
                    print("PREFS RESPONSE:")
                    print(
                        json.dumps(
                            prefs_response,
                            ensure_ascii=False,
                            indent=2,
                        )
                    )

            # ЭТИЧЕСКОЕ ОГРАНИЧЕНИЕ: finish намеренно не отправляется.
            # finish_response = client.finish_game(sid, result)
            # print("FINISH RESPONSE:")
            # print(json.dumps(finish_response, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (AidApiError, OSError, json.JSONDecodeError) as error:
        print(f"Ошибка: {error}", file=sys.stderr)
        raise SystemExit(1)
