#!/usr/bin/env python3
"""
Monthly Beds24 → GitHub Pages data sync.

Usage:
    BEDS24_API_KEY=xxx python scripts/sync_beds24.py

Optional env vars:
    BEDS24_PROPERTY_CONFIG   Path to a JSON file mapping beds24_prop_id to
                             {bucket, management_fee_pct, owner_name}.
                             Default: scripts/property_config.json

    SYNC_MONTHS_BACK         How many full months to pull (default: 13, gives
                             rolling 12M + current partial month)
"""
from __future__ import annotations

import json
import os
import sys
from datetime import date, datetime, timezone
from pathlib import Path

# Allow running from repo root or scripts/ dir
sys.path.insert(0, str(Path(__file__).parent))

from connectors.beds24 import Beds24Client
from transforms import (
    normalize_property,
    build_monthly_records,
    build_summary,
)

REPO_ROOT   = Path(__file__).parent.parent
DATA_DIR    = REPO_ROOT / "data"
CONFIG_PATH = Path(os.environ.get("BEDS24_PROPERTY_CONFIG",
                                  Path(__file__).parent / "property_config.json"))


def load_property_config() -> dict[str, dict]:
    """Load optional mapping of beds24_prop_id → {bucket, management_fee_pct, owner_name}."""
    if CONFIG_PATH.exists():
        with open(CONFIG_PATH) as f:
            return {str(k): v for k, v in json.load(f).items()}
    print(f"[warn] No property_config.json found at {CONFIG_PATH}. "
          "All properties will default to bucket='owned'.")
    return {}


def months_to_sync(n: int) -> list[tuple[int, int]]:
    """Return list of (year, month) for the last n full months."""
    today = date.today()
    result = []
    y, m = today.year, today.month - 1
    if m == 0:
        m, y = 12, y - 1
    for _ in range(n):
        result.append((y, m))
        m -= 1
        if m == 0:
            m, y = 12, y - 1
    return sorted(result)


def merge_with_existing(new_records: list[dict], existing_path: Path) -> list[dict]:
    """Keep existing records not covered by new sync window; add new records."""
    if not existing_path.exists():
        return new_records
    with open(existing_path) as f:
        existing = json.load(f).get("records", [])
    new_keys = {(r["property_id"], r["year"], r["month"]) for r in new_records}
    kept = [r for r in existing if (r["property_id"], r["year"], r["month"]) not in new_keys]
    return sorted(kept + new_records, key=lambda r: (r["year"], r["month"], r["property_id"]))


def main() -> None:
    print("[sync] Starting Beds24 data sync…")

    client    = Beds24Client()
    tag_map   = load_property_config()
    n_months  = int(os.environ.get("SYNC_MONTHS_BACK", 13))
    ym_range  = months_to_sync(n_months)

    # ── Fetch properties ────────────────────────────────────────────────────
    print("[sync] Fetching properties…")
    raw_props = client.get_properties()
    properties = [normalize_property(p, tag_map) for p in raw_props]
    prop_id_map = {p["beds24_prop_id"]: p["property_id"] for p in properties}
    print(f"[sync] Found {len(properties)} properties.")

    # ── Fetch bookings and calendar for each month ──────────────────────────
    import calendar as cal_mod
    from datetime import timedelta

    all_new_records: list[dict] = []

    for year, month in ym_range:
        print(f"[sync] Processing {year}-{month:02d}…")
        days = cal_mod.monthrange(year, month)[1]
        mo_start = date(year, month, 1)
        mo_end   = date(year, month, days)

        bookings = client.get_bookings(mo_start, mo_end)

        # Calendar: one call per property (Beds24 requires propId)
        calendar_data: dict[str, list[dict]] = {}
        for beds24_pid in prop_id_map:
            try:
                calendar_data[beds24_pid] = client.get_calendar(beds24_pid, mo_start, mo_end)
            except Exception as exc:
                print(f"[warn] Calendar fetch failed for propId={beds24_pid}: {exc}")
                calendar_data[beds24_pid] = []

        records = build_monthly_records(
            bookings, calendar_data, prop_id_map, year, month
        )
        all_new_records.extend(records)

    # ── Merge, compute summary, write ───────────────────────────────────────
    DATA_DIR.mkdir(exist_ok=True)
    generated_at = datetime.now(timezone.utc).isoformat(timespec="seconds")

    # properties.json
    props_out = {"generated_at": generated_at, "properties": properties}
    (DATA_DIR / "properties.json").write_text(json.dumps(props_out, indent=2))
    print(f"[sync] Wrote data/properties.json ({len(properties)} properties)")

    # metrics.json (merge with existing to preserve historical data)
    merged_records = merge_with_existing(all_new_records, DATA_DIR / "metrics.json")
    metrics_out = {"generated_at": generated_at, "records": merged_records}
    (DATA_DIR / "metrics.json").write_text(json.dumps(metrics_out, indent=2))
    print(f"[sync] Wrote data/metrics.json ({len(merged_records)} records)")

    # summary.json
    summary = build_summary(properties, merged_records, generated_at)
    (DATA_DIR / "summary.json").write_text(json.dumps(summary, indent=2))
    print(f"[sync] Wrote data/summary.json")

    print("[sync] Done.")


if __name__ == "__main__":
    main()
