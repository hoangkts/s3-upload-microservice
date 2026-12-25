"""
OCR Service – FastAPI Application
Chạy độc lập, không ảnh hưởng upload-service
Port: 8001 (internal only)
"""
import time
import sys
import os
from contextlib import asynccontextmanager
from typing import List

from fastapi import FastAPI, UploadFile, File, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, HTMLResponse
from loguru import logger

from config import settings
from ocr import (
    run_ocr_on_image,
    run_cccd_fast_ocr,
    run_transcript_table_ocr,
    extract_cccd_fields,
    extract_transcript_scores,
    calculate_confidence,
    process_document,
    OcrRawResponse,
    CccdResponse,
    DocumentResponse,
    TranscriptResponse,
    BatchResponse,
    HealthResponse,
    InfoResponse,
    TextBlock,
    BoundingBox,
)

# ─────────────────────── Logging Setup ───────────────────────

logger.remove()
logger.add(
    sys.stdout,
    format="<green>{time:YYYY-MM-DD HH:mm:ss}</green> | <level>{level: <8}</level> | {message}",
    level=settings.log_level.upper(),
)
logger.add(
    "logs/ocr-service.log",
    rotation="20 MB",
    retention="30 days",
    compression="zip",
    level="DEBUG",
)

# ─────────────────────── Lifespan ────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("=" * 50)
    logger.info("Starting OCR Service")
    logger.info(f"  GPU enabled: {settings.ocr_use_gpu}")
    logger.info(f"  Language: {settings.ocr_lang}")
    logger.info(f"  Workers: {settings.workers}")
    logger.info("=" * 50)

    # Pre-load model at startup để không delay request đầu tiên
    try:
        from ocr.engine import get_ocr_engine, get_vietocr_engine
        get_ocr_engine(use_gpu=settings.ocr_use_gpu, lang=settings.ocr_lang)
        get_vietocr_engine(use_gpu=settings.ocr_use_gpu)
        logger.success("OCR engines pre-loaded successfully")
    except Exception as e:
        logger.error(f"Failed to pre-load OCR engine: {e}")

    yield

    logger.info("OCR Service shutting down")


# ─────────────────────── App ─────────────────────────────────

app = FastAPI(
    title="OCR Service",
    description=(
        "Dịch vụ nhận dạng văn bản (OCR) độc lập, hỗ trợ tiếng Việt. "
        "Sử dụng PaddleOCR để nhận dạng CCCD, học bạ, giấy tờ thí sinh."
    ),
    version="1.0.0",
    docs_url=None,   # Tắt docs mặc định, tự serve bên dưới
    redoc_url=None,
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


# ─────────────────────── Custom Swagger UI (self-hosted) ──────

SWAGGER_UI_HTML = """
<!DOCTYPE html>
<html>
<head>
  <title>OCR Service – API Docs</title>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" type="text/css"
    href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" >
  <style>
    body { margin: 0; }
    #swagger-ui { max-width: 1200px; margin: 0 auto; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"> </script>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-standalone-preset.js"> </script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({
        url: "/openapi.json",
        dom_id: '#swagger-ui',
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset
        ],
        layout: "StandaloneLayout",
        deepLinking: true,
        showExtensions: true,
        showCommonExtensions: true
      })
    }
  </script>
</body>
</html>
"""


@app.get("/docs", response_class=HTMLResponse, include_in_schema=False)
async def swagger_ui_html():
    return HTMLResponse(content=SWAGGER_UI_HTML)


@app.get("/redoc", response_class=HTMLResponse, include_in_schema=False)
async def redoc_html():
    html = """
    <!DOCTYPE html><html><head>
    <title>OCR Service – ReDoc</title>
    <meta charset="utf-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link href="https://fonts.googleapis.com/css?family=Montserrat:300,400,700|Roboto:300,400,700" rel="stylesheet">
    <style>body{margin:0;padding:0;}</style>
    </head><body>
    <redoc spec-url='/openapi.json'></redoc>
    <script src="https://cdn.jsdelivr.net/npm/redoc@latest/bundles/redoc.standalone.js"></script>
    </body></html>
    """
    return HTMLResponse(content=html)


# ─────────────────────── Helpers ─────────────────────────────

async def read_upload_bytes(file: UploadFile, max_size_mb: int = 20) -> bytes:
    """Đọc file upload, kiểm tra kích thước và content type"""
    allowed_types = {
        "image/jpeg", "image/jpg", "image/png", "image/webp",
        "image/bmp", "image/tiff", "application/pdf"
    }
    if file.content_type and file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type: {file.content_type}. Allowed: {', '.join(allowed_types)}"
        )
    data = await file.read()
    max_bytes = max_size_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File too large. Max size: {max_size_mb}MB"
        )
    return data


def blocks_to_response(blocks: list) -> List[TextBlock]:
    result = []
    for b in blocks:
        bbox = None
        if b.get("bbox"):
            bbox = BoundingBox(**b["bbox"])
        result.append(TextBlock(
            text=b["text"],
            confidence=b["confidence"],
            bbox=bbox,
        ))
    return result


# ─────────────────────── Routes ──────────────────────────────

@app.get("/health", response_model=HealthResponse, tags=["System"])
async def health():
    return HealthResponse(
        status="ok",
        engine="paddleocr-v5+vietocr-cpu",
        gpu_enabled=settings.ocr_use_gpu,
        version="1.0.0",
    )


@app.get("/info", response_model=InfoResponse, tags=["System"])
async def info():
    return InfoResponse(
        gpu_enabled=settings.ocr_use_gpu,
        supported_langs=["vi", "en", "ch"],
        endpoints=[
            "POST /ocr/raw",
            "POST /ocr/cccd",
            "POST /ocr/transcript",
            "POST /ocr/document",
            "POST /ocr/batch",
        ],
    )


@app.post("/ocr/raw", response_model=OcrRawResponse, tags=["OCR"])
async def ocr_raw(file: UploadFile = File(...)):
    """
    OCR tổng quát: nhận ảnh, trả text thuần + bounding boxes.
    Phù hợp khi bạn tự xử lý kết quả.
    """
    data = await read_upload_bytes(file)
    try:
        blocks, elapsed = run_ocr_on_image(
            data,
            use_gpu=settings.ocr_use_gpu,
            lang=settings.ocr_lang,
        )
        full_text = "\n".join(b["text"] for b in blocks)
        return OcrRawResponse(
            success=True,
            processing_time_ms=round(elapsed, 2),
            blocks=blocks_to_response(blocks),
            full_text=full_text,
        )
    except Exception as e:
        logger.error(f"OCR raw error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


def has_required_cccd_fields(fields) -> bool:
    return bool(fields.so_cccd and fields.ho_ten and fields.ngay_sinh)


@app.post("/ocr/cccd", response_model=CccdResponse, tags=["OCR"])
async def ocr_cccd(
    request: Request,
    file: UploadFile = File(...),
    fast: bool = True,
    fallback: bool = True,
):
    """
    OCR chuyên dụng cho CCCD (Căn Cước Công Dân).

    Mặc định chạy chế độ nhanh `fast=true`: chỉ OCR vùng thân thông tin cần lấy
    để bỏ qua header, QR, ảnh chân dung và các dữ liệu nhiễu. Nếu thiếu trường
    quan trọng, `fallback=true` sẽ tự chạy lại toàn ảnh để tăng độ tin cậy.
    """
    check_rate_limit(request)
    data = await read_upload_bytes(file)
    
    file_hash = get_file_hash(data)
    cache_key = f"cccd:{fast}:{fallback}:{file_hash}"
    if cache_key in ocr_cache:
        logger.info("Cache hit for cccd")
        return ocr_cache[cache_key]

    try:
        if fast:
            blocks, elapsed = run_cccd_fast_ocr(
                data,
                use_gpu=settings.ocr_use_gpu,
                lang=settings.ocr_lang,
            )
        else:
            blocks, elapsed = run_ocr_on_image(
                data,
                use_gpu=settings.ocr_use_gpu,
                lang=settings.ocr_lang,
            )
        fields = extract_cccd_fields(blocks)

        if fast and fallback and not has_required_cccd_fields(fields):
            logger.info("CCCD fast OCR missed required fields, falling back to full image OCR")
            blocks, elapsed = run_ocr_on_image(
                data,
                use_gpu=settings.ocr_use_gpu,
                lang=settings.ocr_lang,
            )
            fields = extract_cccd_fields(blocks)

        confidence = calculate_confidence(blocks, fields)
        
        sorted_blocks = sorted(blocks, key=lambda b: b.get("bbox", {}).get("y1", 0))
        raw_text = "\n".join(b["text"] for b in sorted_blocks)

        response = CccdResponse(
            success=True,
            processing_time_ms=round(elapsed, 2),
            confidence=confidence,
            fields=fields,
            raw_text=raw_text,
        )
        ocr_cache[cache_key] = response
        return response
    except Exception as e:
        logger.error(f"OCR CCCD error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ocr/document", response_model=DocumentResponse, tags=["OCR"])
async def ocr_document(request: Request, file: UploadFile = File(...)):
    """
    OCR tài liệu tổng hợp: học bạ, giấy tờ thí sinh, hồ sơ.
    Tự động phát hiện loại tài liệu và trích xuất thông tin cấu trúc.
    Hỗ trợ ảnh và PDF (tối đa 5 trang).
    """
    check_rate_limit(request)
    data = await read_upload_bytes(file)
    
    file_hash = get_file_hash(data)
    cache_key = f"document:{file_hash}"
    if cache_key in ocr_cache:
        logger.info("Cache hit for document")
        return ocr_cache[cache_key]

    try:
        pages_data = [data]
        # Nếu là PDF, convert các trang sang ảnh
        if file.content_type == "application/pdf":
            pages_data = _pdf_to_image_bytes_list(data)

        all_blocks = []
        total_elapsed = 0.0
        
        for idx, page_bytes in enumerate(pages_data):
            blocks, elapsed = run_ocr_on_image(
                page_bytes,
                use_gpu=settings.ocr_use_gpu,
                lang=settings.ocr_lang,
            )
            # Thêm page info vào block để phân biệt
            for b in blocks:
                b["page"] = idx + 1
            all_blocks.extend(blocks)
            total_elapsed += elapsed

        doc_result = process_document(all_blocks)

        response = DocumentResponse(
            success=True,
            processing_time_ms=round(total_elapsed, 2),
            document_type=doc_result["document_type"],
            full_text=doc_result["full_text"],
            blocks=blocks_to_response(all_blocks),
            structured=doc_result["structured"],
        )
        
        ocr_cache[cache_key] = response
        return response
    except Exception as e:
        logger.error(f"OCR document error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ocr/transcript", response_model=TranscriptResponse, tags=["OCR"])
async def ocr_transcript(
    request: Request,
    file: UploadFile = File(...),
    grade_level: str = "10",
    subjects: str = "toan,vat_li,hoa_hoc,sinh_hoc,ngu_van,lich_su,dia_li,ngoai_ngu,gdcd",
    fast: bool = True,
    layout: str = "auto",
    fallback: bool = True,
):
    """
    OCR chuyên dụng cho học bạ THPT.

    App nhập học có thể quét lần lượt lớp 10, 11, 12. Endpoint này chỉ tập
    trung vùng bảng điểm và chỉ trả điểm các môn cần thiết theo `subjects`.
    `layout=auto` sẽ ưu tiên trang trái nếu ảnh chụp hai trang mở ngang.
    """
    check_rate_limit(request)
    data = await read_upload_bytes(file)

    file_hash = get_file_hash(data)
    cache_key = f"transcript:{grade_level}:{subjects}:{fast}:{layout}:{fallback}:{file_hash}"
    if cache_key in ocr_cache:
        logger.info("Cache hit for transcript")
        return ocr_cache[cache_key]

    try:
        if fast:
            blocks, elapsed = run_transcript_table_ocr(
                data,
                use_gpu=settings.ocr_use_gpu,
                lang=settings.ocr_lang,
                layout=layout,
            )
        else:
            blocks, elapsed = run_ocr_on_image(
                data,
                use_gpu=settings.ocr_use_gpu,
                lang=settings.ocr_lang,
            )

        extracted = extract_transcript_scores(blocks, subjects=subjects)

        if fast and fallback and not extracted["subjects"]:
            logger.info("Transcript fast OCR found no subject scores, falling back to full image OCR")
            blocks, elapsed = run_ocr_on_image(
                data,
                use_gpu=settings.ocr_use_gpu,
                lang=settings.ocr_lang,
            )
            extracted = extract_transcript_scores(blocks, subjects=subjects)

        response = TranscriptResponse(
            success=True,
            processing_time_ms=round(elapsed, 2),
            grade_level=grade_level,
            subjects=extracted["subjects"],
            missing_subjects=extracted["missing_subjects"],
            raw_text=extracted["raw_text"],
        )
        ocr_cache[cache_key] = response
        return response
    except Exception as e:
        logger.error(f"OCR transcript error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ocr/batch", response_model=BatchResponse, tags=["OCR"])
async def ocr_batch(files: List[UploadFile] = File(...)):
    """
    OCR nhiều ảnh cùng lúc (tối đa 10 file).
    Trả kết quả raw cho từng file.
    """
    if len(files) > 10:
        raise HTTPException(status_code=400, detail="Max 10 files per batch")

    start_all = time.time()
    results = []

    for f in files:
        try:
            data = await read_upload_bytes(f)
            blocks, elapsed = run_ocr_on_image(
                data,
                use_gpu=settings.ocr_use_gpu,
                lang=settings.ocr_lang,
            )
            full_text = "\n".join(b["text"] for b in blocks)
            item_result = OcrRawResponse(
                success=True,
                processing_time_ms=round(elapsed, 2),
                blocks=blocks_to_response(blocks),
                full_text=full_text,
            )
        except Exception as e:
            item_result = OcrRawResponse(
                success=False,
                processing_time_ms=0,
                error=str(e),
            )
        results.append({"filename": f.filename or "unknown", "result": item_result})

    total_ms = (time.time() - start_all) * 1000

    return BatchResponse(
        success=True,
        total=len(files),
        processing_time_ms=round(total_ms, 2),
        results=results,
    )


# ─────────────────────── Caching & Rate Limiting ─────────────

from cachetools import TTLCache
import hashlib

# Caching kết quả OCR trong 1 giờ, tối đa 500 ảnh
ocr_cache = TTLCache(maxsize=500, ttl=3600)
# Rate limit tracking (rất cơ bản dựa trên IP)
ip_rate_limit = TTLCache(maxsize=1000, ttl=60) # 60s window

def check_rate_limit(request: Request):
    ip = request.client.host if request.client else "unknown"
    count = ip_rate_limit.get(ip, 0)
    if count >= 30: # Max 30 requests per minute per IP
        raise HTTPException(status_code=429, detail="Too many requests. Please slow down.")
    ip_rate_limit[ip] = count + 1

def get_file_hash(data: bytes) -> str:
    return hashlib.md5(data).hexdigest()


# ─────────────────────── PDF Helper ──────────────────────────

def _pdf_to_image_bytes_list(pdf_data: bytes) -> List[bytes]:
    """Convert tất cả các trang PDF sang list ảnh PNG"""
    try:
        from pdf2image import convert_from_bytes
        import io
        # Giới hạn tối đa 5 trang để tránh quá tải
        images = convert_from_bytes(pdf_data, first_page=1, last_page=5, dpi=200)
        if not images:
            raise ValueError("PDF has no pages")
        
        result_bytes = []
        for img in images:
            buf = io.BytesIO()
            img.save(buf, format="PNG")
            result_bytes.append(buf.getvalue())
        return result_bytes
    except ImportError:
        raise HTTPException(
            status_code=400,
            detail="PDF support requires pdf2image and poppler. Please use image format instead."
        )


# ─────────────────────── Error handlers ──────────────────────

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error on {request.url}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"success": False, "error": "Internal server error", "detail": str(exc)},
    )


# ─────────────────────── Entrypoint ──────────────────────────

if __name__ == "__main__":
    import uvicorn
    os.makedirs("logs", exist_ok=True)
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        # workers > 1 không dùng được với reload, chỉ dùng trong production
        workers=settings.workers,
        log_level=settings.log_level,
        access_log=True,
    )
