# Bảo mật và vận hành Upload Service

## Trạng thái public đã kiểm tra

| Endpoint | Kết quả |
| --- | --- |
| `https://upload.example.com/health` | OK |
| `https://upload.example.com/docs` | Trả 200 |
| `https://upload.example.com/integration` | Trả 200 |
| `https://upload.example.com/integration/onboarding` | Trả 200 |
| `https://ocr.example.com/health` | OK, engine PaddleOCR, GPU enabled |

Không ghi thông tin đăng nhập VPS, token, password, S3 credential hoặc SMTP secret vào tài liệu này.

## Runbook vận hành

| Công việc | Tần suất | Ghi chú |
| --- | --- | --- |
| Kiểm tra health Upload/OCR | Hằng ngày | Theo dõi uptime và latency |
| Kiểm tra DB backup | Hằng ngày | Cần lưu ngoài VPS và test restore |
| Kiểm tra S3/object backup | Hằng ngày | File gốc quan trọng hơn preview |
| Kiểm tra queue lỗi | Hằng ngày | File PROCESSING lâu, OCR failed |
| Rotate token | 60-180 ngày | Tùy môi trường, ưu tiên refreshable token |
| Purge trash | Theo retention | Không xóa file nhạy cảm nếu chưa đủ audit |
| Restore drill | Hằng tháng | Chọn mẫu DB + object file |

## Rủi ro cần ưu tiên

1. Endpoint OCR từ source hiện cần rà lại auth/scope trước khi cho xử lý dữ liệu nhạy cảm production.
2. OCR service public cần CORS/rate limit chặt hơn nếu mở ngoài Internet.
3. OCR client nên cấu hình bằng env thay vì hard-code localhost.
4. Cần chiến lược backup đồng thời PostgreSQL và S3/object storage; chỉ backup DB là chưa đủ.
5. Cần virus scan/file allowlist trước khi staff mở file từ thí sinh.
6. Cần audit signed URL, đọc file nhạy cảm, OCR result và hành động xóa/restore.

## Đề xuất bảo vệ dữ liệu

- Dùng token riêng cho từng app: `eflyer-prod`, `artexam-prod`, `enrollment-prod`, `ocr-worker-prod`.
- FolderPath chuẩn: `eflyer/documents`, `artexam/receipts`, `enrollment/cccd`, `enrollment/transcripts`, `chatbot/knowledge`.
- File hồ sơ cá nhân mặc định `PRIVATE`, giấy tờ định danh/học bạ/tài chính mặc định `SENSITIVE`.
- Signed URL cho file nhạy cảm dùng TTL ngắn và không cache public.
- Admin portal nên đưa về DauSSO/SSO hoặc ít nhất bắt buộc MFA/VPN trong giai đoạn sau.

