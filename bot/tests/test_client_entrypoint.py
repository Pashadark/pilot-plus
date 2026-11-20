from bot.client_main import client_notification_workers, client_routers


def test_single_bot_process_registers_client_and_staff_routers():
    assert [router.name for router in client_routers()] == [
        "start",
        "customer",
        "rentals",
        "staff_operations",
        "notification_actions",
        "staff",
    ]


def test_staff_router_is_registered_only_once():
    assert [router.name for router in client_routers()].count("staff") == 1


def test_client_bot_does_not_claim_staff_notification_jobs():
    assert client_notification_workers() == (("supa-client-bot", "CLIENT"),)
