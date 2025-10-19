"""
End-to-end migration script that upgrades legacy tourism records to the new schema.

Usage:
    python scripts/data_migration/migrate_data.py \
        --input path/to/input_data.json \
        --output path/to/output_data.json

The script expects the legacy records to include the original fields outlined in
the project brief (e.g. location_place_id, location_lat, etc.).
"""

from __future__ import annotations

import argparse
import json
import logging
from pathlib import Path
from typing import Any, Dict, List

from .transformations import (
    DataEnrichmentError,
    cleanNarrativeText,
    enrichDataWithGooglePlaces,
)

_LOGGER = logging.getLogger(__name__)


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Transform tourism dataset into the enriched schema."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=Path(__file__).resolve().parent / "input_data.json",
        help="Path to the source JSON file containing legacy records.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).resolve().parent / "output_data.json",
        help="Destination file for the transformed records.",
    )
    parser.add_argument(
        "--skip-enrichment-on-failure",
        action="store_true",
        help=(
            "If set, records missing postal data due to enrichment errors "
            "will emit warnings and continue with empty postal fields."
        ),
    )
    return parser.parse_args()


def _load_legacy_records(path: Path) -> List[Dict[str, Any]]:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _write_transformed_records(path: Path, records: List[Dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as fh:
        json.dump(records, fh, indent=2, ensure_ascii=False)


def _extract_metadata(record: Dict[str, Any]) -> Dict[str, Any]:
    """
    Capture any additional fields that are not mapped directly to the new schema.
    This keeps the migration non-destructive.
    """
    reserved_keys = {
        "ID",
        "chunk_index",
        "text",
        "location",
        "location_address",
        "location_lat",
        "location_lng",
        "location_name",
        "location_place_id",
    }
    return {
        key: value
        for key, value in record.items()
        if key not in reserved_keys and value not in (None, "")
    }


def _transform_record(
    record: Dict[str, Any],
    skip_enrichment_on_failure: bool,
) -> Dict[str, Any]:
    place_id = record.get("location_place_id")
    postal_address: Dict[str, str]
    try:
        enrichment_result = enrichDataWithGooglePlaces(place_id)
    except DataEnrichmentError as exc:
        if skip_enrichment_on_failure:
            _LOGGER.warning(
                "Postal enrichment failed for %s; continuing with empty postal address. "
                "Reason: %s",
                place_id or record.get("ID"),
                exc,
            )
            enrichment_result = None
        else:
            raise

    if enrichment_result is None:
        postal_address = {
            "street": "",
            "town": "",
            "postcode": "",
            "country": "",
        }
    else:
        postal_address = enrichment_result

    narrative = cleanNarrativeText(record.get("text", ""))

    transformed = {
        "chunkId": record.get("ID", ""),
        "entity": {
            "type": record.get("type", ""),
            "title": record.get("title", ""),
            "url": record.get("url", "")
        },
        "location": {
            "name": record.get("location_name") or record.get("location", ""),
            "area": record.get("location", ""),
            "googlePlaceId": place_id or "",
            "coordinates": {
                "lat": float(record.get("location_lat", 0.0)),
                "lng": float(record.get("location_lng", 0.0)),
            },
            "postalAddress": postal_address,
        },
        "metadata": {
            "tags": record.get("tags", []),
            "sourceFile": record.get("source", "")
        },
        "narrative": {
            "summary": record.get("summary", ""),
            "fullText": cleanNarrativeText(record.get("text", ""))
        }
    }

    metadata = _extract_metadata(record)
    if metadata:
        transformed["metadata"] = metadata

    return transformed


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )

    args = _parse_args()

    legacy_records = _load_legacy_records(args.input)
    _LOGGER.info("Loaded %d legacy records.", len(legacy_records))

    transformed_records: List[Dict[str, Any]] = []
    for record in legacy_records:
        transformed_records.append(
            _transform_record(record, args.skip_enrichment_on_failure)
        )

    _write_transformed_records(args.output, transformed_records)
    _LOGGER.info(
        "Transformation complete. Wrote %d records to %s",
        len(transformed_records),
        args.output,
    )


if __name__ == "__main__":
    main()
