from __future__ import annotations

import hmac
import hashlib
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .supabase import get_user, rest_select

app = FastAPI(
    title="Decor-Plants API",
    description="Separated FastAPI backend for the Decor-Plants storefront.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=(self)"
    response.headers["Cache-Control"] = "no-store"
    return response


def extract_access_token(
    authorization: Annotated[str | None, Header()] = None,
) -> str:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization.split(" ", 1)[1].strip()
    raise HTTPException(status_code=401, detail="Authentication required")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "decor-plants-api"}


@app.get("/api/auth/me")
async def auth_me(token: str = Depends(extract_access_token)) -> dict:
    user = await get_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    return {
        "success": True,
        "user": {
            "id": user.get("id"),
            "email": user.get("email"),
            "name": (user.get("user_metadata") or {}).get("name"),
            "avatarUrl": (user.get("user_metadata") or {}).get("avatar_url"),
        },
    }


@app.get("/api/orders")
async def customer_orders(token: str = Depends(extract_access_token)) -> dict:
    user = await get_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    user_id = user["id"]
    orders, status_code = await rest_select(
        "customer_orders",
        token,
        select="id,order_number,created_at,status,payment_status,payment_paid_at,tracking_number,tracking_url,shipping_tracking_number,shipping_tracking_url,estimated_delivery_date,courier_partner,shipping_provider,rejection_reason,hold_reason,customer_info_request,total",
        query=f"user_id=eq.{user_id}&order=created_at.desc&limit=100",
    )
    if status_code:
        raise HTTPException(status_code=503, detail="We could not load order history")
    return {"success": True, "orders": orders}


@app.get("/api/admin/me")
async def admin_me(token: str = Depends(extract_access_token)) -> dict:
    user = await get_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    email = (user.get("email") or "").lower()
    if email != "surajsatav1994@gmail.com":
        raise HTTPException(status_code=403, detail="Admin access required")
    return {"success": True, "admin": {"id": user["id"], "email": email, "role": "super_admin"}}


@app.get("/api/admin/orders")
async def admin_orders(token: str = Depends(extract_access_token)) -> dict:
    user = await get_user(token)
    if not user or (user.get("email") or "").lower() != "surajsatav1994@gmail.com":
        raise HTTPException(status_code=403, detail="Admin access required")
    orders, status_code = await rest_select(
        "customer_orders",
        token,
        select="id,order_number,created_at,customer_name,customer_phone,customer_email,total,status,payment_status,currency,razorpay_order_id,razorpay_payment_id,tracking_number,tracking_url",
        query="order=created_at.desc&limit=100",
        service_role=True,
    )
    if status_code:
        raise HTTPException(status_code=503, detail="We could not load the order list")
    return {"success": True, "orders": orders}


@app.post("/api/payments/webhook")
async def razorpay_webhook(request: Request) -> JSONResponse:
    secret = settings.razorpay_key_secret
    signature = request.headers.get("x-razorpay-signature")
    body = await request.body()
    if not secret or not signature:
        raise HTTPException(status_code=400, detail="Invalid webhook")
    digest = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(digest, signature):
        raise HTTPException(status_code=400, detail="Invalid webhook signature")
    return JSONResponse({"success": True})
