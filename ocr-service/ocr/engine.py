"""
PaddleOCR Engine Wrapper - PP-OCRv5 detection + VietOCR Vietnamese recognition.
Singleton pattern để tránh load model nhiều lần.
"""
import time
from typing import Any, List, Tuple, Optional
from loguru import logger
import numpy as np
import cv2
import io
from PIL import Image, ImageFilter, ImageEnhance


_ocr_instance = None


def get_ocr_engine(use_gpu: bool = False, lang: str = "vi"):
    global _ocr_instance
    if _ocr_instance is None:
        from paddleocr import PaddleOCR

        def _try_init_v3() -> PaddleOCR:
            logger.info(f"Initializing PaddleOCR PP-OCRv5 (device=cpu forced, lang={lang})")
            return PaddleOCR(
                lang=lang,
                ocr_version="PP-OCRv5",
                device="cpu",
                use_doc_orientation_classify=False,
                use_doc_unwarping=False,
                use_textline_orientation=True,
            )

        def _try_init_legacy() -> PaddleOCR:
            logger.info(f"Initializing legacy PaddleOCR PP-OCRv4 (gpu=False forced, lang={lang})")
            return PaddleOCR(
                use_angle_cls=True,
                lang=lang,
                use_gpu=False,
                show_log=False,
                enable_mkldnn=False, 
                det_db_thresh=0.3,
                det_db_box_thresh=0.5,
                det_db_unclip_ratio=1.6,
            )

        try:
            try:
                _ocr_instance = _try_init_v3()
            except TypeError as e:
                logger.warning(f"PaddleOCR v3 init failed, falling back to legacy args: {e}")
                _ocr_instance = _try_init_legacy()
            logger.success("PaddleOCR initialized with CPU [SUCCESS]")
        except Exception as e:
            logger.error(f"Failed to initialize PaddleOCR: {e}")
            raise

    return _ocr_instance


def preprocess_image(image_data: bytes) -> np.ndarray:
    """
    Chỉ decode ảnh, không dùng các filter làm mờ hoặc xoá mất dấu tiếng Việt nhỏ.
    """
    try:
        nparr = np.frombuffer(image_data, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Cannot decode image")
        return img
    except Exception as e:
        logger.error(f"Image decode failed: {e}")
        raise


def _normalize_box_points(points: Any) -> Optional[List[List[float]]]:
    """Convert PaddleOCR 2.x/3.x polygon outputs to [[x, y], ...]."""
    if points is None:
        return None

    arr = np.asarray(points, dtype=np.float32)
    if arr.size < 8:
        return None
    arr = arr.reshape(-1, 2)
    if len(arr) < 4:
        return None
    return arr[:4].tolist()


def _extract_boxes_from_paddle_result(result: Any) -> List[List[List[float]]]:
    boxes: List[List[List[float]]] = []

    # PaddleOCR 3.x: ocr.predict(...) returns result objects with a .json dict.
    if isinstance(result, list) and result and hasattr(result[0], "json"):
        for item in result:
            payload = getattr(item, "json", {}) or {}
            if isinstance(payload, dict) and "res" in payload and isinstance(payload["res"], dict):
                payload = payload["res"]
            polygons = (
                payload.get("rec_polys")
                or payload.get("dt_polys")
                or payload.get("det_polys")
                or payload.get("text_det_polys")
                or []
            )
            for polygon in polygons:
                normalized = _normalize_box_points(polygon)
                if normalized:
                    boxes.append(normalized)
        return boxes

    # PaddleOCR 2.x detection-only output often is [[box, box, ...]].
    legacy_items = result[0] if isinstance(result, list) and result and isinstance(result[0], list) else result
    if isinstance(legacy_items, list):
        for item in legacy_items:
            if isinstance(item, (list, tuple)) and item:
                candidate = item[0] if len(item) == 2 and isinstance(item[1], (list, tuple)) else item
                normalized = _normalize_box_points(candidate)
                if normalized:
                    boxes.append(normalized)

    return boxes


def detect_text_boxes(ocr: Any, img: np.ndarray) -> List[List[List[float]]]:
    if hasattr(ocr, "predict"):
        result = ocr.predict(img)
    else:
        result = ocr.ocr(img, det=True, rec=False, cls=True)
    return _extract_boxes_from_paddle_result(result)


_vietocr_instance = None
_vietocr_device = "cpu"

def get_vietocr_engine(use_gpu: bool = False):
    global _vietocr_instance, _vietocr_device
    if _vietocr_instance is None:
        try:
            from vietocr.tool.predictor import Predictor
            from vietocr.tool.config import Cfg
            import torch
            
            logger.info(f"Initializing VietOCR (vgg_transformer) (requested_gpu={use_gpu})")
            config = Cfg.load_config_from_name('vgg_transformer')
            config['cnn']['pretrained'] = False
            config['predictor']['beamsearch'] = False
            
            if use_gpu and torch.cuda.is_available():
                try:
                    # Test GPU context creation (Session 0 WDDM isolation check)
                    _test_tensor = torch.zeros(1).cuda()
                    config['device'] = 'cuda:0'
                    logger.info("CUDA test passed. Using GPU for VietOCR.")
                except Exception as e:
                    logger.warning(f"CUDA test failed (WDDM isolation/Busy): {e}. Falling back to CPU!")
                    config['device'] = 'cpu'
            else:
                config['device'] = 'cpu'
                
            _vietocr_instance = Predictor(config)
            _vietocr_device = config['device']
            logger.success(f"VietOCR initialized [SUCCESS] on {_vietocr_device}")
        except Exception as e:
            logger.error(f"Failed to initialize VietOCR: {e}")
            raise
    return _vietocr_instance


def _resize_for_cpu(img: np.ndarray, max_width: int = 1400) -> Tuple[np.ndarray, float]:
    h, w = img.shape[:2]
    if w <= max_width:
        return img, 1.0

    scale = max_width / float(w)
    resized = cv2.resize(img, (max_width, int(h * scale)), interpolation=cv2.INTER_AREA)
    return resized, scale


def _run_ocr_on_cv_image(
    img: np.ndarray,
    use_gpu: bool = False,
    lang: str = "vi",
    bbox_offset: Tuple[int, int] = (0, 0),
    bbox_scale: float = 1.0,
) -> Tuple[List[dict], float]:
    start = time.time()

    ocr = get_ocr_engine(use_gpu=use_gpu, lang=lang)
    vietocr = get_vietocr_engine(use_gpu=use_gpu)

    detected_boxes = detect_text_boxes(ocr, img)

    blocks = []
    if detected_boxes:
        for bbox_points in detected_boxes:
            # Lấy tọa độ bounding box
            xs = [p[0] for p in bbox_points]
            ys = [p[1] for p in bbox_points]
            x1, y1 = int(min(xs)), int(min(ys))
            x2, y2 = int(max(xs)), int(max(ys))
            
            # Đảm bảo không vượt quá viền ảnh
            h, w = img.shape[:2]
            x1, y1 = max(0, x1), max(0, y1)
            x2, y2 = min(w, x2), min(h, y2)
            
            if x2 <= x1 or y2 <= y1:
                continue
                
            # Cắt vùng ảnh chứa chữ
            crop_img = img[y1:y2, x1:x2]
            
            try:
                # Chuyển đổi sang chuẩn của PIL cho VietOCR
                pil_img = Image.fromarray(cv2.cvtColor(crop_img, cv2.COLOR_BGR2RGB))
                # Predict text
                text, conf = vietocr.predict(pil_img, return_prob=True)
                
                if text.strip():
                    offset_x, offset_y = bbox_offset
                    blocks.append({
                        "text": text,
                        "confidence": float(conf),
                        "bbox": {
                            "x1": float(x1 / bbox_scale + offset_x),
                            "y1": float(y1 / bbox_scale + offset_y),
                            "x2": float(x2 / bbox_scale + offset_x),
                            "y2": float(y2 / bbox_scale + offset_y),
                        }
                    })
            except Exception as e:
                logger.error(f"VietOCR failed on crop [{x1}:{x2}, {y1}:{y2}]: {e}")
                continue

    elapsed_ms = (time.time() - start) * 1000
    return blocks, elapsed_ms


def run_ocr_on_image(
    image_data: bytes,
    use_gpu: bool = False,
    lang: str = "vi",
) -> Tuple[List[dict], float]:
    """
    Chạy OCR trên toàn ảnh: PaddleOCR cắt khung, VietOCR đọc chữ.
    Returns: (list of text blocks, processing_time_ms)
    """
    img = preprocess_image(image_data)
    return _run_ocr_on_cv_image(img, use_gpu=use_gpu, lang=lang)


def run_cccd_fast_ocr(
    image_data: bytes,
    use_gpu: bool = False,
    lang: str = "vi",
) -> Tuple[List[dict], float]:
    """
    OCR nhanh cho mặt trước CCCD.

    Thay vì detect toàn ảnh, chỉ lấy vùng thân thông tin chứa số CCCD, họ tên,
    ngày sinh, giới tính, quê quán và nơi thường trú. Vùng này loại bỏ phần
    header, ảnh chân dung và QR để giảm số box nhiễu trên CPU.
    """
    img = preprocess_image(image_data)
    h, w = img.shape[:2]

    # ROI tương đối theo layout CCCD gắn chip mặt trước. Cố tình lấy dư một chút
    # để chịu được ảnh chụp hơi lệch/crop sát viền.
    x1 = int(w * 0.27)
    y1 = int(h * 0.39)
    x2 = int(w * 0.92)
    y2 = int(h * 0.98)
    roi = img[y1:y2, x1:x2]
    if roi.size == 0:
        logger.warning("CCCD fast ROI is empty, falling back to full image OCR")
        return run_ocr_on_image(image_data, use_gpu=use_gpu, lang=lang)

    roi, scale = _resize_for_cpu(roi, max_width=1000)
    return _run_ocr_on_cv_image(
        roi,
        use_gpu=use_gpu,
        lang=lang,
        bbox_offset=(x1, y1),
        bbox_scale=scale,
    )


def run_transcript_table_ocr(
    image_data: bytes,
    use_gpu: bool = False,
    lang: str = "vi",
    layout: str = "auto",
) -> Tuple[List[dict], float]:
    """
    OCR nhanh cho học bạ: chỉ lấy vùng bảng điểm.

    `layout=auto` xử lý ảnh hai trang mở ngang bằng cách lấy trang trái; với ảnh
    một trang thì lấy vùng bảng chính và bỏ phần nhận xét/chữ ký phía dưới.
    """
    img = preprocess_image(image_data)
    h, w = img.shape[:2]
    normalized_layout = (layout or "auto").lower()

    if normalized_layout == "full":
        roi = img
        x1 = y1 = 0
    elif normalized_layout == "left" or (normalized_layout == "auto" and w / max(h, 1) > 1.25):
        x1 = int(w * 0.01)
        y1 = int(h * 0.04)
        x2 = int(w * 0.55)
        y2 = int(h * 0.88)
        roi = img[y1:y2, x1:x2]
    else:
        x1 = int(w * 0.02)
        y1 = int(h * 0.08)
        x2 = int(w * 0.98)
        y2 = int(h * 0.78)
        roi = img[y1:y2, x1:x2]

    if roi.size == 0:
        logger.warning("Transcript ROI is empty, falling back to full image OCR")
        return run_ocr_on_image(image_data, use_gpu=use_gpu, lang=lang)

    roi, scale = _resize_for_cpu(roi, max_width=1200)
    return _run_ocr_on_cv_image(
        roi,
        use_gpu=use_gpu,
        lang=lang,
        bbox_offset=(x1, y1),
        bbox_scale=scale,
    )
