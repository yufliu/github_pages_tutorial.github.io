"""Beds24 API v2 client."""
import os
import time
import requests
from datetime import date, timedelta

BASE_URL = "https://api.beds24.com/v2"


class Beds24Client:
    def __init__(self, api_key: str | None = None):
        self.api_key = api_key or os.environ["BEDS24_API_KEY"]
        self.session = requests.Session()
        self.session.headers.update({
            "token": self.api_key,
            "Content-Type": "application/json",
        })

    def _get(self, endpoint: str, params: dict | None = None) -> dict | list:
        url = f"{BASE_URL}/{endpoint.lstrip('/')}"
        for attempt in range(4):
            resp = self.session.get(url, params=params, timeout=30)
            if resp.status_code == 429:
                time.sleep(2 ** attempt)
                continue
            resp.raise_for_status()
            return resp.json()
        resp.raise_for_status()

    def get_properties(self) -> list[dict]:
        """Return all properties with metadata."""
        data = self._get("properties", {"includeInfo": "true", "includeUnits": "false"})
        # Beds24 v2 returns {"data": [...]} or a list directly
        return data.get("data", data) if isinstance(data, dict) else data

    def get_bookings(self, check_in_from: date, check_in_to: date) -> list[dict]:
        """Return all bookings with check-in in [check_in_from, check_in_to]."""
        params = {
            "checkInFrom": check_in_from.isoformat(),
            "checkInTo":   check_in_to.isoformat(),
            "includeInvoice": "true",
            "status": "confirmed,checked_in,checked_out",
        }
        data = self._get("bookings", params)
        return data.get("data", data) if isinstance(data, dict) else data

    def get_calendar(self, prop_id: str, start: date, end: date) -> list[dict]:
        """Return daily calendar entries for a property."""
        params = {
            "propId": prop_id,
            "startDate": start.isoformat(),
            "endDate":   end.isoformat(),
        }
        data = self._get("calendar", params)
        return data.get("data", data) if isinstance(data, dict) else data
