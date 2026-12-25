"""
CCCD (Căn Cước Công Dân) Field Extractor
Trích xuất thông tin cấu trúc từ kết quả OCR
"""
import re
from typing import List, Optional
from loguru import logger

from .schemas import CccdFields


# ─────────────────────── Regex Patterns ───────────────────────

# Số CCCD: 12 chữ số
RE_CCCD = re.compile(r'\b(\d{12})\b')

# Họ tên: dòng chữ hoa tiếng Việt (có thể có dấu)
RE_HO_TEN = re.compile(
    r'(?:Họ và tên|Ho va ten|Full name|HỌ VÀ TÊN)[^\nA-Z]*\n([A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸ\s]+)',
    re.IGNORECASE | re.UNICODE
)

# Ngày sinh
RE_NGAY_SINH = re.compile(
    r'(?:Ngày sinh|Date of birth|NGÀY SINH)[^\n\d]*(\d{2}[\/\-\.]\d{2}[\/\-\.]\d{4})',
    re.IGNORECASE
)

# Giới tính
RE_GIOI_TINH = re.compile(
    r'(?:Giới tính|Sex|GIỚI TÍNH)[^\nNamNữ]*?(Nam|Nữ|Male|Female)',
    re.IGNORECASE | re.UNICODE
)

# Quốc tịch
RE_QUOC_TICH = re.compile(
    r'(?:Quốc tịch|Nationality|QUỐC TỊCH)[^\n]*(Việt Nam|Viet Nam|Viat Nam)',
    re.IGNORECASE | re.UNICODE
)

# Quê quán
RE_QUE_QUAN = re.compile(
    r'(?:Quê quán|Place of origin|QUÊ QUÁN)[^\n]*\n([^\n]+)',
    re.IGNORECASE | re.UNICODE
)

# Nơi thường trú
RE_THUONG_TRU = re.compile(
    r'(?:Nơi thường trú|Place of residence|NƠI THƯỜNG TRÚ|Noi thuong tru)[^\n]*\n([^\n]+)',
    re.IGNORECASE | re.UNICODE
)

# Ngày hết hạn
RE_HET_HAN = re.compile(
    r'(?:giá trị đến|Date of expiry|GIÁ TRỊ ĐẾN|Date ot oxpiry)[^\n\d]*(\d{2}[\/\-\.]\d{2}[\/\-\.]\d{4})',
    re.IGNORECASE | re.UNICODE
)

# Fallback: tìm ngày tháng năm dạng DD/MM/YYYY
RE_DATE = re.compile(r'\b(\d{2}[\/\-\.]\d{2}[\/\-\.]\d{4})\b')

# Họ tên dạng chữ hoa (fallback khi không tìm thấy label)
RE_NAME_CAPS = re.compile(
    r'\b([A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸ]{2,}(?:\s+[A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸ]{2,}){1,4})\b',
    re.UNICODE
)

def is_valid_name(name: str) -> bool:
    invalid_words = ["CONG", "HOA", "XA", "HOI", "CHU", "NGHIA", "VIET", "NAM", "SOCIALIST", "REPUBLIC", "INDEPENDENCE", "FREEDOM", "HAPPINESS", "CITIZEN", "IDENTITY", "CARD"]
    words = name.upper().split()
    for w in words:
        if w in invalid_words:
            return False
    return True


def normalize_date(date_str: str) -> str:
    """Chuẩn hóa ngày tháng về DD/MM/YYYY"""
    return re.sub(r'[-\.]', '/', date_str.strip())


def extract_cccd_fields(blocks: List[dict]) -> CccdFields:
    """
    Trích xuất thông tin CCCD từ list text blocks OCR.
    Ưu tiên tìm theo label (keyword matching), fallback tìm pattern.
    """
    # Sort theo vị trí Y (từ trên xuống) để đảm bảo thứ tự dòng đúng
    sorted_blocks = sorted(blocks, key=lambda b: b.get("bbox", {}).get("y1", 0))

    # Ghép toàn bộ text thành 1 chuỗi để regex
    full_text = "\n".join(b["text"] for b in sorted_blocks)
    lines = [b["text"].strip() for b in sorted_blocks if b["text"].strip()]

    fields = CccdFields()

    # ── Số CCCD ──
    cccd_match = RE_CCCD.search(full_text)
    if cccd_match:
        fields.so_cccd = cccd_match.group(1)
        logger.debug(f"CCCD number: {fields.so_cccd}")

    # ── Họ tên ──
    ht_match = RE_HO_TEN.search(full_text)
    if ht_match:
        fields.ho_ten = ht_match.group(1).strip().title()
    else:
        # Fallback: tìm dòng toàn chữ hoa trên 2 từ
        caps_matches = RE_NAME_CAPS.findall(full_text)
        if caps_matches:
            # Lấy match dài nhất hợp lệ
            valid_caps = [m for m in caps_matches if is_valid_name(m) and len(m.split()) >= 2]
            if valid_caps:
                best = max(valid_caps, key=len)
                fields.ho_ten = best.strip().title()

    # Cố gắng fix các lỗi OCR latin thường gặp trên CCCD Việt Nam
    if fields.ho_ten:
        fields.ho_ten = fields.ho_ten.replace("l", "I").replace("ö", "o")


    # ── Ngày sinh ──
    ns_match = RE_NGAY_SINH.search(full_text)
    if ns_match:
        fields.ngay_sinh = normalize_date(ns_match.group(1))
    else:
        # Tìm từ khóa "sinh" gần một ngày tháng
        for i, line in enumerate(lines):
            if re.search(r'sinh|birth', line, re.IGNORECASE):
                # Tìm ngày trong dòng này hoặc dòng tiếp theo
                search_text = line + (" " + lines[i+1] if i+1 < len(lines) else "")
                d_match = RE_DATE.search(search_text)
                if d_match:
                    fields.ngay_sinh = normalize_date(d_match.group(1))
                    break

    # ── Giới tính ──
    gt_match = RE_GIOI_TINH.search(full_text)
    if gt_match:
        val = gt_match.group(1).strip()
        fields.gioi_tinh = "Nam" if val.lower() in ("nam", "male") else "Nữ"
    else:
        if re.search(r'\bNam\b', full_text):
            fields.gioi_tinh = "Nam"
        elif re.search(r'\bNữ\b', full_text, re.UNICODE):
            fields.gioi_tinh = "Nữ"

    # ── Quốc tịch ──
    qt_match = RE_QUOC_TICH.search(full_text)
    if qt_match:
        fields.quoc_tich = qt_match.group(1).strip()
    else:
        if "Việt Nam" in full_text or "Viet Nam" in full_text:
            fields.quoc_tich = "Việt Nam"

    # ── Quê quán ──
    qq_match = RE_QUE_QUAN.search(full_text)
    if qq_match:
        fields.que_quan = qq_match.group(1).strip().replace("ö", "ộ")

    # ── Nơi thường trú ──
    tt_match = RE_THUONG_TRU.search(full_text)
    if tt_match:
        fields.noi_thuong_tru = tt_match.group(1).strip().replace("ö", "ộ")

    # ── Ngày hết hạn ──
    hh_match = RE_HET_HAN.search(full_text)
    if hh_match:
        fields.ngay_het_han = normalize_date(hh_match.group(1))
    else:
        # Tìm ngày cuối cùng trong tài liệu (thường là ngày hết hạn)
        all_dates = RE_DATE.findall(full_text)
        if len(all_dates) >= 2:
            # Ngày sinh thường xuất hiện trước, ngày hết hạn sau
            for date in reversed(all_dates):
                if fields.ngay_sinh and date != fields.ngay_sinh:
                    fields.ngay_het_han = normalize_date(date)
                    break

    # Clean up chung
    for k, v in fields.__dict__.items():
        if isinstance(v, str):
            setattr(fields, k, v.replace("MöDuc", "Mộ Đức").replace("LaiMö", "Lại Mộ").replace("l", "I") if k == "ho_ten" else v)

    logger.debug(f"Extracted CCCD fields: {fields.model_dump()}")
    return fields


def calculate_confidence(blocks: List[dict], fields: CccdFields) -> float:
    """Tính điểm tin cậy dựa trên số trường trích xuất được và confidence OCR"""
    if not blocks:
        return 0.0

    # Confidence trung bình OCR
    avg_ocr_conf = sum(b["confidence"] for b in blocks) / len(blocks)

    # Số trường trích xuất được
    field_dict = fields.model_dump()
    filled_fields = sum(1 for v in field_dict.values() if v is not None)
    total_fields = len(field_dict)
    field_ratio = filled_fields / total_fields

    # Weighted score
    confidence = (avg_ocr_conf * 0.6) + (field_ratio * 0.4)
    return round(confidence, 3)
