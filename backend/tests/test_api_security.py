import hashlib
import hmac
from unittest.mock import AsyncMock

from fastapi.testclient import TestClient

import app.main as main
from app.config import settings


client = TestClient(main.app)


def test_health_and_security_headers():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "decor-plants-api"}
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["cache-control"] == "no-store"


def test_auth_me_requires_bearer_token():
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_customer_orders_require_valid_authenticated_user(monkeypatch):
    monkeypatch.setattr(main, "get_user", AsyncMock(return_value=None))
    response = client.get("/api/orders", headers={"Authorization": "Bearer invalid"})
    assert response.status_code == 401


def test_customer_orders_scope_results_to_user(monkeypatch):
    monkeypatch.setattr(
        main,
        "get_user",
        AsyncMock(return_value={"id": "customer-123", "email": "customer@example.com"}),
    )
    rest_select = AsyncMock(return_value=([], None))
    monkeypatch.setattr(main, "rest_select", rest_select)

    response = client.get(
        "/api/orders",
        headers={"Authorization": "Bearer valid"},
    )

    assert response.status_code == 200
    call = rest_select.await_args
    assert "customer-123" in call.kwargs["query"]
    assert "customer-123" not in call.kwargs.get("select", "")


def test_admin_routes_reject_normal_users(monkeypatch):
    monkeypatch.setattr(
        main,
        "get_user",
        AsyncMock(return_value={"id": "customer-123", "email": "customer@example.com"}),
    )
    response = client.get(
        "/api/admin/orders",
        headers={"Authorization": "Bearer valid"},
    )
    assert response.status_code == 403


def test_admin_routes_allow_configured_admin(monkeypatch):
    monkeypatch.setattr(
        main,
        "get_user",
        AsyncMock(
            return_value={
                "id": "admin-123",
                "email": "surajsatav1994@gmail.com",
            }
        ),
    )
    monkeypatch.setattr(main, "rest_select", AsyncMock(return_value=([], None)))
    response = client.get(
        "/api/admin/orders",
        headers={"Authorization": "Bearer valid"},
    )
    assert response.status_code == 200


def test_razorpay_webhook_rejects_missing_signature():
    response = client.post("/api/payments/webhook", content=b'{"event":"payment.captured"}')
    assert response.status_code == 400


def test_razorpay_webhook_rejects_tampered_signature(monkeypatch):
    monkeypatch.setattr(settings, "razorpay_key_secret", "test-webhook-secret")
    response = client.post(
        "/api/payments/webhook",
        content=b'{"event":"payment.captured"}',
        headers={"x-razorpay-signature": "0" * 64},
    )
    assert response.status_code == 400


def test_razorpay_webhook_accepts_valid_signature(monkeypatch):
    monkeypatch.setattr(settings, "razorpay_key_secret", "test-webhook-secret")
    body = b'{"event":"payment.captured"}'
    signature = hmac.new(
        b"test-webhook-secret",
        body,
        hashlib.sha256,
    ).hexdigest()

    response = client.post(
        "/api/payments/webhook",
        content=body,
        headers={"x-razorpay-signature": signature},
    )

    assert response.status_code == 200
    assert response.json() == {"success": True}
