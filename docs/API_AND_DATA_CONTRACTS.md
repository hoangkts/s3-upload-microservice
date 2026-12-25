# API và hợp đồng dữ liệu Upload Service

## Nhóm API chính

| Nhóm | Endpoint tiêu biểu | Quyền | Ghi chú |
| --- | --- | --- | --- |
| Token | `/v1/tokens`, `/v1/tokens/{id}/rotate`, `/v1/tokens/refresh` | `tokens:read`, `tokens:write` | Quản lý token tĩnh/refreshable |
| Onboarding | `/v1/onboarding-requests`, approve/reject | Public request, admin approve | Dev gửi yêu cầu, admin duyệt và sinh token |
| Upload trực tiếp | `/v1/files/upload` | `upload:write` | Multipart qua API |
| Presigned upload | `/v1/files/presign-upload`, `/v1/files/register-upload` | `upload:write` | App upload trực tiếp lên S3 rồi register |
| File listing | `/v1/files` | `file:read` | Tìm kiếm, filter, sort, folder |
| File detail | `/v1/files/{id}` | `file:read` | Trả metadata và variant |
| Signed URL | `/v1/files/{id}/preview-url`, `/download-url` | `file:read` | URL có TTL |
| File action | move, rename, tags, trash, restore, delete | `upload:write`, `file:delete` | Quản trị vòng đời file |
| Public file | `/public/files/{id}/preview`, `/download` | Public với file PUBLIC | Redirect đến signed URL |
| OCR | `/files/{id}/ocr` | Cần gia cố auth | Chạy OCR file đã lưu |
| Docs | `/docs`, `/openapi.json`, `/integration` | Public | Tài liệu tích hợp |

## Quyết định chọn luồng upload

Các API upload hiện tại không bị thay đổi hành vi hay contract. Dev chỉ cần chọn luồng phù hợp với kích thước file và môi trường upload.

| Nhu cầu | Luồng nên dùng | Lý do |
| --- | --- | --- |
| File nhỏ/vừa từ backend nội bộ | `POST /v1/files/upload` | Đơn giản, một request multipart, phù hợp tool nội bộ |
| Ảnh/file nặng, khoảng 80MB | Presigned: `presign-upload` -> `PUT uploadUrl` -> `register-upload` | Binary đi trực tiếp lên S3-compatible storage, giảm tải API server |
| Frontend web/mobile upload | Presigned qua backend/BFF giữ token | Không đưa token service ra public frontend, ít nghẽn API |
| Cần preview/compressed ảnh | Presigned hoặc direct đều hỗ trợ | Với presigned, variant ảnh chạy nền qua Redis/BullMQ worker sau `register-upload` |

Với presigned upload, `register-upload` có thể trả `status=PROCESSING` cho ảnh. App vẫn nhận được `file.id` để lưu quan hệ nghiệp vụ ngay; nếu cần variant preview đã sinh xong thì poll `GET /v1/files/{id}` hoặc retry `GET /v1/files/{id}/preview-url` đến khi `status=READY` hoặc có `PREVIEW`.

## Dữ liệu lõi

| Model | Vai trò |
| --- | --- |
| `FileAsset` | Metadata file gốc: tên, MIME, size, checksum, owner, sourceService, folderPath, visibility, status |
| `FileVariant` | Preview/compressed/object key phụ |
| `FolderPolicy` | Quyền đọc/quản lý theo folderPath/sourceService |
| `ApiToken` | Token API đã hash, scope, TTL, serviceSlug, environment |
| `RefreshToken` | Refresh token family cho chế độ refreshable |
| `OnboardingRequest` | Yêu cầu cấp token từ dev/app |
| `OcrResult` | Kết quả OCR, confidence, raw text, structured fields |
| `SmtpSettings` | Cấu hình email vận hành, phải mã hóa secret |

## Visibility

| Visibility | Ý nghĩa | Chính sách đề xuất |
| --- | --- | --- |
| `PRIVATE` | File hồ sơ, minh chứng thông thường | Chỉ app owner/folder policy đọc |
| `PUBLIC` | File công khai như brochure, banner | Cho public preview/download có TTL |
| `INTERNAL` | File nội bộ trường | Chỉ staff/system token |
| `SENSITIVE` | CCCD, học bạ, giấy tờ nhập học, tài chính | Cần `file:read:sensitive`, audit, TTL ngắn |

## Scope

| Scope | Nên cấp cho |
| --- | --- |
| `upload:write` | Backend ứng dụng có nhu cầu upload/register file |
| `file:read` | Backend cần đọc metadata/preview/download |
| `file:delete` | Ứng dụng quản trị có quyền xóa/trash/restore |
| `file:read:sensitive` | Dịch vụ nhập học, OCR, cán bộ được phân quyền |
| `tokens:read` | Admin/ops xem token metadata |
| `tokens:write` | Admin/ops cấp, rotate, revoke token |

## API có thể cung cấp thêm cho hệ sinh thái

| API đề xuất | Trạng thái | Giá trị |
| --- | --- | --- |
| Webhook `file.ready`, `ocr.completed`, `ocr.failed` | Đang thực hiện | App không phải polling |
| Job OCR async `/v1/files/{id}/ocr-jobs` | Đang thực hiện | Tách OCR khỏi request sync |
| Batch presign/register | Đang thực hiện | Tối ưu upload nhiều giấy tờ nhập học |
| File relation API | Đề xuất | Gắn file với `candidateId`, `applicationId`, `paymentId`, `admissionId` |
| Retention policy API | Đề xuất | Xóa/ẩn/masking theo loại hồ sơ |
| Virus scan status | Đề xuất | Bảo vệ file từ thí sinh trước khi staff mở |
