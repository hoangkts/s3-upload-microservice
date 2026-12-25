from pydantic import BaseModel
from typing import Optional, List, Dict, Any


class BoundingBox(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float


class TextBlock(BaseModel):
    text: str
    confidence: float
    bbox: Optional[BoundingBox] = None


class OcrRawResponse(BaseModel):
    success: bool
    engine: str = "paddleocr-v5+vietocr"
    processing_time_ms: float
    language: str = "vi"
    blocks: List[TextBlock] = []
    full_text: str = ""
    error: Optional[str] = None


class CccdFields(BaseModel):
    so_cccd: Optional[str] = None
    ho_ten: Optional[str] = None
    ngay_sinh: Optional[str] = None
    gioi_tinh: Optional[str] = None
    quoc_tich: Optional[str] = None
    que_quan: Optional[str] = None
    noi_thuong_tru: Optional[str] = None
    ngay_het_han: Optional[str] = None
    co_quan_cap: Optional[str] = None


class CccdResponse(BaseModel):
    success: bool
    document_type: str = "cccd"
    engine: str = "paddleocr-v5+vietocr"
    processing_time_ms: float
    confidence: float = 0.0
    fields: Optional[CccdFields] = None
    raw_text: str = ""
    error: Optional[str] = None


class DocumentResponse(BaseModel):
    success: bool
    document_type: str = "document"
    engine: str = "paddleocr-v5+vietocr"
    processing_time_ms: float
    pages: int = 1
    full_text: str = ""
    blocks: List[TextBlock] = []
    structured: Optional[Dict[str, Any]] = None
    error: Optional[str] = None


class TranscriptSubjectScore(BaseModel):
    subject: str
    semester1: Optional[float] = None
    semester2: Optional[float] = None
    year_average: Optional[float] = None
    raw_text: str = ""
    confidence: float = 0.0


class TranscriptResponse(BaseModel):
    success: bool
    document_type: str = "hoc_ba"
    engine: str = "paddleocr-v5+vietocr"
    processing_time_ms: float
    grade_level: Optional[str] = None
    subjects: List[TranscriptSubjectScore] = []
    missing_subjects: List[str] = []
    raw_text: str = ""
    error: Optional[str] = None


class BatchItem(BaseModel):
    filename: str
    result: OcrRawResponse


class BatchResponse(BaseModel):
    success: bool
    total: int
    processing_time_ms: float
    results: List[BatchItem] = []


class HealthResponse(BaseModel):
    status: str
    engine: str
    gpu_enabled: bool
    version: str


class InfoResponse(BaseModel):
    service: str = "OCR Service"
    version: str = "1.0.0"
    engine: str = "PaddleOCR PP-OCRv5 + VietOCR"
    engine_version: str = "PaddleOCR 3.5.0 / VietOCR 0.3.13"
    gpu_enabled: bool
    supported_langs: List[str]
    endpoints: List[str]
