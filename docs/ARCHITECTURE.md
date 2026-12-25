# Kiến trúc Upload Service

Upload Service là nền tảng lưu trữ file dùng chung cho hệ sinh thái tuyển sinh số. Hệ thống tách trách nhiệm upload, metadata, token, onboarding, preview/download, OCR và AI Vision khỏi từng ứng dụng riêng lẻ để giảm trùng lặp, dễ kiểm soát quyền và bảo vệ dữ liệu nhạy cảm.

## Thành phần chính

| Thành phần | Vai trò |
| --- | --- |
| Fastify API | API upload, presign, metadata, token, onboarding, admin, OpenAPI |
| PostgreSQL/Prisma | Lưu metadata file, token, onboarding request, folder policy, OCR result |
| Redis/BullMQ | Queue xử lý file, purge trash, nhắc token hết hạn |
| S3-compatible storage | Lưu file gốc và variant |
| Sharp | Tạo preview/compressed cho ảnh |
| OCR service | FastAPI/PaddleOCR xử lý CCCD, học bạ, giấy tờ tuyển sinh |
| Caddy/Nginx | Reverse proxy, TLS, domain public |
| SDK/Postman/OpenAPI | Bộ tích hợp cho các ứng dụng khác |

## Luồng upload chuẩn

```mermaid
sequenceDiagram
  participant App as Ung dung tich hop
  participant Upload as Upload Service
  participant S3 as S3 Storage
  participant DB as PostgreSQL
  participant Worker as File Worker

  App->>Upload: POST /v1/files/presign-upload
  Upload-->>App: uploadUrl, objectKey, expiresInSeconds
  App->>S3: Upload file truc tiep
  App->>Upload: POST /v1/files/register-upload
  Upload->>DB: Tao FileAsset metadata
  Upload->>Worker: Queue tao preview/compressed neu la anh
  Worker->>S3: Doc file goc, ghi preview/compressed
  Worker->>DB: File READY + variants
```

`POST /v1/files/upload` van la luong direct multipart cho file nho/vua. Voi anh/file nang khoang 80MB, luong presigned phu hop hon vi binary di truc tiep len S3-compatible storage; `register-upload` co the tra `PROCESSING` trong luc worker tao variant nen.

## Vai trò trong tuyển sinh số

- Eflyer/ArtExam: lưu minh chứng, giấy tờ, biên lai, tài liệu hồ sơ.
- DauAff Server: adapter upload tập trung và metadata file chung.
- ZaloCRM/CRM: lưu tài liệu tư vấn, minh chứng liên hệ, file chiến dịch.
- Ứng dụng nhập học tương lai: hồ sơ một cửa, OCR giấy tờ, đối chứng bản gốc, giấy báo nhập học.
- Accounting: biên lai, chứng từ, hóa đơn, tài liệu đối soát.
- Chatbot AI: kho tài liệu tri thức, upload tài liệu RAG có kiểm duyệt.
- DauSSO/Catalog: dùng định danh và danh mục để chuẩn hóa owner, folderPath, sourceService.

## Nguyên tắc kiến trúc

- Một token/service/environment, cấp quyền tối thiểu.
- File luôn có `sourceService`, `folderPath`, `visibility`, metadata và owner.
- Ứng dụng không tự lưu file nhạy cảm lâu dài nếu đã chuyển sang Upload Service.
- OCR/AI Vision phải chạy theo job có audit, confidence và khả năng review thủ công.
- OpenAPI là contract chính cho app tích hợp.
