import importlib.util
from pathlib import Path
import unittest


MODULE_PATH = Path(__file__).with_name("supapro-site-status.py")
SPEC = importlib.util.spec_from_file_location("supapro_site_status", MODULE_PATH)
assert SPEC and SPEC.loader
STATUS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(STATUS)


class EvaluateStatusTest(unittest.TestCase):
    def test_event_keyboards_match_site_state(self):
        self.assertEqual(
            STATUS.event_reply_markup("updating"),
            {
                "inline_keyboard": [
                    [
                        {
                            "text": "🔄 Проверить готовность",
                            "callback_data": "site_status:check",
                        }
                    ],
                    [
                        {
                            "text": "📊 Статус системы",
                            "callback_data": "site_status:status",
                        }
                    ],
                ]
            },
        )
        self.assertEqual(
            STATUS.event_reply_markup("down"),
            {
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
                    [
                        {
                            "text": "📊 Статус системы",
                            "callback_data": "site_status:status",
                        }
                    ],
                ]
            },
        )
        self.assertEqual(
            STATUS.event_reply_markup("recovered"),
            {
                "inline_keyboard": [
                    [
                        {"text": "🌐 Открыть сайт", "url": "https://supapro.ru/"},
                        {
                            "text": "📊 Статус системы",
                            "callback_data": "site_status:status",
                        },
                    ]
                ]
            },
        )

    def test_event_captions_use_the_approved_sectioned_style(self):
        self.assertIn("🌐 <b>Сайт</b>", STATUS.EVENTS["updating"]["caption"])
        self.assertIn("🔍 <b>Проверка</b>", STATUS.EVENTS["down"]["caption"])
        self.assertIn("⚡ <b>Действие</b>", STATUS.EVENTS["recovered"]["caption"])

    def test_single_failure_does_not_alert(self):
        state, event = STATUS.evaluate_status(
            {"state": "UP", "failures": 0}, maintenance=False, healthy=False
        )
        self.assertEqual(state, {"state": "UP", "failures": 1})
        self.assertIsNone(event)

    def test_second_failure_alerts_once(self):
        state, event = STATUS.evaluate_status(
            {"state": "UP", "failures": 1}, maintenance=False, healthy=False
        )
        self.assertEqual(state, {"state": "DOWN", "failures": 2})
        self.assertEqual(event, "down")
        repeated, repeated_event = STATUS.evaluate_status(
            state, maintenance=False, healthy=False
        )
        self.assertEqual(repeated["state"], "DOWN")
        self.assertIsNone(repeated_event)

    def test_maintenance_and_recovery_are_transitions(self):
        updating, update_event = STATUS.evaluate_status(
            {"state": "UP", "failures": 0}, maintenance=True, healthy=False
        )
        self.assertEqual(updating, {"state": "UPDATING", "failures": 0})
        self.assertEqual(update_event, "updating")
        recovered, recovery_event = STATUS.evaluate_status(
            updating, maintenance=False, healthy=True
        )
        self.assertEqual(recovered, {"state": "UP", "failures": 0})
        self.assertEqual(recovery_event, "recovered")


if __name__ == "__main__":
    unittest.main()
