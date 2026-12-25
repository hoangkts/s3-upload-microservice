"""
Transcript score extractor for Vietnamese high-school records.

The extractor is intentionally table-focused: it reads only rows for configured
subjects and pulls nearby numeric grades instead of trying to understand every
comment/signature on the page.
"""
import re
import unicodedata
from typing import Dict, List, Optional, Sequence

from .schemas import TranscriptSubjectScore


DEFAULT_SUBJECTS = [
    "toan",
    "vat_li",
    "hoa_hoc",
    "sinh_hoc",
    "ngu_van",
    "lich_su",
    "dia_li",
    "ngoai_ngu",
    "gdcd",
]

SUBJECT_LABELS: Dict[str, str] = {
    "toan": "Toán",
    "vat_li": "Vật lí",
    "vat_ly": "Vật lí",
    "hoa_hoc": "Hóa học",
    "sinh_hoc": "Sinh học",
    "ngu_van": "Ngữ văn",
    "van": "Ngữ văn",
    "lich_su": "Lịch sử",
    "dia_li": "Địa lí",
    "dia_ly": "Địa lí",
    "ngoai_ngu": "Ngoại ngữ",
    "tieng_anh": "Ngoại ngữ",
    "gdcd": "Giáo dục công dân",
    "giao_duc_cong_dan": "Giáo dục công dân",
    "cong_nghe": "Công nghệ",
    "tin_hoc": "Tin học",
}

SUBJECT_ALIASES: Dict[str, Sequence[str]] = {
    "toan": ["toan", "toan hoc"],
    "vat_li": ["vat li", "vat ly", "vatli"],
    "hoa_hoc": ["hoa hoc", "hoahoc"],
    "sinh_hoc": ["sinh hoc", "sinhhoc"],
    "ngu_van": ["ngu van", "van hoc", "van"],
    "lich_su": ["lich su", "lichsu"],
    "dia_li": ["dia li", "dia ly", "diali"],
    "ngoai_ngu": ["ngoai ngu", "tieng anh", "anh van"],
    "gdcd": ["giao duc cong dan", "gdcd", "cong dan"],
    "cong_nghe": ["cong nghe"],
    "tin_hoc": ["tin hoc"],
}

SCORE_RE = re.compile(r"(?<!\d)(10|[0-9])(?:[,.]([0-9]))?(?!\d)")


def normalize_key(value: str) -> str:
    no_marks = unicodedata.normalize("NFD", value or "")
    no_marks = "".join(ch for ch in no_marks if unicodedata.category(ch) != "Mn")
    no_marks = no_marks.replace("đ", "d").replace("Đ", "D").lower()
    return re.sub(r"[^a-z0-9]+", "_", no_marks).strip("_")


def normalize_search(value: str) -> str:
    return normalize_key(value).replace("_", " ")


def canonical_subjects(subjects: Optional[str]) -> List[str]:
    if not subjects:
        return DEFAULT_SUBJECTS.copy()

    result: List[str] = []
    for item in subjects.split(","):
        key = normalize_key(item)
        if not key:
            continue
        if key == "vat_ly":
            key = "vat_li"
        if key == "dia_ly":
            key = "dia_li"
        if key == "van":
            key = "ngu_van"
        if key == "tieng_anh":
            key = "ngoai_ngu"
        if key not in result:
            result.append(key)
    return result or DEFAULT_SUBJECTS.copy()


def parse_score(text: str) -> Optional[float]:
    match = SCORE_RE.search(text or "")
    if not match:
        return None

    integer = int(match.group(1))
    decimal = match.group(2)
    value = float(integer) if decimal is None else float(f"{integer}.{decimal}")
    if 0 <= value <= 10:
        return value
    return None


def extract_scores_from_text(text: str) -> List[float]:
    scores: List[float] = []
    for match in SCORE_RE.finditer(text or ""):
        value = parse_score(match.group(0))
        if value is not None:
            scores.append(value)
    return scores


def block_mid_y(block: dict) -> float:
    bbox = block.get("bbox") or {}
    return (float(bbox.get("y1", 0)) + float(bbox.get("y2", 0))) / 2


def block_x1(block: dict) -> float:
    return float((block.get("bbox") or {}).get("x1", 0))


def is_subject_text(text: str, subject_key: str) -> bool:
    normalized = normalize_search(text)
    aliases = SUBJECT_ALIASES.get(subject_key, [subject_key.replace("_", " ")])
    return any(alias in normalized for alias in aliases)


def nearby_row_text(blocks: List[dict], subject_block: dict) -> str:
    y = block_mid_y(subject_block)
    subject_x = block_x1(subject_block)
    row_blocks = [
        b for b in blocks
        if abs(block_mid_y(b) - y) <= 26 and block_x1(b) >= subject_x - 10
    ]
    row_blocks.sort(key=block_x1)
    return " ".join((b.get("text") or "").strip() for b in row_blocks if (b.get("text") or "").strip())


def find_scores_for_subject(blocks: List[dict], subject_key: str) -> Optional[TranscriptSubjectScore]:
    for block in sorted(blocks, key=lambda b: (block_mid_y(b), block_x1(b))):
        text = (block.get("text") or "").strip()
        if not text or not is_subject_text(text, subject_key):
            continue

        row_text = nearby_row_text(blocks, block)
        scores = extract_scores_from_text(row_text)
        if len(scores) < 1:
            scores = extract_scores_from_text(text)

        if not scores:
            continue

        return TranscriptSubjectScore(
            subject=SUBJECT_LABELS.get(subject_key, subject_key.replace("_", " ").title()),
            semester1=scores[0] if len(scores) >= 1 else None,
            semester2=scores[1] if len(scores) >= 2 else None,
            year_average=scores[2] if len(scores) >= 3 else None,
            raw_text=row_text or text,
            confidence=round(float(block.get("confidence", 0.0)), 3),
        )

    return None


def extract_transcript_scores(blocks: List[dict], subjects: Optional[str] = None) -> Dict[str, object]:
    requested = canonical_subjects(subjects)
    found: List[TranscriptSubjectScore] = []
    missing: List[str] = []

    for subject_key in requested:
        score = find_scores_for_subject(blocks, subject_key)
        if score:
            found.append(score)
        else:
            missing.append(SUBJECT_LABELS.get(subject_key, subject_key.replace("_", " ").title()))

    sorted_blocks = sorted(blocks, key=lambda b: (block_mid_y(b), block_x1(b)))
    raw_text = "\n".join((b.get("text") or "").strip() for b in sorted_blocks if (b.get("text") or "").strip())

    return {
        "subjects": found,
        "missing_subjects": missing,
        "raw_text": raw_text,
    }
