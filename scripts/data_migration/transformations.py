"""
Utility functions for enriching and cleaning tourism dataset records.

The module exposes two key functions, `enrichDataWithGooglePlaces` and
`cleanNarrativeText`, which are imported by the migration script.
"""

from __future__ import annotations

import logging
import os
import re
from typing import Any, Dict, Optional

import requests

_LOGGER = logging.getLogger(__name__)

# Base endpoint for the new Places API (v1).
_GOOGLE_PLACES_URL = "https://places.googleapis.com/v1/places/{place_id}"


class DataEnrichmentError(RuntimeError):
    """Raised when Google Places enrichment fails."""


def _resolve_country_name(region_code: Optional[str]) -> str:
    """Resolve an ISO-3166 alpha-2 country code to a display name if possible."""
    if not region_code:
        return ""

    try:
        import pycountry  # type: ignore
    except ImportError:
        # Fallback to the raw region code if pycountry is not available.
        return region_code

    country = pycountry.countries.get(alpha_2=region_code.upper())
    return country.name if country else region_code


def enrichDataWithGooglePlaces(placeId: str) -> Optional[Dict[str, str]]:
    """
    Fetch postal address details for a Google Places `place_id`.

    The function uses a field mask to request only the `postalAddress` payload,
    keeping the call cost-efficient. Any errors are logged and raised as a
    DataEnrichmentError so the caller can decide how to proceed.
    """
    if not placeId:
        raise ValueError("placeId is required for Google Places enrichment.")

    api_key = os.getenv("GOOGLE_PLACES_API_KEY")
    if not api_key:
        raise DataEnrichmentError(
            "Environment variable GOOGLE_PLACES_API_KEY must be set."
        )

    headers = {
        "X-Goog-Api-Key": api_key,
        "X-Goog-FieldMask": "postalAddress",
    }
    params = {
        "languageCode": "en",
        "regionCode": "GB",
    }

    try:
        response = requests.get(
            _GOOGLE_PLACES_URL.format(place_id=placeId),
            headers=headers,
            params=params,
            timeout=15,
        )
        response.raise_for_status()
    except requests.exceptions.HTTPError as exc:
        _LOGGER.error(
            "Google Places API returned an HTTP error for %s: %s",
            placeId,
            exc.response.text if exc.response else exc,
        )
        raise DataEnrichmentError(
            f"Google Places API HTTP error for {placeId}"
        ) from exc
    except requests.exceptions.RequestException as exc:
        _LOGGER.error("Failed to reach Google Places API for %s: %s", placeId, exc)
        raise DataEnrichmentError(
            f"Google Places API request failed for {placeId}"
        ) from exc

    payload: Dict[str, Any] = response.json()
    postal = payload.get("postalAddress")
    if not postal:
        _LOGGER.info(
            "Google Places response missing postalAddress for %s; continuing without enrichment.",
            placeId,
        )
        return None

    address_lines = postal.get("addressLines") or []
    street = ", ".join(address_lines)
    town = postal.get("locality") or postal.get("sublocality") or ""
    postcode = postal.get("postalCode") or ""
    country = _resolve_country_name(postal.get("regionCode"))

    if not street:
        _LOGGER.warning(
            "Postal address for %s is missing street information: %s",
            placeId,
            postal,
        )

    return {
        "street": street,
        "town": town,
        "postcode": postcode,
        "country": country,
    }


def cleanNarrativeText(rawText: Optional[str]) -> str:
    """
    Clean a narrative string so it is ready for AI embedding.

    The cleaning routine:
      1. Uses ftfy to normalise text and repair common encoding glitches.
         If ftfy is not installed, log a warning and continue with a no-op.
      2. Collapses all whitespace runs to a single space.
      3. Trims leading and trailing space.
    """
    if not rawText:
        return ""

    text = rawText

    try:
        from ftfy import fix_text  # type: ignore
    except ImportError:
        _LOGGER.warning(
            "ftfy library is not installed; text cleaning may miss encoding glitches."
        )
    else:
        text = fix_text(text, normalization="NFKC")

    # Replace any newlines or repeated whitespace with a single space.
    text = re.sub(r"\s+", " ", text)

    return text.strip()


__all__ = [
    "cleanNarrativeText",
    "enrichDataWithGooglePlaces",
    "DataEnrichmentError",
]
