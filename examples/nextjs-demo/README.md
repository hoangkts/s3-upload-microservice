# Next.js Demo

Demo frontend cho `upload-service`, su dung browser SDK trong repo nay.

## Tinh nang

- Upload anh/file bang direct API hoac presigned URL
- Preview anh local truoc khi upload
- Lay preview URL va download URL sau khi upload thanh cong
- Hien loi API da duoc chuan hoa de de render tren UI
- Co landing page giai thich vai tro cua upload service trong kien truc microservice
- Ho tro `visibility`, `tags`, `folderPath` ngay tren giao dien demo

## Chay demo

1. Tao file `.env.local` tu `.env.example`
2. Dien:

```bash
NEXT_PUBLIC_UPLOAD_SERVICE_BASE_URL=http://localhost:4000
NEXT_PUBLIC_UPLOAD_SERVICE_TOKEN=your-api-token
```

3. Cai dependency:

```bash
npm install
```

4. Chay app:

```bash
npm run dev
```

Demo se mo tren `http://localhost:3001`.

## Demo token nhanh

Frontend public khong nen nhung bootstrap token. Neu can tao hoac rotate token demo nhanh, chay tu root repo:

```bash
export UPLOAD_SERVICE_ADMIN_TOKEN=your-bootstrap-or-admin-token
export UPLOAD_SERVICE_BASE_URL=https://upload.example.com
npm run demo-token:upsert -- --name upload-demo-web --days 3
```

Hoac rotate token hien co:

```bash
npm run demo-token:rotate -- --name upload-demo-web --days 3
```

Script se in ra token moi cung 2 dong env de paste nhanh vao demo.
