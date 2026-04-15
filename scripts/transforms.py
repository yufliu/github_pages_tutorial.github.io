"""Metric computation: raw Beds24 bookings → monthly records and summary."""
from __future__ import annotations

import calendar
from collections import defaultdict
from datetime import date
from typing import Any


# ── Property normalisation ──────────────────────────────────────────────────

def normalize_property(raw: dict, tag_map: dict[str, str]) -> dict:
    """Convert a Beds24 property dict to our schema.

    tag_map: beds24_prop_id → {'bucket': 'owned'|'managed',
                                'management_fee_pct': float|None,
                                'owner_name': str|None}
    """
    pid_str = str(raw.get("propId") or raw.get("id", ""))
    override = tag_map.get(pid_str, {})
    return {
        "property_id":       _slugify(raw.get("name", pid_str)),
        "beds24_prop_id":    pid_str,
        "property_name":     raw.get("name", ""),
        "bucket":            override.get("bucket", "owned"),
        "city":              raw.get("city") or raw.get("address", {}).get("city", ""),
        "state":             raw.get("state") or raw.get("address", {}).get("state", ""),
        "bedrooms":          int(raw.get("bedrooms", 0) or 0),
        "bathrooms":         float(raw.get("bathrooms", 0) or 0),
        "max_guests":        int(raw.get("maxGuests", 0) or 0),
        "active":            raw.get("status", "active") == "active",
        "management_fee_pct": override.get("management_fee_pct"),
        "owner_name":        override.get("owner_name"),
    }


def _slugify(name: str) -> str:
    import re
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


# ── Monthly record computation ───────────────────────────────────────────────

def build_monthly_records(
    bookings: list[dict],
    calendar_data: dict[str, list[dict]],  # beds24_prop_id → calendar entries
    prop_id_map: dict[str, str],            # beds24_prop_id → property_id (slug)
    year: int,
    month: int,
) -> list[dict]:
    """Produce one record per property for the given year/month."""

    days_in_month = calendar.monthrange(year, month)[1]
    month_start   = date(year, month, 1)
    month_end     = date(year, month, days_in_month)

    # Group bookings by beds24 propId
    by_prop: dict[str, list[dict]] = defaultdict(list)
    for b in bookings:
        pid = str(b.get("propId") or b.get("propertyId", ""))
        ci = _parse_date(b.get("checkIn") or b.get("arrival"))
        if ci and ci.year == year and ci.month == month:
            by_prop[pid].append(b)

    records = []
    for beds24_pid, slug in prop_id_map.items():
        prop_bookings = by_prop.get(beds24_pid, [])
        cal_entries   = calendar_data.get(beds24_pid, [])

        nights_blocked = sum(
            1 for e in cal_entries
            if _parse_date(e.get("date")) and
               month_start <= _parse_date(e.get("date")) <= month_end and
               e.get("status") in ("blocked", "owner", "maintenance")
        )
        nights_booked = sum(
            1 for e in cal_entries
            if _parse_date(e.get("date")) and
               month_start <= _parse_date(e.get("date")) <= month_end and
               e.get("status") == "booked"
        )
        # Fall back to booking nights if calendar unavailable
        if not cal_entries:
            nights_booked = sum(_booking_nights_in_month(b, year, month) for b in prop_bookings)

        nights_available = days_in_month - nights_blocked

        confirmed = [b for b in prop_bookings if b.get("status") not in ("cancelled",)]
        cancelled = [b for b in prop_bookings if b.get("status") == "cancelled"]

        gross_revenue = sum(_booking_revenue(b) for b in confirmed)
        airbnb_fee    = sum(_airbnb_fee(b)      for b in confirmed)
        cleaning_fees = sum(_cleaning_fee(b)    for b in confirmed)
        net_payout    = gross_revenue - airbnb_fee

        review_scores = [float(b["reviewScore"]) for b in confirmed
                         if b.get("reviewScore") not in (None, "", "0", 0)]
        lead_days_list = [_lead_days(b) for b in confirmed if _lead_days(b) is not None]
        los_list       = [_length_of_stay(b) for b in confirmed if _length_of_stay(b)]

        records.append({
            "property_id":              slug,
            "year":                     year,
            "month":                    month,
            "nights_available":         nights_available,
            "nights_booked":            nights_booked,
            "nights_blocked":           nights_blocked,
            "total_gross_revenue":      round(gross_revenue, 2),
            "airbnb_service_fee":       round(airbnb_fee, 2),
            "cleaning_fees_collected":  round(cleaning_fees, 2),
            "net_payout":               round(net_payout, 2),
            "total_bookings":           len(confirmed),
            "cancellations":            len(cancelled),
            "avg_booking_lead_days":    round(sum(lead_days_list) / len(lead_days_list), 1) if lead_days_list else None,
            "avg_length_of_stay":       round(sum(los_list) / len(los_list), 1) if los_list else None,
            "review_count":             len(review_scores),
            "avg_star_rating":          round(sum(review_scores) / len(review_scores), 2) if review_scores else None,
            "data_source":              "beds24",
        })
    return records


# ── Summary computation ──────────────────────────────────────────────────────

def build_summary(properties: list[dict], records: list[dict], generated_at: str) -> dict:
    from datetime import datetime
    cur_year = datetime.now().year

    ytd_records = [r for r in records if r["year"] == cur_year]
    prop_map = {p["property_id"]: p for p in properties}

    def bucket_agg(bucket: str, recs: list[dict]) -> dict:
        props = [p for p in properties if p["bucket"] == bucket and p.get("active")]
        pids  = {p["property_id"] for p in props}
        br    = [r for r in recs if r["property_id"] in pids]
        if not br:
            return {"ytd_revenue": 0, "avg_occupancy": 0, "avg_adr": 0, "avg_revpar": 0, "property_count": len(props)}
        total_rev   = sum(r["total_gross_revenue"] for r in br)
        total_booked = sum(r["nights_booked"] for r in br)
        total_avail  = sum(r["nights_available"] for r in br)
        occ = total_booked / total_avail if total_avail else 0
        adr = total_rev / total_booked if total_booked else 0
        mgmt_fees = sum(
            r["net_payout"] * prop_map[r["property_id"]]["management_fee_pct"]
            for r in br
            if prop_map.get(r["property_id"], {}).get("management_fee_pct") is not None
        ) if bucket == "managed" else None
        out = {
            "ytd_revenue": round(total_rev, 2),
            "avg_occupancy": round(occ, 4),
            "avg_adr": round(adr, 2),
            "avg_revpar": round(total_rev / total_avail if total_avail else 0, 2),
            "property_count": len(props),
        }
        if mgmt_fees is not None:
            out["management_fees_earned"] = round(mgmt_fees, 2)
        return out

    by_property = []
    for p in properties:
        pr = [r for r in ytd_records if r["property_id"] == p["property_id"]]
        total_rev   = sum(r["total_gross_revenue"] for r in pr)
        total_booked = sum(r["nights_booked"] for r in pr)
        total_avail  = sum(r["nights_available"] for r in pr)
        by_property.append({
            "property_id":   p["property_id"],
            "bucket":        p["bucket"],
            "ytd_revenue":   round(total_rev, 2),
            "avg_occupancy": round(total_booked / total_avail if total_avail else 0, 4),
            "adr":           round(total_rev / total_booked if total_booked else 0, 2),
            "revpar":        round(total_rev / total_avail if total_avail else 0, 2),
        })

    monthly_totals = []
    month_keys = sorted({(r["year"], r["month"]) for r in records})
    owned_ids   = {p["property_id"] for p in properties if p["bucket"] == "owned"}
    managed_ids = {p["property_id"] for p in properties if p["bucket"] == "managed"}
    for y, m in month_keys:
        mr = [r for r in records if r["year"] == y and r["month"] == m]
        monthly_totals.append({
            "year": y, "month": m,
            "owned_revenue":   round(sum(r["total_gross_revenue"] for r in mr if r["property_id"] in owned_ids), 2),
            "managed_revenue": round(sum(r["total_gross_revenue"] for r in mr if r["property_id"] in managed_ids), 2),
        })

    return {
        "generated_at": generated_at,
        "portfolio": {
            "owned":   bucket_agg("owned",   ytd_records),
            "managed": bucket_agg("managed", ytd_records),
        },
        "by_property":    by_property,
        "monthly_totals": monthly_totals,
    }


# ── Booking field helpers ────────────────────────────────────────────────────

def _parse_date(s: str | None) -> date | None:
    if not s:
        return None
    try:
        from dateutil.parser import parse
        return parse(s).date()
    except Exception:
        return None


def _booking_nights_in_month(b: dict, year: int, month: int) -> int:
    ci = _parse_date(b.get("checkIn") or b.get("arrival"))
    co = _parse_date(b.get("checkOut") or b.get("departure"))
    if not ci or not co:
        return 0
    days_in_month = calendar.monthrange(year, month)[1]
    mo_start = date(year, month, 1)
    mo_end   = date(year, month, days_in_month)
    start = max(ci, mo_start)
    end   = min(co, mo_end)
    return max(0, (end - start).days)


def _booking_revenue(b: dict) -> float:
    # Beds24 v2: invoice items or top-level totalPrice
    invoice = b.get("invoice") or {}
    if invoice:
        return float(invoice.get("totalPrice") or invoice.get("price") or 0)
    return float(b.get("totalPrice") or b.get("price") or b.get("revenue") or 0)


def _airbnb_fee(b: dict) -> float:
    invoice = b.get("invoice") or {}
    return float(invoice.get("channelFee") or invoice.get("airbnbFee") or b.get("channelFee") or 0)


def _cleaning_fee(b: dict) -> float:
    invoice = b.get("invoice") or {}
    return float(invoice.get("cleaningFee") or b.get("cleaningFee") or 0)


def _lead_days(b: dict) -> int | None:
    booked_on = _parse_date(b.get("bookedOn") or b.get("bookingDate"))
    ci = _parse_date(b.get("checkIn") or b.get("arrival"))
    if booked_on and ci:
        return max(0, (ci - booked_on).days)
    return None


def _length_of_stay(b: dict) -> int | None:
    ci = _parse_date(b.get("checkIn") or b.get("arrival"))
    co = _parse_date(b.get("checkOut") or b.get("departure"))
    if ci and co:
        return max(0, (co - ci).days)
    return None
