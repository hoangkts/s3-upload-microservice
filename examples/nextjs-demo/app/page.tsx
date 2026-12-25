"use client";

import { startTransition, useDeferredValue, useState } from "react";

import {
  UploadServiceBrowserClient,
  UploadServiceBrowserError,
  type BrowserUploadResult,
  type UploadFileResponse
} from "../lib/upload-service";

type UploadMode = "direct" | "presigned";

type UploadOutcome =
  | {
      kind: "direct";
      file: UploadFileResponse;
      checksumSha256?: string;
    }
  | {
      kind: "presigned";
      file: BrowserUploadResult["file"];
      presigned: BrowserUploadResult["presigned"];
      checksumSha256: string;
    };

type ErrorState = {
  message: string;
  status: number | null;
  body: unknown;
};

type SnippetTab = "frontend" | "backend" | "server";

type SnippetDefinition = {
  id: string;
  title: string;
  description: string;
  code: string;
};

const initialBaseUrl = process.env.NEXT_PUBLIC_UPLOAD_SERVICE_BASE_URL ?? "http://localhost:4000";
const initialToken = process.env.NEXT_PUBLIC_UPLOAD_SERVICE_TOKEN ?? "";

export default function DemoPage() {
  const [baseUrl, setBaseUrl] = useState(initialBaseUrl);
  const [token, setToken] = useState(initialToken);
  const [folder, setFolder] = useState("demo/gallery");
  const [sourceService, setSourceService] = useState("upload-demo");
  const [visibility, setVisibility] = useState<"PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE">("PRIVATE");
  const [tags, setTags] = useState("demo,frontend");
  const [compressImage, setCompressImage] = useState(true);
  const [mode, setMode] = useState<UploadMode>("direct");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewSource, setPreviewSource] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<UploadOutcome | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<ErrorState | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [snippetTab, setSnippetTab] = useState<SnippetTab>("frontend");
  const [selectedSnippetIds, setSelectedSnippetIds] = useState<Record<SnippetTab, string>>({
    frontend: "frontend-react-sdk",
    backend: "backend-php-curl",
    server: "server-curl-direct"
  });

  const deferredUploaded = useDeferredValue(uploaded);
  const normalizedBaseUrl = baseUrl.replace(/\/$/, "");
  const docsUrl = `${normalizedBaseUrl}/docs`;
  const openApiUrl = `${normalizedBaseUrl}/openapi.json`;
  const integrationUrl = `${normalizedBaseUrl}/integration`;
  const normalizedTags = parseTags(tags);
  const tagsJson = JSON.stringify(normalizedTags);
  const visibilityJson = JSON.stringify(visibility);
  const folderJson = JSON.stringify(folder);
  const sourceServiceJson = JSON.stringify(sourceService);
  const snippetToken = "<YOUR_UPLOAD_TOKEN>";
  const snippetFilename = "tai-lieu-mau.pdf";
  const curlSnippet = [
    `curl -X POST ${normalizedBaseUrl}/v1/files/upload \\`,
    `  -H "Authorization: Bearer ${snippetToken}" \\`,
    `  -F "file=@./${snippetFilename}" \\`,
    `  -F "folder=${folder}" \\`,
    `  -F "sourceService=${sourceService}" \\`,
    `  -F "visibility=${visibility}" \\`,
    `  -F "tags=${normalizedTags.join(",")}" \\`,
    `  -F "compressImage=${String(compressImage)}"`
  ].join("\n");
  const fetchSnippet = [
    "const presigned = await fetch(",
    `  "${normalizedBaseUrl}/v1/files/presign-upload",`,
    "  {",
    '    method: "POST",',
    "    headers: {",
    `      Authorization: "Bearer ${snippetToken}",`,
    '      "Content-Type": "application/json"',
    "    },",
    "    body: JSON.stringify({",
    `      filename: file.name,`,
    `      contentType: file.type || "application/octet-stream",`,
    `      folder: ${folderJson},`,
    `      tags: ${tagsJson},`,
    `      visibility: ${visibilityJson}`,
    "    })",
    "  }",
    ").then((response) => response.json());",
    "",
    "await fetch(presigned.uploadUrl, {",
    '  method: "PUT",',
    '  headers: { "Content-Type": file.type || "application/octet-stream" },',
    "  body: await file.arrayBuffer()",
    "});",
    "",
    "const registered = await fetch(",
    `  "${normalizedBaseUrl}/v1/files/register-upload",`,
    "  {",
    '    method: "POST",',
    "    headers: {",
    `      Authorization: "Bearer ${snippetToken}",`,
    '      "Content-Type": "application/json"',
    "    },",
    "    body: JSON.stringify({",
    "      objectKey: presigned.objectKey,",
    "      originalFilename: file.name,",
    `      folderPath: ${folderJson},`,
    `      tags: ${tagsJson},`,
    "      mimeType: file.type || 'application/octet-stream',",
    "      checksumSha256: '<SHA256_HEX>',",
    `      sourceService: ${sourceServiceJson},`,
    `      compressImage: ${String(compressImage)},`,
    `      visibility: ${visibilityJson}`,
    "    })",
    "  }",
    ").then((response) => response.json());"
  ].join("\n");
  const reactSnippet = [
    'const client = new UploadServiceBrowserClient({',
    `  baseUrl: ${JSON.stringify(normalizedBaseUrl)},`,
    `  token: () => ${JSON.stringify(snippetToken)}`,
    "});",
    "",
    "const result = await client.uploadFile(file, {",
    `  folder: ${folderJson},`,
    `  sourceService: ${sourceServiceJson},`,
    `  visibility: ${visibilityJson},`,
    `  tags: ${tagsJson},`,
    `  compressImage: ${String(compressImage)}`,
    "});",
    "",
    "const preview = await client.getFilePreviewUrl({ id: result.id });"
  ].join("\n");
  const nextSnippet = [
    "import { UploadServiceClient } from \"@/sdk/upload-service\";",
    "",
    "export async function uploadFromRoute(fileFormData: FormData) {",
    "  const client = new UploadServiceClient({",
    `    baseUrl: ${JSON.stringify(normalizedBaseUrl)},`,
    "    token: process.env.UPLOAD_SERVICE_TOKEN",
    "  });",
    "",
    "  return client.uploadFile(fileFormData);",
    "}",
    "",
    "// env",
    `// UPLOAD_SERVICE_BASE_URL=${normalizedBaseUrl}`,
    `// UPLOAD_SERVICE_TOKEN=${snippetToken}`
  ].join("\n");
  const reactEnvSnippet = [
    "# .env",
    `VITE_UPLOAD_SERVICE_BASE_URL=${normalizedBaseUrl}`,
    "",
    "// config/upload.ts",
    "export const uploadConfig = {",
    "  baseUrl: import.meta.env.VITE_UPLOAD_SERVICE_BASE_URL,",
    `  tokenStorageKey: "upload-demo-token"`,
    "};"
  ].join("\n");
  const nextEnvSnippet = [
    "# .env.local",
    `UPLOAD_SERVICE_BASE_URL=${normalizedBaseUrl}`,
    `UPLOAD_SERVICE_TOKEN=${snippetToken}`,
    "",
    "// app/api/upload/route.ts",
    "const baseUrl = process.env.UPLOAD_SERVICE_BASE_URL!;",
    "const token = process.env.UPLOAD_SERVICE_TOKEN!;"
  ].join("\n");
  const laravelEnvSnippet = [
    "# .env",
    `UPLOAD_SERVICE_BASE_URL=${normalizedBaseUrl}`,
    `UPLOAD_SERVICE_TOKEN=${snippetToken}`,
    "",
    "// config/services.php",
    "'upload_service' => [",
    "    'base_url' => env('UPLOAD_SERVICE_BASE_URL'),",
    "    'token' => env('UPLOAD_SERVICE_TOKEN'),",
    "],"
  ].join("\n");
  const nestEnvSnippet = [
    "# .env",
    `UPLOAD_SERVICE_BASE_URL=${normalizedBaseUrl}`,
    `UPLOAD_SERVICE_TOKEN=${snippetToken}`,
    "",
    "// upload.config.ts",
    "export default () => ({",
    "  uploadService: {",
    "    baseUrl: process.env.UPLOAD_SERVICE_BASE_URL,",
    "    token: process.env.UPLOAD_SERVICE_TOKEN,",
    "  }",
    "});"
  ].join("\n");
  const phpEnvSnippet = [
    "# .env",
    `UPLOAD_SERVICE_BASE_URL=${normalizedBaseUrl}`,
    `UPLOAD_SERVICE_TOKEN=${snippetToken}`,
    "",
    "<?php",
    "$config = [",
    "    'base_url' => getenv('UPLOAD_SERVICE_BASE_URL'),",
    "    'token' => getenv('UPLOAD_SERVICE_TOKEN'),",
    "];"
  ].join("\n");
  const expressEnvSnippet = [
    "# .env",
    `UPLOAD_SERVICE_BASE_URL=${normalizedBaseUrl}`,
    `UPLOAD_SERVICE_TOKEN=${snippetToken}`,
    "",
    "// config/upload.js",
    "export const uploadConfig = {",
    "  baseUrl: process.env.UPLOAD_SERVICE_BASE_URL,",
    "  token: process.env.UPLOAD_SERVICE_TOKEN",
    "};"
  ].join("\n");
  const fastifyEnvSnippet = [
    "# .env",
    `UPLOAD_SERVICE_BASE_URL=${normalizedBaseUrl}`,
    `UPLOAD_SERVICE_TOKEN=${snippetToken}`,
    "",
    "// src/config/upload.ts",
    "export const uploadConfig = {",
    "  baseUrl: process.env.UPLOAD_SERVICE_BASE_URL ?? '',",
    "  token: process.env.UPLOAD_SERVICE_TOKEN ?? ''",
    "};"
  ].join("\n");
  const aspNetEnvSnippet = [
    "{",
    '  "UploadService": {',
    `    "BaseUrl": "${normalizedBaseUrl}",`,
    `    "Token": "${snippetToken}"`,
    "  }",
    "}",
    "",
    "// appsettings.Production.json hoac Secret Manager"
  ].join("\n");
  const phpCurlSnippet = [
    "<?php",
    "$endpoint = getenv('UPLOAD_SERVICE_BASE_URL') . '/v1/files/upload';",
    "$token = getenv('UPLOAD_SERVICE_TOKEN');",
    "",
    "$file = new CURLFile(__DIR__ . '/tai-lieu-mau.pdf', 'application/pdf', 'tai-lieu-mau.pdf');",
    "$payload = [",
    "    'file' => $file,",
    `    'folder' => ${folderJson},`,
    `    'sourceService' => ${sourceServiceJson},`,
    `    'visibility' => ${visibilityJson},`,
    `    'tags' => ${JSON.stringify(normalizedTags.join(","))},`,
    `    'compressImage' => ${JSON.stringify(String(compressImage))},`,
    "];",
    "",
    "$ch = curl_init($endpoint);",
    "curl_setopt_array($ch, [",
    "    CURLOPT_POST => true,",
    "    CURLOPT_RETURNTRANSFER => true,",
    "    CURLOPT_HTTPHEADER => [\"Authorization: Bearer {$token}\"],",
    "    CURLOPT_POSTFIELDS => $payload,",
    "]);",
    "",
    "$response = curl_exec($ch);",
    "$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);",
    "curl_close($ch);"
  ].join("\n");
  const phpGuzzleSnippet = [
    "<?php",
    "use GuzzleHttp\\Client;",
    "",
    "$client = new Client([",
    `    'base_uri' => ${JSON.stringify(normalizedBaseUrl)},`,
    "    'headers' => [",
    `        'Authorization' => 'Bearer ${snippetToken}',`,
    "    ],",
    "]);",
    "",
    "$response = $client->post('/v1/files/upload', [",
    "    'multipart' => [",
    "        ['name' => 'file', 'contents' => fopen(__DIR__ . '/tai-lieu-mau.pdf', 'r'), 'filename' => 'tai-lieu-mau.pdf'],",
    `        ['name' => 'folder', 'contents' => ${folderJson}],`,
    `        ['name' => 'sourceService', 'contents' => ${sourceServiceJson}],`,
    `        ['name' => 'visibility', 'contents' => ${visibilityJson}],`,
    `        ['name' => 'tags', 'contents' => ${JSON.stringify(normalizedTags.join(","))}],`,
    `        ['name' => 'compressImage', 'contents' => ${JSON.stringify(String(compressImage))}],`,
    "    ],",
    "]);",
    "",
    "$body = json_decode((string) $response->getBody(), true);"
  ].join("\n");
  const expressAxiosSnippet = [
    "import axios from \"axios\";",
    "import FormData from \"form-data\";",
    "import fs from \"node:fs\";",
    "",
    "const form = new FormData();",
    "form.append(\"file\", fs.createReadStream(\"./tai-lieu-mau.pdf\"));",
    `form.append("folder", ${folderJson});`,
    `form.append("sourceService", ${sourceServiceJson});`,
    `form.append("visibility", ${visibilityJson});`,
    `form.append("tags", ${JSON.stringify(normalizedTags.join(","))});`,
    `form.append("compressImage", ${JSON.stringify(String(compressImage))});`,
    "",
    "const response = await axios.post(",
    `  ${JSON.stringify(`${normalizedBaseUrl}/v1/files/upload`)},`,
    "  form,",
    "  {",
    "    headers: {",
    `      Authorization: "Bearer ${snippetToken}",`,
    "      ...form.getHeaders()",
    "    }",
    "  }",
    ");"
  ].join("\n");
  const expressFetchSnippet = [
    "import fs from \"node:fs/promises\";",
    "",
    "const form = new FormData();",
    "const fileBuffer = await fs.readFile(\"./tai-lieu-mau.pdf\");",
    "form.append(\"file\", new Blob([fileBuffer], { type: \"application/pdf\" }), \"tai-lieu-mau.pdf\");",
    `form.append("folder", ${folderJson});`,
    `form.append("sourceService", ${sourceServiceJson});`,
    `form.append("visibility", ${visibilityJson});`,
    `form.append("tags", ${JSON.stringify(normalizedTags.join(","))});`,
    `form.append("compressImage", ${JSON.stringify(String(compressImage))});`,
    "",
    "const response = await fetch(",
    `  ${JSON.stringify(`${normalizedBaseUrl}/v1/files/upload`)},`,
    "  {",
    '    method: "POST",',
    "    headers: {",
    `      Authorization: "Bearer ${snippetToken}"`,
    "    },",
    "    body: form",
    "  }",
    ");",
    "const body = await response.json();"
  ].join("\n");
  const fastifyServiceSnippet = [
    "import fs from \"node:fs/promises\";",
    "",
    "export async function uploadDocument() {",
    "  const form = new FormData();",
    "  const fileBuffer = await fs.readFile(\"./tai-lieu-mau.pdf\");",
    "  form.append(\"file\", new Blob([fileBuffer], { type: \"application/pdf\" }), \"tai-lieu-mau.pdf\");",
    `  form.append("folder", ${folderJson});`,
    `  form.append("sourceService", ${sourceServiceJson});`,
    `  form.append("visibility", ${visibilityJson});`,
    `  form.append("tags", ${JSON.stringify(normalizedTags.join(","))});`,
    `  form.append("compressImage", ${JSON.stringify(String(compressImage))});`,
    "",
    "  const response = await fetch(process.env.UPLOAD_SERVICE_BASE_URL + \"/v1/files/upload\", {",
    '    method: "POST",',
    "    headers: {",
    "      Authorization: `Bearer ${process.env.UPLOAD_SERVICE_TOKEN}`",
    "    },",
    "    body: form",
    "  });",
    "",
    "  return response.json();",
    "}"
  ].join("\n");
  const aspNetHttpClientSnippet = [
    "using System.Net.Http.Headers;",
    "",
    "var client = new HttpClient",
    "{",
    `    BaseAddress = new Uri("${normalizedBaseUrl}")`,
    "};",
    `client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "${snippetToken}");`,
    "",
    "using var form = new MultipartFormDataContent();",
    "using var stream = File.OpenRead(\"tai-lieu-mau.pdf\");",
    "form.Add(new StreamContent(stream), \"file\", \"tai-lieu-mau.pdf\");",
    `form.Add(new StringContent(${JSON.stringify(folder)}), "folder");`,
    `form.Add(new StringContent(${JSON.stringify(sourceService)}), "sourceService");`,
    `form.Add(new StringContent(${JSON.stringify(visibility)}), "visibility");`,
    `form.Add(new StringContent(${JSON.stringify(normalizedTags.join(","))}), "tags");`,
    `form.Add(new StringContent(${JSON.stringify(String(compressImage))}), "compressImage");`,
    "",
    "var response = await client.PostAsync(\"/v1/files/upload\", form);",
    "var body = await response.Content.ReadAsStringAsync();"
  ].join("\n");
  const genericNodeFetchSnippet = [
    "import fs from \"node:fs/promises\";",
    "",
    "const form = new FormData();",
    "const fileBuffer = await fs.readFile(\"./tai-lieu-mau.pdf\");",
    "form.append(\"file\", new Blob([fileBuffer], { type: \"application/pdf\" }), \"tai-lieu-mau.pdf\");",
    `form.append("folder", ${folderJson});`,
    `form.append("sourceService", ${sourceServiceJson});`,
    `form.append("visibility", ${visibilityJson});`,
    `form.append("tags", ${JSON.stringify(normalizedTags.join(","))});`,
    `form.append("compressImage", ${JSON.stringify(String(compressImage))});`,
    "",
    "const response = await fetch(process.env.UPLOAD_SERVICE_BASE_URL + \"/v1/files/upload\", {",
    '  method: "POST",',
    "  headers: { Authorization: `Bearer ${process.env.UPLOAD_SERVICE_TOKEN}` },",
    "  body: form",
    "});",
    "console.log(await response.json());"
  ].join("\n");
  const snippetLibrary: Record<SnippetTab, SnippetDefinition[]> = {
    frontend: [
      {
        id: "frontend-fetch-presigned",
        title: "fetch presigned upload",
        description: "Flow browser an toan cho file lon: presign, PUT len storage, roi register.",
        code: fetchSnippet
      },
      {
        id: "frontend-react-sdk",
        title: "React browser SDK",
        description: "Phu hop frontend React/Next client component can goi browser SDK co san.",
        code: reactSnippet
      },
      {
        id: "frontend-react-env",
        title: "React / Vite env",
        description: "Cho SPA frontend dung browser SDK va giu token o localStorage hoac BFF rieng.",
        code: reactEnvSnippet
      }
    ],
    backend: [
      {
        id: "backend-next-env",
        title: "Next.js env",
        description: "Cho route handler, server action, hoac BFF trong Next.js giu token phia server.",
        code: nextEnvSnippet
      },
      {
        id: "backend-laravel-env",
        title: "Laravel env",
        description: "Cho service layer dung Http client cua Laravel de upload hoac xin signed URL.",
        code: laravelEnvSnippet
      },
      {
        id: "backend-nest-env",
        title: "NestJS env",
        description: "Cho backend microservice dung ConfigModule va HttpService hoac SDK rieng.",
        code: nestEnvSnippet
      },
      {
        id: "backend-php-env",
        title: "PHP thuần env",
        description: "Cho PHP thuần, cron job, hoặc service nhỏ tự gọi upload service qua cURL/Guzzle.",
        code: phpEnvSnippet
      },
      {
        id: "backend-express-env",
        title: "Express env",
        description: "Cho API Node/Express giữ token ở server và gọi upload service từ middleware hoặc service layer.",
        code: expressEnvSnippet
      },
      {
        id: "backend-fastify-env",
        title: "Fastify env",
        description: "Cho Fastify app/plugin dùng config tập trung trước khi bọc SDK hoặc HTTP client.",
        code: fastifyEnvSnippet
      },
      {
        id: "backend-aspnet-env",
        title: "ASP.NET Core config",
        description: "Cho backend .NET dùng appsettings hoặc Secret Manager để giữ token phía server.",
        code: aspNetEnvSnippet
      },
      {
        id: "backend-php-curl",
        title: "PHP cURL upload",
        description: "Goi API upload truc tiep bang cURL trong PHP thuần.",
        code: phpCurlSnippet
      },
      {
        id: "backend-php-guzzle",
        title: "PHP Guzzle upload",
        description: "Goi API upload bang Guzzle voi multipart request chuan.",
        code: phpGuzzleSnippet
      },
      {
        id: "backend-express-axios",
        title: "Express axios upload",
        description: "Mau service Node/Express dung axios + form-data de upload file.",
        code: expressAxiosSnippet
      },
      {
        id: "backend-express-fetch",
        title: "Express fetch upload",
        description: "Mau Express dung fetch/FormData mac dinh cua Node 22+.",
        code: expressFetchSnippet
      },
      {
        id: "backend-fastify-service",
        title: "Fastify service upload",
        description: "Mau service layer cua Fastify goi upload service bang fetch.",
        code: fastifyServiceSnippet
      },
      {
        id: "backend-next-server",
        title: "Next.js server route",
        description: "Mau cho BFF hoac route handler giu token tren server thay vi day xuong browser.",
        code: nextSnippet
      },
      {
        id: "backend-aspnet-httpclient",
        title: "ASP.NET HttpClient upload",
        description: "Mau .NET backend dung HttpClient va MultipartFormDataContent.",
        code: aspNetHttpClientSnippet
      }
    ],
    server: [
      {
        id: "server-curl-direct",
        title: "curl direct upload",
        description: "Nhanh nhat cho backend, CLI, Postman hoac script ops.",
        code: curlSnippet
      },
      {
        id: "server-node-fetch",
        title: "Node fetch direct upload",
        description: "Mau server-to-server dung Node 22+ va fetch/FormData mac dinh.",
        code: genericNodeFetchSnippet
      }
    ]
  };
  const activeSnippet =
    snippetLibrary[snippetTab].find((snippet) => snippet.id === selectedSnippetIds[snippetTab]) ??
    snippetLibrary[snippetTab][0];
  const snippetTabOptions: Array<{ id: SnippetTab; label: string; description: string }> = [
    { id: "frontend", label: "Frontend", description: "Browser SDK, presigned flow, va env cho SPA." },
    { id: "backend", label: "Backend", description: "Env/config va mau goi API thuc te cho framework backend." },
    { id: "server", label: "Server-to-server", description: "Mau generic cho script, CLI, cron job va service khong phu thuoc framework." }
  ];

  const canUpload = Boolean(selectedFile && baseUrl && token && !isUploading);

  async function handleCopySnippet(id: string, code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedSnippet(id);
      window.setTimeout(() => {
        setCopiedSnippet((current) => (current === id ? null : current));
      }, 1800);
    } catch (copyError) {
      const normalized = normalizeError(copyError);
      setError(normalized);
    }
  }

  async function handleUpload() {
    if (!selectedFile) {
      return;
    }

    const client = new UploadServiceBrowserClient({
      baseUrl,
      token: () => token || undefined
    });

    setIsUploading(true);
    setError(null);
    setPreviewUrl(null);
    setDownloadUrl(null);

    try {
      const result =
        mode === "direct"
          ? {
              kind: "direct" as const,
              file: await client.uploadFile(selectedFile, {
                folder,
                sourceService,
                compressImage,
                visibility,
                tags: parseTags(tags)
              })
            }
          : {
              kind: "presigned" as const,
              ...(await client.uploadWithPresignedUrl(selectedFile, {
                folder,
                sourceService,
                compressImage,
                visibility,
                tags: parseTags(tags)
              }))
            };

      const fileId = result.file.id;
      const [preview, download] = await Promise.all([
        client.getFilePreviewUrl({ id: fileId }),
        client.getFileDownloadUrl({ id: fileId })
      ]);

      startTransition(() => {
        setUploaded(result);
        setPreviewUrl(preview.url);
        setDownloadUrl(download.url);
      });
    } catch (caughtError) {
      const normalized = normalizeError(caughtError);
      startTransition(() => {
        setUploaded(null);
        setError(normalized);
      });
    } finally {
      setIsUploading(false);
    }
  }

  function handleFileChange(file: File | null) {
    if (previewSource) {
      URL.revokeObjectURL(previewSource);
    }

    setSelectedFile(file);
    setUploaded(null);
    setPreviewUrl(null);
    setDownloadUrl(null);
    setError(null);

    if (file && file.type.startsWith("image/")) {
      setPreviewSource(URL.createObjectURL(file));
    } else {
      setPreviewSource(null);
    }
  }

  const fileSummary = selectedFile
    ? `${selectedFile.name} • ${formatBytes(selectedFile.size)} • ${selectedFile.type || "unknown type"}`
    : "Chọn ảnh hoặc tài liệu để xem trọn luồng upload, preview và download.";

  return (
    <main className="page-shell">
      <div className="page">
        <section className="hero">
          <span className="hero-badge">Upload sandbox cho KTD / DAU ecosystem</span>
          <h1 className="hero-title">
            Một điểm upload chung, <em>nhiều ứng dụng cùng dùng.</em>
          </h1>
          <p className="hero-copy">
            Demo này mô phỏng đúng cách một frontend kết nối tới upload service độc lập:
            upload file, lấy preview/download URL, thử `visibility`, và quan sát lỗi đã được
            browser SDK chuẩn hóa để UI xử lý gọn gàng.
          </p>
          <div className="hero-lead">
            <div className="hero-stat">
              <strong>Production API</strong>
              <span>{initialBaseUrl}</span>
            </div>
            <div className="hero-stat">
              <strong>Bucket</strong>
              <span>my-media-bucket</span>
            </div>
            <div className="hero-stat">
              <strong>Flow</strong>
              <span>direct hoặc presigned</span>
            </div>
          </div>
          <div className="hero-grid">
            <div className="hero-card">
              <strong>Direct upload</strong>
              <span>Phù hợp file nhỏ hoặc UI nội bộ cần tích hợp nhanh qua API service.</span>
            </div>
            <div className="hero-card">
              <strong>Presigned upload</strong>
              <span>Browser tải lên storage trước, sau đó register an toàn với retry ngắn.</span>
            </div>
            <div className="hero-card">
              <strong>Visibility + Preview</strong>
              <span>Thử `PRIVATE`, `PUBLIC`, `INTERNAL`, `SENSITIVE` ngay trên cùng một giao diện.</span>
            </div>
          </div>
        </section>

        <section className="guide-strip">
          <div className="guide-card">
            <strong>1. Điền token</strong>
            <span>Demo không nhúng token cố định để tránh lộ quyền trên frontend public.</span>
          </div>
          <div className="guide-card">
            <strong>2. Chọn mode</strong>
            <span>Dùng direct để test nhanh, dùng presigned để mô phỏng production browser flow.</span>
          </div>
          <div className="guide-card">
            <strong>3. Kiểm tra kết quả</strong>
            <span>Sau upload, demo lấy preview và download URL giống cách app thật sẽ dùng.</span>
          </div>
        </section>

        <section className="architecture-grid">
          <article className="panel architecture-panel architecture-panel-strong">
            <span className="section-kicker">Kien truc tich hop</span>
            <h2>Upload service dung giua he thong microservice</h2>
            <p>
              Frontend va cac service khac khong can lam viec truc tiep voi bucket. Chung chi can noi
              vao upload service de lay token, signed URL, metadata, preview URL va cac rule ve
              visibility.
            </p>
            <div className="architecture-flow">
              <div className="architecture-step">
                <strong>1. Frontend / BFF</strong>
                <span>Gui file len API hoac xin presigned URL.</span>
              </div>
              <div className="architecture-step">
                <strong>2. Upload service</strong>
                <span>Xac thuc token, xu ly metadata, visibility, folder policy va signed URL.</span>
              </div>
              <div className="architecture-step">
                <strong>3. S3-compatible storage + Worker</strong>
                <span>Luu object, tao preview/compressed, va san sang cho OCR hay ma hoa ve sau.</span>
              </div>
            </div>
          </article>

          <article className="panel architecture-panel">
            <span className="section-kicker">Nguoi tich hop can gi</span>
            <h3>Checklist cho team frontend va microservice</h3>
            <ul className="check-list">
              <li>Dung mot token rieng cho tung service va tung moi truong.</li>
              <li>Chon `direct` cho file nho, `presigned` cho browser upload dung production flow.</li>
              <li>Gan `folderPath`, `tags`, `visibility` ngay khi upload de de truy vet va quan tri.</li>
              <li>Lay preview/download URL tu upload service thay vi expose bucket truc tiep.</li>
            </ul>
          </article>

          <article className="panel architecture-panel">
            <span className="section-kicker">Tai nguyen</span>
            <h3>Link cho nguoi phat trien</h3>
            <div className="links links-stack">
              <a href={docsUrl} target="_blank" rel="noreferrer">
                Mo Swagger /docs
              </a>
              <a href={integrationUrl} target="_blank" rel="noreferrer">
                Mo integration landing
              </a>
              <a href={openApiUrl} target="_blank" rel="noreferrer">
                Xem openapi.json
              </a>
            </div>
            <p className="panel-footnote">
              Demo nay dung browser SDK trong repo va goi vao production API de mo phong dung cach mot
              app thuc te se tich hop.
            </p>
          </article>
        </section>

        <section className="demo-grid">
          <div className="panel panel-strong">
            <h2>Thử luồng upload</h2>
            <p>
              Trỏ tới upload service đang chạy, dán token hợp lệ rồi thử upload ảnh hoặc tài liệu.
              Đây là sandbox tích hợp chứ không phải trang quản trị.
            </p>

            <div className="stack">
              <div className="field">
                <label htmlFor="baseUrl">Upload service URL</label>
                <input
                  id="baseUrl"
                  value={baseUrl}
                  onChange={(event) => setBaseUrl(event.target.value)}
                  placeholder="http://localhost:4000"
                />
              </div>

              <div className="field">
                <label htmlFor="token">API token</label>
                <input
                  id="token"
                  type="password"
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  placeholder="upl_xxx.yyy"
                />
                <span className="field-help">
                  Nên dùng token demo giới hạn quyền hoặc token riêng cho từng ứng dụng/môi trường.
                </span>
              </div>

              <div className="meta-grid">
                <div className="field">
                  <label htmlFor="folder">Folder logic</label>
                  <input
                    id="folder"
                    value={folder}
                    onChange={(event) => setFolder(event.target.value)}
                    placeholder="avatars"
                  />
                </div>

                <div className="field">
                  <label htmlFor="sourceService">Source service</label>
                  <input
                    id="sourceService"
                    value={sourceService}
                    onChange={(event) => setSourceService(event.target.value)}
                    placeholder="web-demo"
                  />
                </div>
              </div>

              <div className="meta-grid">
                <div className="field">
                  <label htmlFor="visibility">Visibility</label>
                  <select
                    id="visibility"
                    value={visibility}
                    onChange={(event) =>
                      setVisibility(event.target.value as "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE")
                    }
                  >
                    <option value="PRIVATE">PRIVATE</option>
                    <option value="PUBLIC">PUBLIC</option>
                    <option value="INTERNAL">INTERNAL</option>
                    <option value="SENSITIVE">SENSITIVE</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="tags">Tags</label>
                  <input
                    id="tags"
                    value={tags}
                    onChange={(event) => setTags(event.target.value)}
                    placeholder="demo,avatar"
                  />
                </div>
              </div>

              <div className="choice-row">
                <span className="fieldset-label">Upload strategy</span>
                <div className="choice-grid">
                  <label className="choice" data-active={mode === "direct"}>
                    <input
                      type="radio"
                      name="mode"
                      checked={mode === "direct"}
                      onChange={() => setMode("direct")}
                    />
                    <strong>Direct upload</strong>
                    <span>Đi qua backend API bằng multipart form-data.</span>
                  </label>

                  <label className="choice" data-active={mode === "presigned"}>
                    <input
                      type="radio"
                      name="mode"
                      checked={mode === "presigned"}
                      onChange={() => setMode("presigned")}
                    />
                    <strong>Presigned upload</strong>
                    <span>Browser tải thẳng lên storage rồi register lại nếu object chưa hiện ngay.</span>
                  </label>
                </div>
              </div>

              <div className="toggle-row">
                <div className="toggle">
                  <div className="toggle-copy">
                    <strong>Nén ảnh</strong>
                    <span>Bật để service tạo biến thể nén cho ảnh ngay sau upload.</span>
                  </div>
                  <label className="switch" data-checked={compressImage}>
                    <input
                      type="checkbox"
                      checked={compressImage}
                      onChange={(event) => setCompressImage(event.target.checked)}
                    />
                    <span className="switch-track" />
                    <span className="switch-thumb" />
                  </label>
                </div>
              </div>

              <div className="field">
                <label htmlFor="file">Chọn file</label>
                <input
                  id="file"
                  type="file"
                  accept="image/*,.pdf,.doc,.docx,.txt"
                  onChange={(event) => handleFileChange(event.target.files?.[0] ?? null)}
                />
              </div>

              <div className="note">{fileSummary}</div>

              <div className="actions">
                <button className="button button-primary" disabled={!canUpload} onClick={handleUpload}>
                  {isUploading ? "Đang upload..." : mode === "direct" ? "Upload qua API" : "Upload qua presigned URL"}
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => {
                    handleFileChange(null);
                    setToken(initialToken);
                    setBaseUrl(initialBaseUrl);
                    setFolder("demo/gallery");
                    setSourceService("upload-demo");
                    setVisibility("PRIVATE");
                    setTags("demo,frontend");
                    setCompressImage(true);
                    setMode("direct");
                  }}
                >
                  Reset sandbox
                </button>
              </div>
            </div>
          </div>

          <div className="stack">
            <div className="panel">
              <h3>Trạng thái upload</h3>
              <div
                className="status-pill"
                data-tone={error ? "error" : isUploading ? "working" : deferredUploaded ? "success" : "idle"}
              >
                {error
                  ? "Upload thất bại"
                  : isUploading
                    ? "Đang xử lý"
                    : deferredUploaded
                      ? "Upload hoàn tất"
                      : "Đợi chọn file"}
              </div>
              <p>
                {error
                  ? "Browser SDK đã chuẩn hóa lỗi để frontend có thể hiển thị gọn và dễ xử lý hơn."
                  : deferredUploaded
                    ? "File đã được lưu và demo đã lấy thành công preview/download URL từ upload service."
                    : "Chọn file và một chiến lược upload để xem toàn bộ luồng browser SDK hoạt động."}
              </p>

              {error ? (
                <div className="error-card">
                  <strong>{error.message}</strong>
                  <div>Status: {error.status ?? "n/a"}</div>
                  {error.body ? <pre>{JSON.stringify(error.body, null, 2)}</pre> : null}
                </div>
              ) : null}

              {deferredUploaded ? (
                <div className="meta-grid">
                  <div className="meta">
                    <span>File ID</span>
                    <code>{deferredUploaded.file.id}</code>
                  </div>
                  <div className="meta">
                    <span>Status</span>
                    <strong>{deferredUploaded.file.status}</strong>
                  </div>
                  <div className="meta">
                    <span>Bucket</span>
                    <strong>{deferredUploaded.file.bucket}</strong>
                  </div>
                  <div className="meta">
                    <span>Object key</span>
                    <code>{deferredUploaded.file.objectKey}</code>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="panel">
              <h3>Preview</h3>
              <p>
                Với ảnh, preview local hiện ngay khi chọn file. Sau khi upload xong, demo sẽ chuyển sang
                preview URL được cấp bởi upload service.
              </p>

              <div className="preview-frame">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewUrl} alt="Uploaded file preview" />
                ) : previewSource ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewSource} alt="Selected file preview" />
                ) : (
                  <div className="placeholder">Preview sẽ xuất hiện ở đây sau khi bạn chọn một ảnh.</div>
                )}
              </div>

              <div className="links" style={{ marginTop: "1rem" }}>
                {previewUrl ? (
                  <a href={previewUrl} target="_blank" rel="noreferrer">
                    Mở preview URL
                  </a>
                ) : null}
                {downloadUrl ? (
                  <a href={downloadUrl} target="_blank" rel="noreferrer">
                    Mở download URL
                  </a>
                ) : null}
              </div>
            </div>

            <div className="panel">
              <h3>Payload snapshot cuối cùng</h3>
              <p>Đây là metadata mà frontend có thể chuyển tiếp ngay cho phần còn lại của hệ thống.</p>
              <div className="code-card">
                <pre>{deferredUploaded ? JSON.stringify(deferredUploaded, null, 2) : "Chưa có kết quả upload."}</pre>
              </div>
            </div>
          </div>
        </section>

        <section className="resource-grid">
          <div className="panel">
            <span className="section-kicker">Flow thuc te</span>
            <h3>Khi nao nen dung direct va presigned</h3>
            <div className="mini-card-grid">
              <div className="mini-card">
                <strong>Direct upload</strong>
                <span>Hop voi admin, CMS, backoffice, va file nho can co response metadata ngay.</span>
              </div>
              <div className="mini-card">
                <strong>Presigned upload</strong>
                <span>Hop voi portal, mobile web, upload file lon, giam tai cho backend API.</span>
              </div>
            </div>
          </div>

          <div className="panel">
            <span className="section-kicker">Bao mat</span>
            <h3>Nhung quy tac nen giu nguyen khi tich hop</h3>
            <div className="mini-card-grid">
              <div className="mini-card">
                <strong>Khong nhung token quan tri</strong>
                <span>Frontend public chi nen nhan token demo han che hoac di qua BFF cua chinh app do.</span>
              </div>
              <div className="mini-card">
                <strong>Bucket van de private</strong>
                <span>Public/private nen do upload service quan ly thong qua visibility va signed URL.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="panel snippet-panel">
          <span className="section-kicker">Snippet studio</span>
          <h2>Chọn đúng đoạn cần copy thay vì đọc một rừng card</h2>
          <p>
            Chọn theo đúng ngữ cảnh `Frontend`, `Backend`, hoặc `Server-to-server`, sau đó chọn
            đúng snippet cần dùng trong dropdown. Nội dung sẽ bám theo `baseUrl`, `folder`,
            `visibility`, `tags` và `sourceService` hiện tại.
          </p>

          <div className="snippet-tabs" role="tablist" aria-label="Snippet groups">
            {snippetTabOptions.map((tab) => (
              <button
                key={tab.id}
                className="snippet-tab"
                data-active={snippetTab === tab.id}
                type="button"
                onClick={() => setSnippetTab(tab.id)}
              >
                <strong>{tab.label}</strong>
                <span>{tab.description}</span>
              </button>
            ))}
          </div>

          <div className="snippet-toolbar">
            <div className="field">
              <label htmlFor="snippet-select">Chọn snippet</label>
              <select
                id="snippet-select"
                value={selectedSnippetIds[snippetTab]}
                onChange={(event) =>
                  setSelectedSnippetIds((current) => ({
                    ...current,
                    [snippetTab]: event.target.value
                  }))
                }
              >
                {snippetLibrary[snippetTab].map((snippet) => (
                  <option key={snippet.id} value={snippet.id}>
                    {snippet.title}
                  </option>
                ))}
              </select>
            </div>

            <button
              className="button button-secondary snippet-copy snippet-copy-main"
              type="button"
              onClick={() => handleCopySnippet(activeSnippet.id, activeSnippet.code)}
            >
              {copiedSnippet === activeSnippet.id ? "Da copy" : "Copy snippet nay"}
            </button>
          </div>

          <div className="snippet-single">
            <div className="snippet-single-head">
              <strong>{activeSnippet.title}</strong>
              <span>{activeSnippet.description}</span>
            </div>

            <div className="code-card snippet-code">
              <pre>{activeSnippet.code}</pre>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function normalizeError(error: unknown): ErrorState {
  if (error instanceof UploadServiceBrowserError) {
    return {
      message: error.message,
      status: error.status,
      body: error.body
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
      status: null,
      body: null
    };
  }

  return {
    message: "Unknown upload error",
    status: null,
    body: error
  };
}

function parseTags(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
