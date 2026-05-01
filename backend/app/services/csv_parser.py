"""
Cashew CSV parser.

Format notes (from real export):
  - Separator: comma
  - RFC 4180 quoting (notes can contain embedded newlines)
  - date: "YYYY-MM-DD HH:MM:SS.mmm"
  - income: string "true" / "false"
  - type: string "null" or "TransactionSpecialType.<name>"
  - amount: float string, may have floating-point noise (99.9999…)
  - account: may have trailing spaces
  - color: "0xffRRGGBB" → parse to "#RRGGBB"
  - is_transfer: category name == "Correzione saldo"
"""

import csv
import hashlib
import io
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP


TRANSFER_CATEGORY = "Correzione saldo"


def parse_color(raw: str) -> str | None:
    """Convert '0xffRRGGBB' → '#RRGGBB'. Returns None if empty or unparseable."""
    raw = (raw or "").strip()
    if not raw:
        return None
    if raw.startswith("0xff") and len(raw) == 10:
        return "#" + raw[4:]
    return None


def parse_amount(raw: str) -> Decimal:
    """Parse amount string to Decimal with 4dp precision."""
    return Decimal(raw).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)


def parse_date(raw: str) -> datetime:
    """Parse '2024-09-20 14:22:25.000' (with optional milliseconds)."""
    raw = raw.strip()
    for fmt in ("%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(raw, fmt)
        except ValueError:
            continue
    raise ValueError(f"Cannot parse date: {raw!r}")


def parse_special_type(raw: str) -> str | None:
    """Normalize 'null' → None, 'TransactionSpecialType.X' → 'X'."""
    raw = (raw or "").strip()
    if not raw or raw.lower() == "null":
        return None
    prefix = "TransactionSpecialType."
    if raw.startswith(prefix):
        return raw[len(prefix):]
    return raw


def make_import_hash(
    account: str,
    amount: Decimal,
    currency: str,
    title: str,
    transacted_at: datetime,
    is_income: bool,
    category_name: str,
) -> str:
    """SHA-256 fingerprint for deduplication across re-exports."""
    canonical = "|".join([
        account.strip(),
        f"{amount:.4f}",
        currency.strip(),
        (title or "").strip(),
        transacted_at.isoformat(),
        str(is_income),
        (category_name or "").strip(),
    ])
    return hashlib.sha256(canonical.encode()).hexdigest()


def parse_cashew_csv(content: bytes) -> tuple[list[dict], list[str]]:
    """
    Parse a Cashew CSV export.

    Returns:
        (rows, errors) where each row is a normalized dict ready for the importer,
        and errors is a list of human-readable parse error strings.
    """
    text = content.decode("utf-8-sig")  # strip BOM if present
    reader = csv.DictReader(io.StringIO(text))
    rows: list[dict] = []
    errors: list[str] = []

    for line_num, raw in enumerate(reader, start=2):  # 2 because row 1 is header
        try:
            account = raw["account"].strip()
            amount = parse_amount(raw["amount"])
            currency = (raw["currency"] or "EUR").strip()
            title = (raw["title"] or "").strip() or None
            note = (raw["note"] or "").strip() or None
            transacted_at = parse_date(raw["date"])
            is_income = raw["income"].strip().lower() == "true"
            special_type = parse_special_type(raw["type"])
            category_name = (raw["category name"] or "").strip() or None
            subcategory_name = (raw["subcategory name"] or "").strip() or None
            color = parse_color(raw.get("color", ""))
            icon = (raw.get("icon", "") or "").strip() or None
            emoji = (raw.get("emoji", "") or "").strip() or None
            budget = (raw.get("budget", "") or "").strip() or None
            objective = (raw.get("objective", "") or "").strip() or None
            is_transfer = category_name == TRANSFER_CATEGORY

            import_hash = make_import_hash(
                account, amount, currency, title or "", transacted_at, is_income, category_name or ""
            )

            rows.append({
                "account": account,
                "amount": amount,
                "currency": currency,
                "title": title,
                "note": note,
                "transacted_at": transacted_at,
                "is_income": is_income,
                "special_type": special_type,
                "category_name": category_name,
                "subcategory_name": subcategory_name,
                "color": color,
                "icon": icon,
                "emoji": emoji,
                "budget": budget,
                "objective": objective,
                "is_transfer": is_transfer,
                "import_hash": import_hash,
            })
        except Exception as exc:
            errors.append(f"Row {line_num}: {exc}")

    return rows, errors
