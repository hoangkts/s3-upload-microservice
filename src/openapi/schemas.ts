export const authSecurity: ReadonlyArray<Record<string, readonly string[]>> = [
  { bearerAuth: [] },
  { apiTokenHeader: [] }
];

export const errorResponseSchema = {
  type: "object",
  required: ["message"],
  properties: {
    message: { type: "string" }
  },
  example: {
    message: "Missing or invalid API token"
  }
} as const;

export const validationErrorResponseSchema = {
  type: "object",
  required: ["message", "issues"],
  properties: {
    message: { type: "string" },
    issues: { type: "object", additionalProperties: true }
  },
  example: {
    message: "Validation failed",
    issues: {
      fieldErrors: {
        checksumSha256: ["Too small: expected string to have >=64 characters"]
      }
    }
  }
} as const;

export const tokenResponseSchema = {
  type: "object",
  required: ["id", "name", "prefix", "scopes", "mode", "token", "isActive", "createdAt"],
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    prefix: { type: "string" },
    scopes: { type: "array", items: { type: "string" } },
    mode: {
      type: "string",
      enum: ["STATIC", "REFRESHABLE"],
      description: "STATIC = token dung truc tiep cho den khi het han/bi rotate. REFRESHABLE = access token ngan han duoc cap trong refresh flow."
    },
    isActive: { type: "boolean" },
    expiresAt: { type: ["string", "null"], format: "date-time" },
    token: { type: "string" },
    createdAt: { type: "string", format: "date-time" }
  },
  example: {
    id: "tok_exampleyyyyyyyyyyyyyyyyyy",
    name: "media-service",
    prefix: "upl_4mXPd2Q81z",
    scopes: ["upload:write", "file:read", "file:delete", "file:read:sensitive"],
    mode: "STATIC",
    isActive: true,
    expiresAt: "2026-12-31T23:59:59.000Z",
    token: "upl_example000.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    createdAt: "2026-04-16T09:00:00.000Z"
  }
} as const;

export const tokenListItemSchema = {
  type: "object",
  required: ["id", "name", "prefix", "scopes", "mode", "isActive", "createdAt"],
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    prefix: { type: "string" },
    scopes: { type: "array", items: { type: "string" } },
    mode: {
      type: "string",
      enum: ["STATIC", "REFRESHABLE"],
      description: "Che do van hanh cua token."
    },
    isActive: { type: "boolean" },
    expiresAt: { type: ["string", "null"], format: "date-time" },
    lastUsedAt: { type: ["string", "null"], format: "date-time" },
    revokedAt: { type: ["string", "null"], format: "date-time" },
    rotatedAt: { type: ["string", "null"], format: "date-time" },
    replacedByTokenId: { type: ["string", "null"] },
    createdAt: { type: "string", format: "date-time" }
  },
  example: {
    id: "tok_exampleyyyyyyyyyyyyyyyyyy",
    name: "media-service",
    prefix: "upl_4mXPd2Q81z",
    scopes: ["upload:write", "file:read", "file:delete"],
    mode: "STATIC",
    isActive: true,
    expiresAt: "2026-12-31T23:59:59.000Z",
    lastUsedAt: "2026-04-16T09:05:00.000Z",
    revokedAt: null,
    rotatedAt: null,
    replacedByTokenId: null,
    createdAt: "2026-04-16T09:00:00.000Z"
  }
} as const;

export const tokenRotateRequestSchema = {
  type: "object",
  properties: {
    scopes: { type: "array", items: { type: "string" }, minItems: 1 },
    expiresAt: { type: ["string", "null"], format: "date-time" }
  },
  example: {
    scopes: ["upload:write", "file:read", "file:read:sensitive"],
    expiresAt: "2027-01-31T23:59:59.000Z"
  }
} as const;

export const refreshTokenRequestSchema = {
  type: "object",
  required: ["refreshToken"],
  properties: {
    refreshToken: {
      type: "string",
      description: "Refresh token duoc cap mot lan khi onboarding request duoc approve voi tokenMode=REFRESHABLE."
    }
  },
  example: {
    refreshToken: "upr_example000.xxxxxxxxxxxxxxxxxxxxxxxxxxxx"
  }
} as const;

export const refreshTokenResponseSchema = {
  type: "object",
  required: [
    "token",
    "accessToken",
    "accessTokenExpiresAt",
    "tokenName",
    "refreshToken",
    "refreshTokenName",
    "refreshTokenExpiresAt",
    "scopes",
    "mode",
    "createdAt"
  ],
  properties: {
    token: { type: "string", description: "Alias giu backward-compatibility voi accessToken." },
    accessToken: { type: "string", description: "Access token moi dung de goi cac API upload-service." },
    accessTokenExpiresAt: { type: ["string", "null"], format: "date-time", description: "Thoi diem access token moi het han." },
    tokenName: { type: "string", description: "Ten logical cua access token." },
    refreshToken: { type: "string", description: "Refresh token moi. Hay luu de thay the refresh token cu ngay sau khi refresh." },
    refreshTokenName: { type: "string", description: "Ten logical cua refresh token." },
    refreshTokenExpiresAt: { type: "string", format: "date-time", description: "Thoi diem refresh token moi het han." },
    scopes: { type: "array", items: { type: "string" } },
    mode: { type: "string", enum: ["REFRESHABLE"], description: "Refresh API chi ap dung cho REFRESHABLE credentials." },
    createdAt: { type: "string", format: "date-time" }
  },
  example: {
    token: "upl_example000.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    accessToken: "upl_example000.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    accessTokenExpiresAt: "2026-05-18T07:00:00.000Z",
    tokenName: "cms-prod-media",
    refreshToken: "upr_example000.xxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    refreshTokenName: "cms-prod-media-refresh",
    refreshTokenExpiresAt: "2026-10-15T07:00:00.000Z",
    scopes: ["upload:write", "file:read"],
    mode: "REFRESHABLE",
    createdAt: "2026-04-18T07:00:00.000Z"
  }
} as const;

export const tokenRevocationSchema = {
  type: "object",
  required: ["id", "isActive"],
  properties: {
    id: { type: "string" },
    isActive: { type: "boolean" },
    revokedAt: { type: ["string", "null"], format: "date-time" }
  },
  example: {
    id: "tok_exampleyyyyyyyyyyyyyyyyyy",
    isActive: false,
    revokedAt: "2026-04-16T10:00:00.000Z"
  }
} as const;

export const onboardingRequestDeletionSchema = {
  type: "object",
  required: ["id", "deleted", "revokedTokenFamily"],
  properties: {
    id: { type: "string" },
    deleted: { type: "boolean" },
    revokedTokenFamily: { type: "boolean" }
  },
  example: {
    id: "obr_cmc8y7y2j0001a6h3q7x9p2w1",
    deleted: true,
    revokedTokenFamily: true
  }
} as const;

export const adminSessionLoginResponseSchema = {
  type: "object",
  required: ["token", "expiresAt", "name", "scopes"],
  properties: {
    token: { type: "string" },
    expiresAt: { type: "string", format: "date-time" },
    name: { type: "string" },
    scopes: { type: "array", items: { type: "string" } }
  },
  example: {
    token: "adm_xxx.yyy",
    expiresAt: "2026-04-18T12:00:00.000Z",
    name: "admin-portal",
    scopes: ["tokens:read", "tokens:write"]
  }
} as const;

export const fileVisibilityEnumSchema = {
  type: "string",
  enum: ["PRIVATE", "PUBLIC", "INTERNAL", "SENSITIVE"]
} as const;

export const onboardingRequestResponseSchema = {
  type: "object",
  required: [
    "id",
    "appName",
    "serviceSlug",
    "ownerName",
    "ownerEmail",
    "environment",
    "integrationKind",
    "requestedScopes",
    "defaultFolderPath",
    "additionalFolderPaths",
    "defaultVisibility",
    "usePresignedUpload",
    "status",
    "createdAt",
    "updatedAt"
  ],
  properties: {
    id: { type: "string" },
    appName: { type: "string" },
    serviceSlug: { type: "string" },
    teamName: { type: ["string", "null"] },
    ownerName: { type: "string" },
    ownerEmail: { type: "string" },
    requestedByName: { type: ["string", "null"] },
    requestedByEmail: { type: ["string", "null"] },
    environment: { type: "string", enum: ["local", "dev", "staging", "uat", "prod"] },
    domain: { type: ["string", "null"] },
    integrationKind: { type: "string", enum: ["backend", "bff", "frontend-public", "worker", "cron"] },
    requestedScopes: { type: "array", items: { type: "string" } },
    tokenMode: {
      type: "string",
      enum: ["STATIC", "REFRESHABLE"],
      description: "STATIC = cap mot access token co the co expiresAt. REFRESHABLE = cap access token ngan han + refresh token de app tu goi /v1/tokens/refresh."
    },
    accessTokenTtlDays: {
      type: ["number", "null"],
      description: "So ngay song cua access token. Bat buoc cho REFRESHABLE, tuy chon cho STATIC."
    },
    refreshTokenTtlDays: {
      type: ["number", "null"],
      description: "So ngay song cua refresh token. Chi dung cho REFRESHABLE."
    },
    notifyBeforeDays: {
      type: "number",
      description: "So ngay truoc khi token sap het han de worker reminder gui mail nhac."
    },
    defaultFolderPath: { type: "string" },
    additionalFolderPaths: { type: "array", items: { type: "string" } },
    defaultVisibility: fileVisibilityEnumSchema,
    usePresignedUpload: { type: "boolean" },
    notes: { type: ["string", "null"] },
    status: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"] },
    reviewNotes: { type: ["string", "null"] },
    approvedTokenId: { type: ["string", "null"] },
    approvedTokenName: { type: ["string", "null"] },
    approvedTokenExpiresAt: { type: ["string", "null"], format: "date-time" },
    approvedRefreshTokenId: { type: ["string", "null"] },
    approvedRefreshTokenName: { type: ["string", "null"] },
    approvedRefreshTokenExpiresAt: { type: ["string", "null"], format: "date-time" },
    approvedAt: { type: ["string", "null"], format: "date-time" },
    approvedByName: { type: ["string", "null"] },
    rejectedAt: { type: ["string", "null"], format: "date-time" },
    rejectedByName: { type: ["string", "null"] },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" }
  },
  example: {
    id: "obr_cmc9abcd0001a6h30x9xy123",
    appName: "CMS Portal",
    serviceSlug: "cms",
    teamName: "Content Platform",
    ownerName: "Nguyen Van A",
    ownerEmail: "owner@example.com",
    requestedByName: "Tran Thi B",
    requestedByEmail: "requester@example.com",
    environment: "prod",
    domain: "app.example.com",
    integrationKind: "backend",
    requestedScopes: ["upload:write", "file:read"],
    tokenMode: "STATIC",
    accessTokenTtlDays: null,
    refreshTokenTtlDays: null,
    notifyBeforeDays: 14,
    defaultFolderPath: "cms/articles",
    additionalFolderPaths: ["cms/banners"],
    defaultVisibility: "PRIVATE",
    usePresignedUpload: true,
    notes: "Dung cho bai viet, banner va tai lieu noi bo.",
    status: "PENDING",
    reviewNotes: null,
    approvedTokenId: null,
    approvedTokenName: null,
    approvedTokenExpiresAt: null,
    approvedAt: null,
    approvedByName: null,
    rejectedAt: null,
    rejectedByName: null,
    createdAt: "2026-04-18T06:55:00.000Z",
    updatedAt: "2026-04-18T06:55:00.000Z"
  }
} as const;

export const onboardingCreateRequestBodySchema = {
  type: "object",
  required: [
    "appName",
    "serviceSlug",
    "ownerName",
    "ownerEmail",
    "environment",
    "integrationKind",
    "requestedScopes",
    "defaultFolderPath"
  ],
  properties: {
    appName: { type: "string" },
    serviceSlug: { type: "string" },
    teamName: { type: ["string", "null"] },
    ownerName: { type: "string" },
    ownerEmail: { type: "string" },
    requestedByName: { type: ["string", "null"] },
    requestedByEmail: { type: ["string", "null"] },
    environment: { type: "string", enum: ["local", "dev", "staging", "uat", "prod"] },
    domain: { type: ["string", "null"] },
    integrationKind: { type: "string", enum: ["backend", "bff", "frontend-public", "worker", "cron"] },
    requestedScopes: { type: "array", items: { type: "string" }, minItems: 1 },
    tokenMode: {
      type: "string",
      enum: ["STATIC", "REFRESHABLE"],
      description: "Token mode admin muon cap khi approve request."
    },
    accessTokenTtlDays: {
      type: ["number", "null"],
      description: "So ngay song cua access token. Neu tokenMode=REFRESHABLE thi day la gia tri admin nen set ro."
    },
    refreshTokenTtlDays: {
      type: ["number", "null"],
      description: "So ngay song cua refresh token. Chi co y nghia khi tokenMode=REFRESHABLE."
    },
    notifyBeforeDays: {
      type: "number",
      description: "Nguong so ngay de reminder worker gui mail nhac truoc han."
    },
    defaultFolderPath: { type: "string" },
    additionalFolderPaths: { type: "array", items: { type: "string" } },
    defaultVisibility: fileVisibilityEnumSchema,
    usePresignedUpload: { type: "boolean" },
    notes: { type: ["string", "null"] }
  },
  example: {
    appName: "CMS Portal",
    serviceSlug: "cms",
    teamName: "Content Platform",
    ownerName: "Nguyen Van A",
    ownerEmail: "owner@example.com",
    requestedByName: "Tran Thi B",
    requestedByEmail: "requester@example.com",
    environment: "prod",
    domain: "app.example.com",
    integrationKind: "backend",
    requestedScopes: ["upload:write", "file:read"],
    tokenMode: "STATIC",
    accessTokenTtlDays: null,
    refreshTokenTtlDays: null,
    notifyBeforeDays: 14,
    defaultFolderPath: "cms/articles",
    additionalFolderPaths: ["cms/banners"],
    defaultVisibility: "PRIVATE",
    usePresignedUpload: true,
    notes: "Dung cho bai viet, banner va tai lieu noi bo."
  }
} as const;

export const onboardingApproveRequestSchema = {
  type: "object",
  properties: {
    purpose: { type: ["string", "null"] },
    scopes: { type: "array", items: { type: "string" }, minItems: 1 },
    tokenMode: { type: "string", enum: ["STATIC", "REFRESHABLE"] },
    accessTokenTtlDays: { type: ["number", "null"] },
    refreshTokenTtlDays: { type: ["number", "null"] },
    notifyBeforeDays: { type: "number" },
    expiresAt: { type: ["string", "null"], format: "date-time" },
    reviewNotes: { type: ["string", "null"] },
    defaultFolderPath: { type: "string" },
    additionalFolderPaths: { type: "array", items: { type: "string" } },
    defaultVisibility: fileVisibilityEnumSchema
  },
  example: {
    purpose: "media",
    scopes: ["upload:write", "file:read"],
    tokenMode: "REFRESHABLE",
    accessTokenTtlDays: 30,
    refreshTokenTtlDays: 180,
    notifyBeforeDays: 14,
    expiresAt: "2026-10-31T23:59:59.000Z",
    reviewNotes: "Approved for production rollout.",
    defaultFolderPath: "cms/articles",
    additionalFolderPaths: ["cms/banners"],
    defaultVisibility: "PRIVATE"
  }
} as const;

export const onboardingApprovalResponseSchema = {
  type: "object",
  required: ["request", "token", "accessToken", "tokenName", "tokenMode", "integrationKit", "emailDelivery", "docs"],
  properties: {
    request: onboardingRequestResponseSchema,
    token: { type: "string" },
    accessToken: { type: "string" },
    tokenName: { type: "string" },
    accessTokenExpiresAt: { type: ["string", "null"], format: "date-time", description: "Thoi diem access token duoc cap tu approve se het han." },
    tokenMode: { type: "string", enum: ["STATIC", "REFRESHABLE"], description: "Che do credentials da duoc admin cap." },
    refreshToken: { type: ["string", "null"], description: "Chi co khi approve theo mode REFRESHABLE." },
    refreshTokenName: { type: ["string", "null"], description: "Ten refresh token neu co." },
    refreshTokenExpiresAt: { type: ["string", "null"], format: "date-time", description: "Han cua refresh token neu co." },
    accessTokenTtlDays: { type: ["number", "null"], description: "TTL access token ma admin da cap cho request nay." },
    refreshTokenTtlDays: { type: ["number", "null"], description: "TTL refresh token ma admin da cap cho request nay." },
    notifyBeforeDays: { type: "number", description: "Nguong reminder mail da luu cho request nay." },
    integrationKit: { type: "string" },
    emailDelivery: {
      type: "object",
      required: ["status", "recipients"],
      properties: {
        status: { type: "string", enum: ["sent", "skipped", "failed"] },
        recipients: { type: "array", items: { type: "string" } },
        messageId: { type: "string" },
        reason: { type: "string" },
        error: { type: "string" }
      }
    },
    docs: {
      type: "object",
      required: ["baseUrl", "docsUrl", "integrationUrl", "onboardingUrl", "demoUrl"],
      properties: {
        baseUrl: { type: "string" },
        docsUrl: { type: "string" },
        integrationUrl: { type: "string" },
        onboardingUrl: { type: "string" },
        demoUrl: { type: "string" }
      }
    }
  },
  example: {
    request: {
      ...onboardingRequestResponseSchema.example,
      status: "APPROVED",
      approvedTokenId: "tok_exampleyyyyyyyyyyyyyyyyyy",
      approvedTokenName: "cms-prod-media",
      approvedTokenExpiresAt: "2026-10-31T23:59:59.000Z",
      approvedRefreshTokenId: "rft_examplezzzzzzzzzzzzzzzzzz",
      approvedRefreshTokenName: "cms-prod-media-refresh",
      approvedRefreshTokenExpiresAt: "2027-04-18T07:05:00.000Z",
      approvedAt: "2026-04-18T07:05:00.000Z",
      approvedByName: "bootstrap-admin"
    },
    token: "upl_example000.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    accessToken: "upl_example000.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    tokenName: "cms-prod-media",
    accessTokenExpiresAt: "2026-10-31T23:59:59.000Z",
    tokenMode: "REFRESHABLE",
    refreshToken: "upr_example000.xxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    refreshTokenName: "cms-prod-media-refresh",
    refreshTokenExpiresAt: "2027-04-18T07:05:00.000Z",
    accessTokenTtlDays: 30,
    refreshTokenTtlDays: 180,
    notifyBeforeDays: 14,
    integrationKit: "# Upload Service Integration Kit\n- tokenMode: REFRESHABLE\n- accessTokenExpiresAt: 2026-10-31T23:59:59.000Z\n...",
    emailDelivery: {
      status: "sent",
      recipients: ["owner@example.com", "requester@example.com"],
      messageId: "<demo-message-id@upload-service>"
    },
    docs: {
      baseUrl: "https://upload.example.com",
      docsUrl: "https://upload.example.com/docs",
      integrationUrl: "https://upload.example.com/integration",
      onboardingUrl: "https://upload.example.com/",
      demoUrl: "https://upload-demo.example.com"
    }
  }
} as const;

export const onboardingRejectionBodySchema = {
  type: "object",
  required: ["reviewNotes"],
  properties: {
    reviewNotes: { type: "string", minLength: 2 }
  },
  example: {
    reviewNotes: "Need to split this request into separate prod and staging tokens."
  }
} as const;

export const fileVariantSchema = {
  type: "object",
  required: ["id", "kind", "mimeType", "sizeBytes", "bucket", "objectKey", "createdAt"],
  properties: {
    id: { type: "string" },
    kind: { type: "string", enum: ["PREVIEW", "COMPRESSED"] },
    mimeType: { type: "string" },
    sizeBytes: { type: "number" },
    bucket: { type: "string" },
    objectKey: { type: "string" },
    width: { type: ["number", "null"] },
    height: { type: ["number", "null"] },
    createdAt: { type: "string", format: "date-time" }
  },
  example: {
    id: "variant_cmc8yw8x50002a6h3ftqd4vsm",
    kind: "PREVIEW",
    mimeType: "image/webp",
    sizeBytes: 42118,
    bucket: "my-media-bucket",
    objectKey: "avatars/2026/04/16/3b66cd5d-1f9a-4a98-8e84-preview.webp",
    width: 1200,
    height: 800,
    createdAt: "2026-04-16T09:02:00.000Z"
  }
} as const;

export const fileResponseSchema = {
  type: "object",
  required: [
    "id",
    "originalFilename",
    "folderPath",
    "mimeType",
    "sizeBytes",
    "checksumSha256",
    "bucket",
    "objectKey",
    "status",
    "visibility",
    "isImage",
    "compressRequested",
    "createdAt",
    "updatedAt",
    "variants"
  ],
  properties: {
    id: { type: "string" },
    originalFilename: { type: "string" },
    folderPath: { type: "string" },
    tags: { type: "array", items: { type: "string" } },
    mimeType: { type: "string" },
    sizeBytes: { type: "number" },
    checksumSha256: { type: "string" },
    bucket: { type: "string" },
    objectKey: { type: "string" },
    status: { type: "string", enum: ["PENDING_UPLOAD", "PROCESSING", "READY", "FAILED"] },
    visibility: fileVisibilityEnumSchema,
    isImage: { type: "boolean" },
    sourceService: { type: ["string", "null"] },
    compressRequested: { type: "boolean" },
    perceptualHash: { type: ["string", "null"] },
    duplicateOfId: { type: ["string", "null"] },
    deletedAt: { type: ["string", "null"], format: "date-time" },
    deletedByService: { type: ["string", "null"] },
    metadata: { type: ["object", "array", "string", "number", "boolean", "null"] },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
    variants: { type: "array", items: fileVariantSchema }
  },
  example: {
    id: "file_cmc8yw7ly0001a6h3sptqj6rx",
    originalFilename: "contract.png",
    folderPath: "avatars",
    tags: ["invoice", "approved"],
    mimeType: "image/png",
    sizeBytes: 128432,
    checksumSha256: "b62d0a3a2fd8f70eccefd5c3f2f9f6a8f2da7c72f8d09fe8bb7aa4df1a3e6a89",
    bucket: "my-media-bucket",
    objectKey: "avatars/2026/04/16/3b66cd5d-1f9a-4a98-8e84-original.png",
    status: "READY",
    visibility: "PRIVATE",
    isImage: true,
    sourceService: "media-service",
    compressRequested: true,
    perceptualHash: null,
    duplicateOfId: null,
    deletedAt: null,
    deletedByService: null,
    metadata: {
      image: {
        width: 1200,
        height: 800
      }
    },
    createdAt: "2026-04-16T09:02:00.000Z",
    updatedAt: "2026-04-16T09:02:02.000Z",
    variants: [
      {
        id: "variant_cmc8yw8x50002a6h3ftqd4vsm",
        kind: "PREVIEW",
        mimeType: "image/webp",
        sizeBytes: 42118,
        bucket: "my-media-bucket",
        objectKey: "avatars/2026/04/16/3b66cd5d-1f9a-4a98-8e84-preview.webp",
        width: 1200,
        height: 800,
        createdAt: "2026-04-16T09:02:01.000Z"
      },
      {
        id: "variant_cmc8yw9e60003a6h3v3nkg1az",
        kind: "COMPRESSED",
        mimeType: "image/webp",
        sizeBytes: 33112,
        bucket: "my-media-bucket",
        objectKey: "avatars/2026/04/16/3b66cd5d-1f9a-4a98-8e84-compressed.webp",
        width: 1200,
        height: 800,
        createdAt: "2026-04-16T09:02:02.000Z"
      }
    ]
  }
} as const;

export const folderPolicyResponseSchema = {
  type: "object",
  required: ["id", "folderPath", "readServiceNames", "manageServiceNames", "createdAt", "updatedAt"],
  properties: {
    id: { type: "string" },
    folderPath: { type: "string" },
    readServiceNames: { type: "array", items: { type: "string" } },
    manageServiceNames: { type: "array", items: { type: "string" } },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" }
  },
  example: {
    id: "policy_cmc8yw7ly0001a6h3sptqj6rx",
    folderPath: "sensitive/hr",
    readServiceNames: ["hr-portal"],
    manageServiceNames: ["hr-service"],
    createdAt: "2026-04-17T10:00:00.000Z",
    updatedAt: "2026-04-17T10:00:00.000Z"
  }
} as const;

export const bulkActionResponseSchema = {
  type: "object",
  required: ["processedCount", "items"],
  properties: {
    processedCount: { type: "number" },
    items: { type: "array", items: fileResponseSchema }
  },
  example: {
    processedCount: 2,
    items: [fileResponseSchema.example, fileResponseSchema.example]
  }
} as const;

export const folderListItemSchema = {
  type: "object",
  required: ["name", "path", "fileCount"],
  properties: {
    name: { type: "string" },
    path: { type: "string" },
    fileCount: { type: "number" }
  },
  example: {
    name: "2026",
    path: "docs/invoices/2026",
    fileCount: 3
  }
} as const;

export const fileBrowserResponseSchema = {
  type: "object",
  required: ["folderPath", "folderCount", "fileCount", "totalFileCount", "page", "pageSize", "totalPages", "sortBy", "sortOrder", "folders", "files"],
  properties: {
    folderPath: { type: "string" },
    folderCount: { type: "number" },
    fileCount: { type: "number" },
    totalFileCount: { type: "number" },
    page: { type: "number" },
    pageSize: { type: "number" },
    totalPages: { type: "number" },
    sortBy: { type: "string", enum: ["createdAt", "updatedAt", "originalFilename", "sizeBytes"] },
    sortOrder: { type: "string", enum: ["asc", "desc"] },
    folders: {
      type: "array",
      items: folderListItemSchema
    },
    files: {
      type: "array",
      items: fileResponseSchema
    }
  },
  example: {
    folderPath: "docs/invoices",
    folderCount: 1,
    fileCount: 1,
    totalFileCount: 3,
    page: 1,
    pageSize: 1,
    totalPages: 3,
    sortBy: "createdAt",
    sortOrder: "desc",
    folders: [
      {
        name: "2026",
        path: "docs/invoices/2026",
        fileCount: 3
      }
    ],
    files: [
      {
        ...fileResponseSchema.example,
        folderPath: "docs/invoices"
      }
    ]
  }
} as const;

export const signedUrlResponseSchema = {
  type: "object",
  required: ["url", "expiresInSeconds"],
  properties: {
    url: { type: "string" },
    expiresInSeconds: { type: "number" },
    variant: { type: "string" },
    accessMode: fileVisibilityEnumSchema
  },
  example: {
    url: "https://s3.example.com/my-media-bucket/avatars/2026/04/16/preview.webp?X-Amz-Algorithm=AWS4-HMAC-SHA256",
    expiresInSeconds: 900,
    variant: "PREVIEW",
    accessMode: "PRIVATE"
  }
} as const;

export const presignUploadResponseSchema = {
  type: "object",
  required: ["objectKey", "uploadUrl", "expiresInSeconds"],
  properties: {
    objectKey: { type: "string" },
    uploadUrl: { type: "string" },
    expiresInSeconds: { type: "number" }
  },
  example: {
    objectKey: "docs/2026/04/16/7b4d16c2-f7d6-44bc-bf7b-original.pdf",
    uploadUrl: "https://s3.example.com/my-media-bucket/docs/2026/04/16/7b4d16c2-f7d6-44bc-bf7b-original.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256",
    expiresInSeconds: 900
  }
} as const;

export const deletionResponseSchema = {
  type: "object",
  required: ["deleted", "id"],
  properties: {
    deleted: { type: "boolean" },
    id: { type: "string" }
  },
  example: {
    deleted: true,
    id: "file_cmc8yw7ly0001a6h3sptqj6rx"
  }
} as const;

export const trashPurgeResponseSchema = {
  type: "object",
  required: ["processedCount", "retentionDays", "batchSize", "cutoffAt", "deletedIds"],
  properties: {
    processedCount: { type: "number" },
    retentionDays: { type: "number" },
    batchSize: { type: "number" },
    cutoffAt: { type: "string", format: "date-time" },
    deletedIds: { type: "array", items: { type: "string" } }
  },
  example: {
    processedCount: 2,
    retentionDays: 30,
    batchSize: 100,
    cutoffAt: "2026-03-19T00:00:00.000Z",
    deletedIds: ["file_a", "file_b"]
  }
} as const;

export const healthResponseSchema = {
  type: "object",
  required: ["status", "service", "timestamp"],
  properties: {
    status: { type: "string" },
    service: { type: "string" },
    timestamp: { type: "string", format: "date-time" }
  },
  example: {
    status: "ok",
    service: "upload-service",
    timestamp: "2026-04-16T09:10:00.000Z"
  }
} as const;

export const exampleValues = {
  createTokenRequest: {
    name: "media-service",
    scopes: ["upload:write", "file:read", "file:delete"],
    expiresAt: "2026-12-31T23:59:59.000Z"
  },
  rotateTokenRequest: {
    scopes: ["upload:write", "file:read", "file:read:sensitive"],
    expiresAt: "2027-01-31T23:59:59.000Z"
  },
  refreshTokenRequest: refreshTokenRequestSchema.example,
  adminLoginRequest: {
    password: "your-admin-password"
  },
  presignUploadRequest: {
    filename: "invoice-2026-04.pdf",
    contentType: "application/pdf",
    folder: "docs/invoices",
    tags: ["invoice", "2026"],
    visibility: "PRIVATE"
  },
  registerUploadRequest: {
    objectKey: "docs/invoices/2026/04/16/7b4d16c2-f7d6-44bc-bf7b-original.pdf",
    originalFilename: "invoice-2026-04.pdf",
    folderPath: "docs/invoices",
    tags: ["invoice", "2026"],
    mimeType: "application/pdf",
    checksumSha256: "e4f5d8769e5a9b51a0f620f28d7cc6f3b3fbe6b69ef0b9a01b4ef9fa1f7fe3b4",
    sourceService: "billing-service",
    compressImage: false,
    visibility: "PRIVATE"
  },
  moveFileRequest: {
    folderPath: "docs/approved"
  },
  renameFileRequest: {
    originalFilename: "invoice-approved.pdf"
  },
  updateTagsRequest: {
    tags: ["invoice", "approved"]
  },
  folderPolicyRequest: {
    folderPath: "sensitive/hr",
    readServiceNames: ["hr-portal"],
    manageServiceNames: ["hr-service"]
  },
  onboardingRequestCreate: onboardingCreateRequestBodySchema.example,
  onboardingApprovalRequest: onboardingApproveRequestSchema.example,
  purgeTrashRequest: {
    retentionDays: 30,
    batchSize: 100
  },
  deleteFileResponse: {
    deleted: true,
    id: "file_cmc8yw7ly0001a6h3sptqj6rx"
  }
} as const;

export const integrationExamples = {
  auth: {
    bootstrapHeader: {
      Authorization: "Bearer <BOOTSTRAP_ADMIN_TOKEN>"
    },
    serviceHeader: {
      Authorization: "Bearer upl_xxx.yyy"
    }
  },
  createToken: {
    request: {
      method: "POST",
      url: "/v1/tokens",
      headers: {
        Authorization: "Bearer <BOOTSTRAP_ADMIN_TOKEN>",
        "Content-Type": "application/json"
      },
      body: exampleValues.createTokenRequest
    },
    response: tokenResponseSchema.example
  },
  rotateToken: {
    request: {
      method: "POST",
      url: "/v1/tokens/<tokenId>/rotate",
      headers: {
        Authorization: "Bearer <BOOTSTRAP_ADMIN_TOKEN>",
        "Content-Type": "application/json"
      },
      body: exampleValues.rotateTokenRequest
    },
    response: tokenResponseSchema.example
  },
  refreshToken: {
    request: {
      method: "POST",
      url: "/v1/tokens/refresh",
      headers: {
        "Content-Type": "application/json"
      },
      body: exampleValues.refreshTokenRequest
    },
    response: refreshTokenResponseSchema.example
  },
  adminLogin: {
    request: {
      method: "POST",
      url: "/v1/admin/session/login",
      headers: {
        "Content-Type": "application/json"
      },
      body: exampleValues.adminLoginRequest
    },
    response: adminSessionLoginResponseSchema.example
  },
  createOnboardingRequest: {
    request: {
      method: "POST",
      url: "/v1/onboarding-requests",
      headers: {
        "Content-Type": "application/json"
      },
      body: exampleValues.onboardingRequestCreate
    },
    response: onboardingRequestResponseSchema.example
  },
  approveOnboardingRequest: {
    request: {
      method: "POST",
      url: "/v1/onboarding-requests/<requestId>/approve",
      headers: {
        Authorization: "Bearer <BOOTSTRAP_ADMIN_TOKEN>",
        "Content-Type": "application/json"
      },
      body: exampleValues.onboardingApprovalRequest
    },
    response: onboardingApprovalResponseSchema.example
  },
  deleteOnboardingRequest: {
    request: {
      method: "DELETE",
      url: "/v1/onboarding-requests/<requestId>",
      headers: {
        Authorization: "Bearer <BOOTSTRAP_ADMIN_TOKEN>"
      }
    },
    response: onboardingRequestDeletionSchema.example
  },
  directUpload: {
    recommendedFor: "Small or medium internal uploads where routing the file body through the Upload Service API is acceptable.",
    largeFileNote:
      "For heavy images or documents, especially around 80 MB, prefer the presignedUpload flow so the binary goes directly to S3-compatible storage.",
    request: {
      method: "POST",
      url: "/v1/files/upload",
      headers: {
        Authorization: "Bearer upl_xxx.yyy"
      },
      multipart: {
        file: "<binary-file>",
        folder: "avatars",
        sourceService: "media-service",
        compressImage: "true",
        tags: "invoice,approved",
        visibility: "PRIVATE"
      }
    },
    response: fileResponseSchema.example
  },
  folderPolicy: {
    request: {
      method: "PUT",
      url: "/v1/folder-policies",
      headers: {
        Authorization: "Bearer <BOOTSTRAP_ADMIN_TOKEN>",
        "Content-Type": "application/json"
      },
      body: exampleValues.folderPolicyRequest
    },
    response: folderPolicyResponseSchema.example
  },
  deleteFolderPolicy: {
    request: {
      method: "DELETE",
      url: "/v1/folder-policies/<policyId>",
      headers: {
        Authorization: "Bearer <BOOTSTRAP_ADMIN_TOKEN>"
      }
    },
    response: deletionResponseSchema.example
  },
  presignedUpload: {
    recommendedFor: "Large files, browser/mobile uploads, and image workflows that should not stream heavy binaries through the API server.",
    flow:
      "1) create presigned URL, 2) PUT the binary to uploadUrl, 3) register metadata with objectKey. For images, preview/compressed variants are created by the Redis/BullMQ worker after registration.",
    responseTimingNote:
      "register-upload can return status PROCESSING for images while background variants are being generated. Poll GET /v1/files/<fileId> or retry preview-url when the app needs generated variants.",
    step1_presign: {
      request: {
        method: "POST",
        url: "/v1/files/presign-upload",
        headers: {
          Authorization: "Bearer upl_xxx.yyy",
          "Content-Type": "application/json"
        },
      body: exampleValues.presignUploadRequest
    },
    response: presignUploadResponseSchema.example
  },
    step2_put_object: {
      request: {
        method: "PUT",
        url: "<uploadUrl from step1>",
        headers: {
          "Content-Type": "application/pdf"
        },
        body: "<binary-file>"
      }
    },
    step3_register: {
      request: {
        method: "POST",
        url: "/v1/files/register-upload",
        headers: {
          Authorization: "Bearer upl_xxx.yyy",
          "Content-Type": "application/json"
        },
        body: exampleValues.registerUploadRequest
      },
      response: fileResponseSchema.example
    }
  },
  readFileMetadata: {
    request: {
      method: "GET",
      url: "/v1/files/<fileId>",
      headers: {
        Authorization: "Bearer upl_xxx.yyy"
      }
    },
    response: fileResponseSchema.example
  },
  browseFolder: {
    request: {
      method: "GET",
      url: "/v1/files?folderPath=docs/invoices&tag=approved&metadataKey=registeredVia&metadataValue=presigned-upload&sortBy=updatedAt&sortOrder=desc&page=1&pageSize=20&includeDeleted=false",
      headers: {
        Authorization: "Bearer upl_xxx.yyy"
      }
    },
    response: fileBrowserResponseSchema.example
  },
  purgeTrash: {
    request: {
      method: "POST",
      url: "/v1/files/trash/purge",
      headers: {
        Authorization: "Bearer <BOOTSTRAP_ADMIN_TOKEN>",
        "Content-Type": "application/json"
      },
      body: exampleValues.purgeTrashRequest
    },
    response: trashPurgeResponseSchema.example
  },
  getPreviewUrl: {
    request: {
      method: "GET",
      url: "/v1/files/<fileId>/preview-url",
      headers: {
        Authorization: "Bearer upl_xxx.yyy"
      }
    },
    response: signedUrlResponseSchema.example
  },
  deleteFile: {
    request: {
      method: "DELETE",
      url: "/v1/files/<fileId>",
      headers: {
        Authorization: "Bearer upl_xxx.yyy"
      }
    },
    response: deletionResponseSchema.example
  }
} as const;
