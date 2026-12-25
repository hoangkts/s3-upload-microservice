# S3 Upload Microservice — Fastify, Prisma, Sharp, BullMQ & Auto-Generated OpenAPI SDK

[![Fastify](https://img.shields.io/badge/API-Fastify-black?logo=fastify)](https://fastify.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/DB-Prisma%20%2B%20PostgreSQL-2D3748?logo=prisma)](https://www.prisma.io/)
[![S3](https://img.shields.io/badge/Storage-S3%20Compatible-569A31?logo=amazons3)](https://aws.amazon.com/s3/)
[![Vitest](https://img.shields.io/badge/Tests-Vitest%20Integration-6E9F18?logo=vitest)](https://vitest.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

A **production-ready, multi-service file & media upload backend** built on **Fastify + TypeScript + Prisma/PostgreSQL + AWS SDK v3** (works with AWS S3, Cloudflare R2, MinIO, Wasabi, or any S3-compatible provider). Includes **Sharp** image variant generation, **presigned URLs**, **scoped & rotatable API tokens**, **BullMQ/Redis background workers** (ready for OCR, encryption, and deduplication), and **auto-generated OpenAPI + TypeScript SDK**.

---

## Architecture

```mermaid
flowchart LR
    Clients["Apps / Microservices<br/>(TypeScript SDK / REST)"] -->|"Scoped API Token"| API["Fastify Upload API<br/>(OpenAPI + Swagger)"]
    API <--> PG[("PostgreSQL<br/>(Prisma Metadata & Tokens)")]
    API <--> Sharp["Sharp Image Pipeline<br/>(original / preview / compressed)"]
    Sharp <--> S3[("S3-Compatible Storage<br/>(AWS S3 / R2 / MinIO)")]
    API -->|"Jobs"| Queue["BullMQ + Redis"]
    Queue --> Workers["Async Workers<br/>(OCR / Purge / Token Reminders)"]
    Workers -.-> OCR["ocr-service (Optional)<br/>FastAPI + PaddleOCR"]
```

## Key Features

- **Universal File Uploads + Image Variants:** Upload documents and media; automatically generate `preview` and `compressed` WebP/image variants with **Sharp**.
- **Presigned URLs:** Secure, time-limited signed URLs for direct upload, preview, and download.
- **Scoped API Token Lifecycle:** Create, rotate, revoke, expire, and send automated reminders for microservice API tokens (`src/auth/`, `src/modules/tokens/`, `src/workers/token-reminder.worker.ts`).
- **Folder Policies, Tags, Search & Trash:** Full metadata search, sorting/pagination, soft-delete trash retention, and automated purge jobs.
- **Auto-Generated OpenAPI & SDK:** Export OpenAPI specs (`npm run openapi:export`) and generate a typed client SDK (`npm run sdk:sync`) directly from Zod/route schemas.
- **Modular Extras Included:** Optional FastAPI OCR microservice (`ocr-service/`), Next.js demo client (`examples/nextjs-demo/`), Postman collection (`postman/`), and Caddy reverse proxy config (`Caddyfile`).

## Quickstart

```bash
# 1. Copy env template and fill in your S3-compatible credentials
cp .env.example .env

# 2. Start PostgreSQL and Redis
docker compose up -d

# 3. Install dependencies & push Prisma migrations
npm install
npx prisma generate
npx prisma migrate deploy

# 4. Run dev server
npm run dev
```

### Useful Scripts

```bash
npm run check          # TypeScript typecheck
npm run test:run       # Run Vitest unit & integration suite
npm run openapi:export # Export OpenAPI JSON spec
npm run sdk:sync       # Export OpenAPI + regenerate typed SDK
```

## License

Released under the [MIT License](LICENSE).

---

### Need a Production Upload API or S3/Storage Migration?

I build turnkey **Fastify/NestJS backends**, **S3/R2/MinIO media pipelines**, and **cloud-to-self-hosted PostgreSQL migrations** with automated tests and clean OpenAPI docs.  
Connect via [GitHub (`@hoangkts`)](https://github.com/hoangkts).
