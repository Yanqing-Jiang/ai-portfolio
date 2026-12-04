"""First-touch attribution fields captured on intake briefs and bookings.

The frontend sends these optional JSON fields in the intake-brief and booking
POST bodies. They are untrusted visitor-controlled strings, so this module
never rejects a request because of them: anything that is not a string is
dropped, control characters are removed, and values are truncated to a fixed
cap. Columns come from migration 014.
"""
from __future__ import annotations

import re
from typing import Any, Optional

from pydantic import BaseModel, field_validator

# Column name -> max stored length.
ATTRIBUTION_CAPS: dict[str, int] = {
    "referrer": 1024,
    "utm_source": 256,
    "utm_medium": 256,
    "utm_campaign": 256,
    "utm_term": 256,
    "utm_content": 256,
    "landing_path": 512,
}
ATTRIBUTION_COLUMNS: tuple[str, ...] = tuple(ATTRIBUTION_CAPS)

_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")


def clean_attribution_value(value: Any, cap: int) -> Optional[str]:
    """Normalize one visitor-supplied value; None when unusable."""
    if not isinstance(value, str):
        return None
    cleaned = _CONTROL_CHARS.sub("", value).strip()
    if not cleaned:
        return None
    return cleaned[:cap]


class AttributionFields(BaseModel):
    """Mixin for request models: optional, sanitized, never a 422."""

    referrer: Optional[str] = None
    utm_source: Optional[str] = None
    utm_medium: Optional[str] = None
    utm_campaign: Optional[str] = None
    utm_term: Optional[str] = None
    utm_content: Optional[str] = None
    landing_path: Optional[str] = None

    @field_validator(*ATTRIBUTION_COLUMNS, mode="before")
    @classmethod
    def _sanitize(cls, value: Any, info) -> Optional[str]:
        return clean_attribution_value(value, ATTRIBUTION_CAPS[info.field_name])

    def attribution_values(self) -> list[Optional[str]]:
        """Values in ATTRIBUTION_COLUMNS order, for positional SQL params."""
        return [getattr(self, name) for name in ATTRIBUTION_COLUMNS]
