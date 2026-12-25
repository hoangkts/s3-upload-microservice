# Integration Onboarding Playbook

Tai lieu nay dung de cap token va onboarding cac ung dung trong he sinh thai vao `upload-service` mot cach thong nhat.

## 1. Nguyen tac van hanh

- Moi ung dung mot token rieng.
- Moi moi truong mot token rieng.
- Frontend public khong nhung token microservice truc tiep.
- Token chi cap dung scope toi thieu can thiet.
- `PRIVATE` la visibility mac dinh, chi mo `PUBLIC` khi that su can.
- `folderPath` va `sourceService` phai duoc chot ngay tu luc onboarding.

## 2. Quy trinh cap token

1. Team ung dung gui phieu yeu cau onboarding.
2. Team van hanh xac nhan:
   - app name
   - owner/contact
   - moi truong
   - loai tich hop: backend/BFF hay frontend public
   - scope can dung
   - folderPath se su dung
   - visibility mac dinh
3. Team van hanh tao token scope toi thieu.
4. Team van hanh gui integration kit cho dev qua kenh an toan.
5. Dev dua token vao secret/env va tich hop.
6. Team van hanh verify upload, preview/download, va `lastUsedAt`.
7. Dat lich rotate dinh ky hoac dat `expiresAt`.

## 3. Phieu yeu cau cap token

Copy mau nay cho team ung dung dien:

```md
# Upload Service Access Request

## Thong tin chung
- App name:
- Team / owner:
- Tech lead:
- Slack / email:

## Moi truong
- Environment: dev / staging / prod
- Domain (neu co frontend):
- Kieu tich hop: backend | BFF | frontend public | worker | cron

## Nhu cau API
- Can upload file: yes / no
- Can xem metadata: yes / no
- Can lay preview/download URL: yes / no
- Can xoa file: yes / no
- Can doc file nhay cam: yes / no
- Can quan ly token: yes / no

## Quy uoc luu tru
- sourceService de xuat:
- folderPath mac dinh:
- folderPath bo sung (neu co):
- visibility mac dinh: PRIVATE / PUBLIC / INTERNAL / SENSITIVE
- Co dung presigned upload khong: yes / no

## Ghi chu nghiep vu
- Loai file chinh:
- Gioi han kich thuoc du kien:
- File co chua du lieu nhay cam khong:
- Can OCR / ma hoa / duplicate detection sau nay khong:
```

## 4. Mapping scope de cap token

Cap theo bang nay:

- `upload:write`
  - duoc upload file, presign upload, register upload
- `file:read`
  - duoc doc metadata, lay preview/download URL cho file thong thuong
- `file:delete`
  - duoc trash/delete file
- `file:read:sensitive`
  - duoc doc file `SENSITIVE` khi policy cho phep
- `tokens:read`
  - chi cap cho service quan tri noi bo
- `tokens:write`
  - chi cap cho admin tool hoac van hanh

Preset goi y:

- App backend thong thuong:
  - `upload:write`, `file:read`
- App backend can xoa:
  - `upload:write`, `file:read`, `file:delete`
- Worker OCR/noi bo:
  - `upload:write`, `file:read`, `file:read:sensitive`
- Admin tool:
  - `tokens:read`, `tokens:write`, va them cac scope file neu can

## 5. Quy uoc dat ten

### Token name

Format:

```text
<service>-<env>[-<purpose>]
```

Vi du:

- `cms-prod`
- `portal-staging`
- `lms-prod-avatar`
- `ocr-worker-prod`
- `admin-console-prod`

### sourceService

Format:

```text
<service-slug>
```

Quy uoc:

- khong dua env vao `sourceService`
- giu on dinh theo ten ung dung/nghiep vu
- chi dung chu thuong, so, dau `-`

Vi du:

- `cms`
- `portal`
- `lms`
- `ocr-worker`
- `admin-console`

### folderPath

Format:

```text
<service>/<domain>[/<subdomain>]
```

Vi du:

- `cms/articles`
- `cms/banners`
- `portal/avatars`
- `portal/submissions`
- `lms/assignments`
- `lms/submissions`
- `hr/contracts`
- `admin/audit-exports`

Khuyen nghi:

- tach theo domain nghiep vu, khong tao folder qua chung chung nhu `uploads` hay `files`
- neu can policy rieng, tach folder som, vi du `hr/contracts` va `hr/private-docs`
- khong dua ngay thang vao `folderPath` logic; objectKey vat ly da tu quan ly

## 6. Mau integration kit gui cho dev

Gui cho dev qua kenh an toan:

```md
# Upload Service Integration Kit

- App: cms
- Environment: prod
- Base URL: https://upload.example.com
- API token: upl_xxx.yyy
- sourceService: cms
- folderPath mac dinh: cms/articles
- visibility mac dinh: PRIVATE
- scope duoc cap:
  - upload:write
  - file:read

## Tai lieu
- Swagger: https://upload.example.com/docs
- Integration docs: https://upload.example.com/integration
- Demo sandbox: https://upload-demo.example.com

## Quy tac tich hop
- Khong nhung token nay vao frontend public.
- Neu la frontend web, hay di qua BFF/server route cua chinh app.
- Dung `PRIVATE` mac dinh, chi dung `PUBLIC` neu asset can public that su.
- Luon gui `sourceService`, `folderPath`, `visibility`, `tags` khi upload.
```

## 7. Checklist cho dev

Dev can tu check cac muc sau truoc khi merge:

### Chon direct hay presigned

| Tinh huong | Nen chon | Ghi chu |
| --- | --- | --- |
| Upload tu backend va file nho/vua | Direct multipart `POST /v1/files/upload` | API hien tai khong doi; phu hop tool noi bo va test nhanh |
| Upload anh/file nang, khoang 80MB | Presigned upload | Giam tai API server vi binary di thang len S3 |
| Upload tu browser/mobile | Presigned qua backend/BFF | Backend/BFF giu token Upload Service, frontend chi nhan `uploadUrl` ngan han |
| Can preview/compressed anh | Direct hoac presigned | Voi presigned, `register-upload` co the tra `PROCESSING`; worker nen se tao variant sau |

Sau `register-upload`, app co the luu `file.id` vao nghiep vu ngay. Neu UI can preview da sinh xong, hay poll `GET /v1/files/{id}` hoac retry `GET /v1/files/{id}/preview-url`.

```md
- [ ] Da luu token vao env/secret manager, khong hardcode trong source
- [ ] Da cau hinh `UPLOAD_SERVICE_BASE_URL`
- [ ] Da cau hinh `UPLOAD_SERVICE_TOKEN`
- [ ] Da dung dung `sourceService`
- [ ] Da dung dung `folderPath`
- [ ] Da dung `PRIVATE` lam mac dinh
- [ ] Da chon direct hay presigned phu hop
- [ ] Neu file nang/browser upload, da dung presigned upload qua backend/BFF
- [ ] Neu dung presigned cho anh, da xu ly trang thai `PROCESSING` va poll/retry preview khi can
- [ ] Da xu ly loi upload/preview/download ro rang
- [ ] Da test voi file anh va file tai lieu
- [ ] Da test ten file co dau/tieng Viet
- [ ] Da test token het han hoac token bi revoke
- [ ] Da confirm frontend public khong lo token microservice
```

## 8. Checklist cho team van hanh

```md
- [ ] Da nhan du phieu onboarding
- [ ] Da xac nhan owner va tech lead
- [ ] Da xac nhan scope toi thieu
- [ ] Da xac nhan `sourceService`
- [ ] Da xac nhan `folderPath`
- [ ] Da xac nhan visibility mac dinh
- [ ] Da tao token dung ten quy uoc
- [ ] Da dat `expiresAt` hoac lich rotate
- [ ] Da gui integration kit qua kenh an toan
- [ ] Da verify `lastUsedAt` sau khi app go-live
- [ ] Da co ke hoach revoke khi app ngung dung
```

## 9. Chinh sach front-end vs backend

- Backend/BFF:
  - duoc dung token microservice truc tiep
- Frontend public:
  - khong duoc nhung token microservice vao bundle
  - frontend nen goi BFF/server route cua chinh app
  - BFF moi la noi giu token va goi sang upload-service

## 10. Chu ky rotate token

Khuyen nghi:

- `dev`: 30-90 ngay
- `staging`: 60-90 ngay
- `prod`: 90-180 ngay

Bat buoc rotate ngay neu:

- nghi lo token
- doi owner/team
- app ngung su dung
- token bi cap scope vuot nhu cau

## 11. Mau message revoke / rotate

### Rotate

```md
Upload token cua app `<service>-<env>` se duoc rotate vao `<date>`.

Vui long cap nhat secret:
- UPLOAD_SERVICE_TOKEN=<new-token>

Han chot cap nhat:
- <deadline>

Tai lieu:
- https://upload.example.com/docs
```

### Revoke

```md
Token `<service>-<env>` da bi revoke.

Ly do:
- <reason>

Neu app van can truy cap upload-service, vui long gui lai phieu yeu cau onboarding de cap token moi.
```
