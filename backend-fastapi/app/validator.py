from typing import Any
from app.schemas import SchemaErrorItem


ALLOWED_CURRENCIES = {"USD", "EUR", "GBP", "PKR", "AED"}


def validate_task_payload(category: str, payload: dict[str, Any]) -> list[SchemaErrorItem]:
    """
    Runs deterministic schema and domain business rules against a task payload.
    Returns a structured list of inline field-level error items.
    """
    errors: list[SchemaErrorItem] = []

    if not isinstance(payload, dict) or len(payload) == 0:
        errors.append(
            SchemaErrorItem(
                field="payload",
                code="EMPTY_PAYLOAD",
                message="Payload must be a non-empty JSON object with structured fields.",
            )
        )
        return errors

    # Universal confidence check when present
    if "confidence" in payload and payload["confidence"] is not None:
        conf = payload["confidence"]
        if not isinstance(conf, (int, float)) or isinstance(conf, bool):
            errors.append(
                SchemaErrorItem(
                    field="confidence",
                    code="INVALID_CONFIDENCE_TYPE",
                    message="Field 'confidence' must be a numeric value between 0.0 and 1.0.",
                )
            )
        elif conf < 0.0 or conf > 1.0:
            errors.append(
                SchemaErrorItem(
                    field="confidence",
                    code="CONFIDENCE_OUT_OF_RANGE",
                    message="Field 'confidence' must be within [0.0, 1.0].",
                )
            )

    if category == "financial_record":
        record_id = payload.get("record_id")
        if not isinstance(record_id, str) or not record_id.strip():
            errors.append(
                SchemaErrorItem(
                    field="record_id",
                    code="MISSING_RECORD_ID",
                    message="Financial records require a non-empty string 'record_id'.",
                )
            )

        amount = payload.get("amount")
        if not isinstance(amount, (int, float)) or isinstance(amount, bool):
            errors.append(
                SchemaErrorItem(
                    field="amount",
                    code="INVALID_AMOUNT",
                    message="Financial records require a numeric 'amount'.",
                )
            )
        elif amount <= 0:
            errors.append(
                SchemaErrorItem(
                    field="amount",
                    code="NON_POSITIVE_AMOUNT",
                    message="Financial 'amount' must be greater than 0.",
                )
            )

        currency = payload.get("currency")
        if not isinstance(currency, str) or currency.upper() not in ALLOWED_CURRENCIES:
            errors.append(
                SchemaErrorItem(
                    field="currency",
                    code="INVALID_CURRENCY",
                    message=f"'currency' must be one of {sorted(ALLOWED_CURRENCIES)}.",
                )
            )

        conf = payload.get("confidence", 1.0)
        if isinstance(conf, (int, float)) and not isinstance(conf, bool) and conf < 0.75:
            errors.append(
                SchemaErrorItem(
                    field="confidence",
                    code="LOW_CONFIDENCE",
                    message=f"Confidence {conf} is below required 0.75 threshold for financial_record.",
                )
            )

    elif category == "medical_annotation":
        patient_ref = payload.get("patient_ref")
        if not isinstance(patient_ref, str) or not patient_ref.strip():
            errors.append(
                SchemaErrorItem(
                    field="patient_ref",
                    code="MISSING_PATIENT_REF",
                    message="Medical annotations require a non-empty string 'patient_ref'.",
                )
            )

        panel_code = payload.get("panel_code")
        if not isinstance(panel_code, str) or len(panel_code.strip()) < 3:
            errors.append(
                SchemaErrorItem(
                    field="panel_code",
                    code="INVALID_PANEL_CODE",
                    message="Medical annotations require a valid 'panel_code' (min 3 characters).",
                )
            )

        verified = payload.get("verified_by_clinician")
        if verified is not True:
            errors.append(
                SchemaErrorItem(
                    field="verified_by_clinician",
                    code="CLINICIAN_REQUIRED",
                    message="'verified_by_clinician' must be true before moving to peer review.",
                )
            )

        conf = payload.get("confidence", 0.0)
        if not isinstance(conf, (int, float)) or isinstance(conf, bool) or conf < 0.80:
            errors.append(
                SchemaErrorItem(
                    field="confidence",
                    code="LOW_CONFIDENCE",
                    message="Medical annotations require numeric 'confidence' >= 0.80.",
                )
            )

    elif category == "logistics_manifest":
        shipment_id = payload.get("shipment_id")
        if not isinstance(shipment_id, str) or not shipment_id.strip():
            errors.append(
                SchemaErrorItem(
                    field="shipment_id",
                    code="MISSING_SHIPMENT_ID",
                    message="Logistics manifests require a non-empty string 'shipment_id'.",
                )
            )

        weight_kg = payload.get("weight_kg")
        if not isinstance(weight_kg, (int, float)) or isinstance(weight_kg, bool) or weight_kg <= 0:
            errors.append(
                SchemaErrorItem(
                    field="weight_kg",
                    code="INVALID_WEIGHT",
                    message="Logistics manifests require a positive numeric 'weight_kg'.",
                )
            )

        origin = payload.get("origin")
        destination = payload.get("destination")
        if not isinstance(origin, str) or len(origin.strip()) != 3:
            errors.append(
                SchemaErrorItem(
                    field="origin",
                    code="INVALID_ORIGIN_CODE",
                    message="'origin' must be a 3-letter location/airport/port code.",
                )
            )
        if not isinstance(destination, str) or len(destination.strip()) != 3:
            errors.append(
                SchemaErrorItem(
                    field="destination",
                    code="INVALID_DESTINATION_CODE",
                    message="'destination' must be a 3-letter location/airport/port code.",
                )
            )

    elif category == "entity_extraction":
        entities = payload.get("entities")
        if not isinstance(entities, list) or len(entities) == 0:
            errors.append(
                SchemaErrorItem(
                    field="entities",
                    code="MISSING_ENTITIES",
                    message="Entity extraction tasks require a non-empty list 'entities'.",
                )
            )
        source_text = payload.get("source_text")
        if not isinstance(source_text, str) or len(source_text.strip()) < 10:
            errors.append(
                SchemaErrorItem(
                    field="source_text",
                    code="SHORT_SOURCE_TEXT",
                    message="'source_text' must contain at least 10 characters.",
                )
            )

    else:
        # general_record
        if "record_key" not in payload and "value" not in payload:
            errors.append(
                SchemaErrorItem(
                    field="record_key",
                    code="MISSING_CORE_FIELDS",
                    message="General records should include 'record_key' and 'value' fields.",
                )
            )

    return errors