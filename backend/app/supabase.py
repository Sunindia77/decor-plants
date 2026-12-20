from __future__ import annotations

from typing import Any

import httpx

from .config import settings


def _headers(token: str | None = None, service_role: bool = False) -> dict[str, str]:
    key = settings.supabase_service_role_key if service_role else settings.supabase_anon_key
    headers = {
        "apikey": key,
        "Content-Type": "application/json",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    elif key:
        headers["Authorization"] = f"Bearer {key}"
    return headers


async def get_user(access_token: str) -> dict[str, Any] | None:
    if not settings.supabase_url or not access_token:
        return None
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(
            f"{settings.supabase_url.rstrip('/')}/auth/v1/user",
            headers=_headers(access_token),
        )
    if response.status_code != 200:
        return None
    return response.json()


async def rest_select(
    table: str,
    token: str,
    *,
    select: str = "*",
    query: str = "",
    service_role: bool = False,
) -> tuple[list[dict[str, Any]], int | None]:
    if not settings.supabase_url:
        return [], None
    key = settings.supabase_service_role_key if service_role else settings.supabase_anon_key
    headers = _headers(token, service_role)
    url = f"{settings.supabase_url.rstrip('/')}/rest/v1/{table}?select={select}"
    if query:
        url = f"{url}&{query}"
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(url, headers=headers)
    if response.status_code >= 400:
        return [], response.status_code
    return response.json(), None
