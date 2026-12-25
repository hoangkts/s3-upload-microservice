"""
Generic document OCR processor
Xử lý các loại tài liệu chung: học bạ, giấy tờ thí sinh, v.v.
"""
import re
from typing import List, Dict, Any, Optional
from loguru import logger

from .schemas import TextBlock


def extract_full_text(blocks: List[dict]) -> str:
    """Ghép toàn bộ text từ blocks OCR theo thứ tự từ trên xuống"""
    # Sort theo vị trí Y (từ trên xuống)
    sorted_blocks = sorted(blocks, key=lambda b: b.get("bbox", {}).get("y1", 0))
    return "\n".join(b["text"] for b in sorted_blocks if b["text"].strip())


def detect_document_type(full_text: str) -> str:
    """Phán đoán loại tài liệu từ nội dung text"""
    text_lower = full_text.lower()

    if any(kw in text_lower for kw in ["căn cước", "cccd", "chứng minh nhân dân", "citizen"]):
        return "cccd"
    elif any(kw in text_lower for kw in ["bằng tốt nghiệp", "giấy chứng nhận tốt nghiệp", "graduation certificate"]):
        return "bang_tot_nghiep"
    elif any(kw in text_lower for kw in ["học bạ", "bảng điểm", "kết quả học tập", "hạnh kiểm"]):
        return "hoc_ba"
    elif any(kw in text_lower for kw in ["thí sinh", "số báo danh", "phòng thi", "hội đồng thi"]):
        return "giay_thi_sinh"
    elif any(kw in text_lower for kw in ["giấy khai sinh", "birth certificate"]):
        return "khai_sinh"
    elif any(kw in text_lower for kw in ["hộ khẩu", "sổ hộ khẩu", "household"]):
        return "ho_khau"
    else:
        return "document"


def extract_hoc_ba_fields(full_text: str) -> Optional[Dict[str, Any]]:
    """Trích xuất thông tin từ học bạ"""
    fields: Dict[str, Any] = {}

    # Họ tên học sinh
    ht = re.search(r'(?:Họ và tên|Họ tên)[:\s]+([^\n]+)', full_text, re.IGNORECASE)
    if ht:
        fields["ho_ten"] = ht.group(1).strip()

    # Lớp
    lop = re.search(r'(?:Lớp|Class)[:\s]+([^\n]+)', full_text, re.IGNORECASE)
    if lop:
        fields["lop"] = lop.group(1).strip()

    # Năm học
    nam_hoc = re.search(r'(\d{4})\s*[-–]\s*(\d{4})', full_text)
    if nam_hoc:
        fields["nam_hoc"] = f"{nam_hoc.group(1)}-{nam_hoc.group(2)}"

    # Trường
    truong = re.search(r'(?:Trường|School)[:\s]+([^\n]+)', full_text, re.IGNORECASE)
    if truong:
        fields["truong"] = truong.group(1).strip()

    # Điểm TB
    dtb = re.search(r'(?:Điểm trung bình|ĐTB)[:\s]+([\d,\.]+)', full_text, re.IGNORECASE)
    if dtb:
        try:
            fields["diem_tb"] = float(dtb.group(1).replace(",", "."))
        except Exception:
            pass

    # Xếp loại
    xl = re.search(r'(?:Xếp loại|Học lực)[:\s]+(Giỏi|Khá|Trung bình|Yếu|Kém|Xuất sắc)', full_text, re.IGNORECASE)
    if xl:
        fields["xep_loai"] = xl.group(1).strip()

    # Hạnh kiểm
    hk = re.search(r'(?:Hạnh kiểm|Rèn luyện)[:\s]+(Tốt|Khá|Trung bình|Yếu)', full_text, re.IGNORECASE)
    if hk:
        fields["hanh_kiem"] = hk.group(1).strip()

    return fields if fields else None


def extract_thi_sinh_fields(full_text: str) -> Optional[Dict[str, Any]]:
    """Trích xuất thông tin phiếu thí sinh / đăng ký dự thi"""
    fields: Dict[str, Any] = {}

    ht = re.search(r'(?:Họ và tên|Họ tên)[:\s]+([^\n]+)', full_text, re.IGNORECASE)
    if ht:
        fields["ho_ten"] = ht.group(1).strip()

    sbd = re.search(r'(?:Số báo danh|SBD)[:\s]*([\w\d]+)', full_text, re.IGNORECASE)
    if sbd:
        fields["so_bao_danh"] = sbd.group(1).strip()

    ns = re.search(r'(?:Ngày sinh)[:\s]+(\d{2}[\/\-\.]\d{2}[\/\-\.]\d{4})', full_text, re.IGNORECASE)
    if ns:
        fields["ngay_sinh"] = ns.group(1).strip()

    pt = re.search(r'(?:Phòng thi)[:\s]*([\w\d]+)', full_text, re.IGNORECASE)
    if pt:
        fields["phong_thi"] = pt.group(1).strip()

    dv = re.search(r'(?:Đơn vị|Trường)[:\s]+([^\n]+)', full_text, re.IGNORECASE)
    if dv:
        fields["don_vi"] = dv.group(1).strip()

    return fields if fields else None


def extract_bang_tot_nghiep_fields(full_text: str) -> Optional[Dict[str, Any]]:
    """Trích xuất Bằng Tốt Nghiệp / Giấy chứng nhận tốt nghiệp"""
    fields: Dict[str, Any] = {}

    ht = re.search(r'(?:Họ và tên|Họ tên|Cho ông|Cho bà|Cấp cho)[:\s]+([^\n]+)', full_text, re.IGNORECASE)
    if ht:
        fields["ho_ten"] = ht.group(1).strip()

    ns = re.search(r'(?:Ngày sinh|Sinh ngày)[:\s]+(\d{2}[\/\-\.]\d{2}[\/\-\.]\d{4})', full_text, re.IGNORECASE)
    if ns:
        fields["ngay_sinh"] = ns.group(1).strip()

    tn = re.search(r'(?:Tốt nghiệp năm|Năm tốt nghiệp)[:\s]+(\d{4})', full_text, re.IGNORECASE)
    if tn:
        fields["nam_tot_nghiep"] = tn.group(1).strip()

    xl = re.search(r'(?:Xếp loại|Loại|Hạng)[:\s]+(Giỏi|Khá|Trung bình|Yếu|Kém|Xuất sắc)', full_text, re.IGNORECASE)
    if xl:
        fields["xep_loai"] = xl.group(1).strip()

    # Tìm số hiệu bằng (thường bắt đầu bằng các chữ cái hoặc số)
    sh = re.search(r'(?:Số hiệu|Số hiệu bằng|Số hiệu phôi)[:\s]+([\w\d\-]+)', full_text, re.IGNORECASE)
    if sh:
        fields["so_hieu_bang"] = sh.group(1).strip()

    return fields if fields else None


def process_document(blocks: List[dict]) -> Dict[str, Any]:
    """
    Xử lý tài liệu tổng quát.
    Returns structured info based on detected document type.
    """
    full_text = extract_full_text(blocks)
    doc_type = detect_document_type(full_text)

    structured = None
    if doc_type == "hoc_ba":
        structured = extract_hoc_ba_fields(full_text)
    elif doc_type == "giay_thi_sinh":
        structured = extract_thi_sinh_fields(full_text)
    elif doc_type == "bang_tot_nghiep":
        structured = extract_bang_tot_nghiep_fields(full_text)

    return {
        "document_type": doc_type,
        "full_text": full_text,
        "structured": structured,
    }
