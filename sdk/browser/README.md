# Upload Service Browser SDK

Browser-focused wrapper around the generated TypeScript SDK.

## Highlights

- Better frontend-facing error handling via `UploadServiceBrowserError`
- `uploadFile(file, options)` helper for direct multipart upload
- `uploadWithPresignedUrl(file, options)` helper for the full presigned flow
- Built-in retry when `register-upload` briefly returns `Uploaded object not found`
- Browser SHA-256 helper via `computeSha256Hex()`

## Choosing an upload helper

`uploadFile()` calls `POST /v1/files/upload` and sends the binary through the Upload Service API. It is fine for smaller internal uploads.

`uploadWithPresignedUrl()` is recommended for browser/mobile uploads and heavy images or documents around 80 MB. It creates a presigned URL, uploads the binary directly to S3-compatible storage, then calls `register-upload`. For images, the returned file can be `PROCESSING` while the background worker creates preview/compressed variants.

## Usage

```ts
import { UploadServiceBrowserClient } from "./index";

const client = new UploadServiceBrowserClient({
  baseUrl: "http://localhost:4000",
  token: () => localStorage.getItem("upload-token") ?? undefined
});

const avatar = document.querySelector<HTMLInputElement>("#avatar")?.files?.[0];

if (avatar) {
  const uploaded = await client.uploadFile(avatar, {
    folder: "avatars",
    sourceService: "web-app",
    compressImage: true
  });

  const preview = await client.getFilePreviewUrl({ id: uploaded.id });
  console.log(preview.url);
}
```

```ts
const result = await client.uploadWithPresignedUrl(file, {
  folder: "docs/invoices",
  sourceService: "web-app",
  compressImage: false,
  tags: ["invoice", "2026"],
  visibility: "PRIVATE",
  registerRetryCount: 3,
  registerRetryDelayMs: 350
});

console.log(result.file.id, result.presigned.objectKey, result.checksumSha256);
```
