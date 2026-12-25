# Upload Service TypeScript SDK

Generated from `openapi/upload-service.openapi.json`.

## Regenerate

```bash
npm run sdk:sync
```

## Usage

```ts
import { UploadServiceClient } from "./index";

const client = new UploadServiceClient({
  baseUrl: "http://localhost:4000",
  token: process.env.UPLOAD_SERVICE_TOKEN
});

const presigned = await client.createPresignedUpload({
  filename: "invoice-2026-04.pdf",
  contentType: "application/pdf",
  folder: "docs/invoices"
});

const metadata = await client.registerUploadedObject({
  objectKey: presigned.objectKey,
  originalFilename: "invoice-2026-04.pdf",
  mimeType: "application/pdf",
  checksumSha256: "e4f5d8769e5a9b51a0f620f28d7cc6f3b3fbe6b69ef0b9a01b4ef9fa1f7fe3b4",
  sourceService: "billing-service",
  compressImage: false
});

const formData = new FormData();
formData.append("file", new Blob(["hello"], { type: "text/plain" }), "hello.txt");
formData.append("folder", "docs");
await client.uploadFile(formData);
```
