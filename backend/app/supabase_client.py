from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from typing import Any

try:
    from supabase import create_client
except Exception:  # pragma: no cover - optional for local development.
    create_client = None


_memory_history: list[dict[str, Any]] = []
_client = None


def get_supabase():
    global _client
    if _client is not None:
        return _client
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key or create_client is None:
        return None
    _client = create_client(url, key)
    return _client


def save_history(report: dict[str, Any], mode: str, candidate_name: str | None) -> dict[str, Any]:
    table = os.getenv("SUPABASE_HISTORY_TABLE", "skillforge_reports")
    readiness = report.get("readiness_score")
    client = get_supabase()
    payload = {
        "report": report,
        "mode": mode,
        "candidate_name": candidate_name,
        "readiness_score": readiness,
    }

    if client is not None:
        result = client.table(table).insert(payload).execute()
        row = result.data[0] if result.data else payload
        return normalize_history_row(row)

    item = {
        "id": str(uuid.uuid4()),
        "created_at": datetime.now(timezone.utc).isoformat(),
        **payload,
    }
    _memory_history.insert(0, item)
    return normalize_history_row(item)


def list_history(limit: int = 25) -> list[dict[str, Any]]:
    table = os.getenv("SUPABASE_HISTORY_TABLE", "skillforge_reports")
    client = get_supabase()
    if client is not None:
        result = (
            client.table(table)
            .select("id,created_at,mode,candidate_name,readiness_score,report")
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return [normalize_history_row(row) for row in (result.data or [])]

    return [normalize_history_row(row) for row in _memory_history[:limit]]


def normalize_history_row(row: dict[str, Any]) -> dict[str, Any]:
    report = row.get("report") or {}
    return {
        "id": str(row.get("id") or report.get("id") or uuid.uuid4()),
        "created_at": str(row.get("created_at") or report.get("created_at") or datetime.now(timezone.utc).isoformat()),
        "mode": row.get("mode") or report.get("mode") or "candidate",
        "candidate_name": row.get("candidate_name") or report.get("candidate_name"),
        "readiness_score": row.get("readiness_score") or report.get("readiness_score"),
        "report": report,
    }
