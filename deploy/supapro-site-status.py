#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import tempfile
import time
import urllib.error
import urllib.request
import uuid


DEFAULT_STATE = {"state": "UP", "failures": 0}
FAILURE_THRESHOLD = 2
EVENTS = {
    "updating": {
        "state": "UPDATING",
        "image": "site-updating.png",
        "caption": (
            "🛠 <b>СУПА ПРО обновляется</b>\n\n"
            "🌐 <b>Сайт</b>\n"
            "└ Временно переведён в режим обслуживания.\n\n"
            "🟢 <b>Остальные сервисы</b>\n"
            "├ Боты и уведомления продолжают работать\n"
            "├ Штрафы продолжают проверяться\n"
            "└ Телематика продолжает работать\n\n"
            "⏱ <b>Ожидание</b>\n"
            "└ Обычно обновление занимает несколько минут."
        ),
    },
    "down": {
        "state": "DOWN",
        "image": "site-down.png",
        "caption": (
            "🚨 <b>Сайт СУПА ПРО недоступен</b>\n\n"
            "🔍 <b>Проверка</b>\n"
            "└ Сайт не ответил на две проверки подряд.\n\n"
            "📍 <b>Статус</b>\n"
            "└ Сбой зафиксирован автоматически.\n\n"
            "🔄 <b>Контроль</b>\n"
            "└ Повторная проверка выполняется каждые 30 секунд."
        ),
    },
    "recovered": {
        "state": "UP",
        "image": "site-restored.png",
        "caption": (
            "✅ <b>Сайт СУПА ПРО снова работает</b>\n\n"
            "🌐 <b>Статус</b>\n"
            "└ Доступ к сайту восстановлен.\n\n"
            "🔍 <b>Проверка</b>\n"
            "└ Страница входа отвечает штатно.\n\n"
            "⚡ <b>Действие</b>\n"
            "└ Сайтом снова можно пользоваться."
        ),
    },
}


def event_reply_markup(event: str) -> dict[str, object]:
    status_button = {
        "text": "📊 Статус системы",
        "callback_data": "site_status:status",
    }
    if event == "updating":
        return {
            "inline_keyboard": [
                [
                    {
                        "text": "🔄 Проверить готовность",
                        "callback_data": "site_status:check",
                    }
                ],
                [status_button],
            ]
        }
    if event == "down":
        return {
            "inline_keyboard": [
                [
                    {
                        "text": "🔄 Проверить снова",
                        "callback_data": "site_status:check",
                    }
                ],
                [
                    {
                        "text": "♻️ Перезапустить сайт",
                        "callback_data": "site_status:restart",
                    }
                ],
                [status_button],
            ]
        }
    if event == "recovered":
        return {
            "inline_keyboard": [
                [
                    {"text": "🌐 Открыть сайт", "url": "https://supapro.ru/"},
                    status_button,
                ]
            ]
        }
    raise ValueError(f"Unknown site status event: {event}")


def read_dotenv(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
            value = value[1:-1]
        values[key.strip()] = value
    return values


def read_state(path: Path) -> dict[str, object]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return dict(DEFAULT_STATE)
    state = value.get("state")
    failures = value.get("failures")
    if state not in {"UP", "UPDATING", "DOWN"} or not isinstance(failures, int):
        return dict(DEFAULT_STATE)
    return {"state": state, "failures": max(0, failures)}


def write_state(path: Path, state: dict[str, object]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {**state, "updatedAt": int(time.time())}
    with tempfile.NamedTemporaryFile(
        mode="w",
        encoding="utf-8",
        dir=path.parent,
        prefix=f".{path.name}.",
        delete=False,
    ) as handle:
        json.dump(payload, handle, ensure_ascii=False)
        handle.write("\n")
        temp_path = Path(handle.name)
    os.chmod(temp_path, 0o600)
    temp_path.replace(path)


def evaluate_status(
    previous: dict[str, object],
    *,
    maintenance: bool,
    healthy: bool,
) -> tuple[dict[str, object], str | None]:
    previous_state = str(previous.get("state") or "UP")
    failures = int(previous.get("failures") or 0)
    if maintenance:
        return {"state": "UPDATING", "failures": 0}, (
            None if previous_state == "UPDATING" else "updating"
        )
    if healthy:
        return {"state": "UP", "failures": 0}, (
            "recovered" if previous_state in {"DOWN", "UPDATING"} else None
        )
    failures += 1
    if failures >= FAILURE_THRESHOLD:
        return {"state": "DOWN", "failures": failures}, (
            None if previous_state == "DOWN" else "down"
        )
    return {"state": previous_state, "failures": failures}, None


def probe_site(url: str, timeout: float) -> bool:
    request = urllib.request.Request(url, headers={"User-Agent": "SupaPro-Site-Watch/1.0"})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read(262_144)
            return response.status == 200 and b"data-dpl-id=" in body
    except (urllib.error.URLError, TimeoutError, OSError):
        return False


def multipart_body(fields: dict[str, str], image_path: Path) -> tuple[bytes, str]:
    boundary = f"----SupaPro{uuid.uuid4().hex}"
    chunks: list[bytes] = []
    for name, value in fields.items():
        chunks.extend(
            [
                f"--{boundary}\r\n".encode(),
                f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode(),
                value.encode("utf-8"),
                b"\r\n",
            ]
        )
    chunks.extend(
        [
            f"--{boundary}\r\n".encode(),
            (
                'Content-Disposition: form-data; name="photo"; '
                f'filename="{image_path.name}"\r\n'
            ).encode(),
            b"Content-Type: image/png\r\n\r\n",
            image_path.read_bytes(),
            b"\r\n",
            f"--{boundary}--\r\n".encode(),
        ]
    )
    return b"".join(chunks), boundary


def send_event(event: str, *, token: str, chat_id: str, image_dir: Path) -> None:
    config = EVENTS[event]
    image_path = image_dir / str(config["image"])
    if not image_path.is_file():
        raise RuntimeError(f"Missing site status image: {image_path}")
    body, boundary = multipart_body(
        {
            "chat_id": chat_id,
            "caption": str(config["caption"]),
            "parse_mode": "HTML",
            "reply_markup": json.dumps(event_reply_markup(event), ensure_ascii=False),
        },
        image_path,
    )
    request = urllib.request.Request(
        f"https://api.telegram.org/bot{token}/sendPhoto",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=20) as response:
        result = json.loads(response.read().decode("utf-8"))
    if not result.get("ok"):
        raise RuntimeError("Telegram rejected the site status notification")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["check", "notify"])
    parser.add_argument("event", nargs="?", choices=sorted(EVENTS))
    args = parser.parse_args()

    state_path = Path(os.getenv("SUPAPRO_SITE_WATCH_STATE", "/opt/pilot-plus/shared/site-status.json"))
    image_dir = Path(
        os.getenv("SUPAPRO_SITE_STATUS_IMAGES", "/opt/pilot-plus/shared/site-status-images")
    )
    maintenance_flag = Path(
        os.getenv("SUPAPRO_MAINTENANCE_FLAG", "/run/supapro-maintenance.flag")
    )
    dotenv = read_dotenv(Path(os.getenv("SUPAPRO_BOT_ENV_FILE", "/etc/pilot-plus-bot.env")))
    token = os.getenv("TELEGRAM_BOT_TOKEN") or dotenv.get("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("PILOT_STAFF_CHAT_ID") or dotenv.get("PILOT_STAFF_CHAT_ID")
    if not token or not chat_id:
        raise RuntimeError("Telegram bot token or staff chat ID is not configured")

    previous = read_state(state_path)
    if args.command == "notify":
        if not args.event:
            parser.error("notify requires an event")
        send_event(args.event, token=token, chat_id=chat_id, image_dir=image_dir)
        next_state = {
            "state": EVENTS[args.event]["state"],
            "failures": FAILURE_THRESHOLD if args.event == "down" else 0,
        }
        write_state(state_path, next_state)
        return 0

    healthy = False if maintenance_flag.exists() else probe_site(
        os.getenv("SUPAPRO_SITE_WATCH_URL", "https://supapro.ru/login"),
        float(os.getenv("SUPAPRO_SITE_WATCH_TIMEOUT", "6")),
    )
    next_state, event = evaluate_status(
        previous,
        maintenance=maintenance_flag.exists(),
        healthy=healthy,
    )
    if event:
        send_event(event, token=token, chat_id=chat_id, image_dir=image_dir)
    write_state(state_path, next_state)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
