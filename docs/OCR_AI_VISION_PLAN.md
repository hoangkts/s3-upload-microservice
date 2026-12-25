# Kế hoạch OCR và AI Vision

Upload Service đang có OCR service riêng chạy FastAPI/PaddleOCR tại `ocr.example.com`. Hướng phát triển tiếp theo là biến OCR/AI Vision thành lớp xử lý tài liệu tuyển sinh dùng chung, phục vụ nhập học một cửa và giảm nhập liệu thủ công.

## Năng lực hiện có

- OCR raw cho ảnh/PDF.
- OCR CCCD.
- OCR document với phân loại tài liệu cơ bản.
- Batch OCR giới hạn số file.
- GPU được bật theo health public tại thời điểm kiểm tra.
- Upload Service có model `OcrResult` để lưu kết quả OCR.

## Giai đoạn phát triển

| Giai đoạn | Nội dung | Mục tiêu |
| --- | --- | --- |
| 1. Gia cố an toàn | Auth/rate limit cho OCR route, CORS chặt, audit, scope nhạy cảm | Không lộ dữ liệu cá nhân |
| 2. Async OCR | Queue job, webhook callback, retry, dashboard lỗi | Không block request, xử lý được tải lớn |
| 3. Hồ sơ nhập học | CCCD, học bạ, giấy báo, ảnh thẻ, minh chứng ưu tiên | Hoàn thiện hồ sơ một cửa |
| 4. AI Vision | Kiểm tra chất lượng ảnh, phát hiện thiếu trang, blur, crop, mặt/giấy tờ | Giảm hồ sơ lỗi |
| 5. Human review | Màn hình soát OCR, sửa field, lưu confidence và lịch sử | Dùng được trong nghiệp vụ thật |
| 6. Fraud/duplicate | Check trùng CCCD/file hash/ảnh, cảnh báo bất thường | Giảm gian lận và trùng hồ sơ |

## Luồng nhập học đề xuất

```mermaid
sequenceDiagram
  participant TS as Thi sinh
  participant Enroll as Ung dung nhap hoc
  participant Upload as Upload Service
  participant OCR as OCR/AI Vision
  participant Staff as Can bo mot cua

  TS->>Enroll: Tai CCCD/hoc ba/minh chung
  Enroll->>Upload: Presign + register file SENSITIVE
  Upload->>OCR: Tao OCR job
  OCR->>Upload: Luu OcrResult + confidence
  Upload-->>Enroll: Webhook ocr.completed
  Enroll->>Staff: Hien field can doi chieu
  Staff->>Enroll: Duyet/sua ket qua OCR
```

## Quy tắc dữ liệu OCR

- OCR result phải kế thừa visibility của file gốc.
- Field nhạy cảm như số CCCD, ngày sinh, địa chỉ, ảnh khuôn mặt cần masking theo vai trò.
- Không dùng OCR result để tự động duyệt hồ sơ nếu confidence thấp hoặc thiếu đối chứng.
- Mọi thay đổi field sau OCR phải lưu người sửa, thời gian, giá trị trước/sau.
- Model/training data dùng cho AI Vision phải ghi nguồn, phiên bản, ngày cập nhật và tiêu chí đánh giá.

