/* eslint-disable */
// Generated from openapi/upload-service.openapi.json. Do not edit manually.



export type GetHealthResponse = { "status": string; "service": string; "timestamp": string; };

export type LoginAdminSessionRequest = { "password": string; };

export type LoginAdminSessionResponse = { "token": string; "expiresAt": string; "name": string; "scopes": Array<string>; };

export type GetAdminSessionProfileResponse = { "name": string; "scopes": Array<string>; };

export type GetAdminSmtpSettingsResponse = { "enabled": boolean; "host"?: null | string; "port"?: null | number; "secure": boolean; "username"?: null | string; "hasPassword": boolean; "fromEmail"?: null | string; "fromName"?: null | string; "replyToEmail"?: null | string; "rejectUnauthorized": boolean; "updatedByName"?: null | string; "updatedAt"?: null | string; };

export type UpdateAdminSmtpSettingsRequest = { "enabled": boolean; "host": string; "port": number; "secure": boolean; "username"?: string | null; "password"?: string | null; "clearPassword"?: boolean; "fromEmail": string; "fromName"?: string | null; "replyToEmail"?: string | null; "rejectUnauthorized": boolean; };

export type UpdateAdminSmtpSettingsResponse = { "enabled": boolean; "host"?: null | string; "port"?: null | number; "secure": boolean; "username"?: null | string; "hasPassword": boolean; "fromEmail"?: null | string; "fromName"?: null | string; "replyToEmail"?: null | string; "rejectUnauthorized": boolean; "updatedByName"?: null | string; "updatedAt"?: null | string; };

export type SendAdminSmtpTestEmailRequest = { "recipient": string; };

export type SendAdminSmtpTestEmailResponse = { "status": "sent" | "skipped" | "failed"; "recipients": Array<string>; "messageId"?: string; "reason"?: string; "error"?: string; };

export type CreateApiTokenRequest = { "name": string; "scopes": Array<string>; "expiresAt"?: string | null; };

export type CreateApiTokenResponse = { "id": string; "name": string; "prefix": string; "scopes": Array<string>; "mode": "STATIC" | "REFRESHABLE"; "isActive": boolean; "expiresAt"?: null | string; "token": string; "createdAt": string; };

export type ListApiTokensResponse = Array<{ "id": string; "name": string; "prefix": string; "scopes": Array<string>; "mode": "STATIC" | "REFRESHABLE"; "isActive": boolean; "expiresAt"?: null | string; "lastUsedAt"?: null | string; "revokedAt"?: null | string; "rotatedAt"?: null | string; "replacedByTokenId"?: null | string; "createdAt": string; }>;

export type RotateApiTokenParams = { "id": string; };

export type RotateApiTokenRequest = { "scopes"?: Array<string>; "expiresAt"?: string | null; };

export type RotateApiTokenResponse = { "id": string; "name": string; "prefix": string; "scopes": Array<string>; "mode": "STATIC" | "REFRESHABLE"; "isActive": boolean; "expiresAt"?: null | string; "token": string; "createdAt": string; };

export type RevokeApiTokenParams = { "id": string; };

export type RevokeApiTokenResponse = { "id": string; "isActive": boolean; "revokedAt"?: null | string; };

export type RefreshApiTokenRequest = { "refreshToken": string; };

export type RefreshApiTokenResponse = { "token": string; "accessToken": string; "accessTokenExpiresAt": null | string; "tokenName": string; "refreshToken": string; "refreshTokenName": string; "refreshTokenExpiresAt": string; "scopes": Array<string>; "mode": "REFRESHABLE"; "createdAt": string; };

export type CreateOnboardingRequestRequest = { "appName": string; "serviceSlug": string; "teamName"?: string | null; "ownerName": string; "ownerEmail": string; "requestedByName"?: string | null; "requestedByEmail"?: string | null; "environment": "local" | "dev" | "staging" | "uat" | "prod"; "domain"?: string | null; "integrationKind": "backend" | "bff" | "frontend-public" | "worker" | "cron"; "requestedScopes": Array<string>; "tokenMode"?: "STATIC" | "REFRESHABLE"; "accessTokenTtlDays"?: number | null; "refreshTokenTtlDays"?: number | null; "notifyBeforeDays"?: number; "defaultFolderPath": string; "additionalFolderPaths"?: Array<string>; "defaultVisibility"?: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "usePresignedUpload"?: boolean; "notes"?: string | null; };

export type CreateOnboardingRequestResponse = { "id": string; "appName": string; "serviceSlug": string; "teamName"?: null | string; "ownerName": string; "ownerEmail": string; "requestedByName"?: null | string; "requestedByEmail"?: null | string; "environment": "local" | "dev" | "staging" | "uat" | "prod"; "domain"?: null | string; "integrationKind": "backend" | "bff" | "frontend-public" | "worker" | "cron"; "requestedScopes": Array<string>; "tokenMode"?: "STATIC" | "REFRESHABLE"; "accessTokenTtlDays"?: null | number; "refreshTokenTtlDays"?: null | number; "notifyBeforeDays"?: number; "defaultFolderPath": string; "additionalFolderPaths": Array<string>; "defaultVisibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "usePresignedUpload": boolean; "notes"?: null | string; "status": "PENDING" | "APPROVED" | "REJECTED"; "reviewNotes"?: null | string; "approvedTokenId"?: null | string; "approvedTokenName"?: null | string; "approvedTokenExpiresAt"?: null | string; "approvedRefreshTokenId"?: null | string; "approvedRefreshTokenName"?: null | string; "approvedRefreshTokenExpiresAt"?: null | string; "approvedAt"?: null | string; "approvedByName"?: null | string; "rejectedAt"?: null | string; "rejectedByName"?: null | string; "createdAt": string; "updatedAt": string; };

export type ListOnboardingRequestsResponse = Array<{ "id": string; "appName": string; "serviceSlug": string; "teamName"?: null | string; "ownerName": string; "ownerEmail": string; "requestedByName"?: null | string; "requestedByEmail"?: null | string; "environment": "local" | "dev" | "staging" | "uat" | "prod"; "domain"?: null | string; "integrationKind": "backend" | "bff" | "frontend-public" | "worker" | "cron"; "requestedScopes": Array<string>; "tokenMode"?: "STATIC" | "REFRESHABLE"; "accessTokenTtlDays"?: null | number; "refreshTokenTtlDays"?: null | number; "notifyBeforeDays"?: number; "defaultFolderPath": string; "additionalFolderPaths": Array<string>; "defaultVisibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "usePresignedUpload": boolean; "notes"?: null | string; "status": "PENDING" | "APPROVED" | "REJECTED"; "reviewNotes"?: null | string; "approvedTokenId"?: null | string; "approvedTokenName"?: null | string; "approvedTokenExpiresAt"?: null | string; "approvedRefreshTokenId"?: null | string; "approvedRefreshTokenName"?: null | string; "approvedRefreshTokenExpiresAt"?: null | string; "approvedAt"?: null | string; "approvedByName"?: null | string; "rejectedAt"?: null | string; "rejectedByName"?: null | string; "createdAt": string; "updatedAt": string; }>;

export type GetOnboardingRequestParams = { "id": string; };

export type GetOnboardingRequestResponse = { "id": string; "appName": string; "serviceSlug": string; "teamName"?: null | string; "ownerName": string; "ownerEmail": string; "requestedByName"?: null | string; "requestedByEmail"?: null | string; "environment": "local" | "dev" | "staging" | "uat" | "prod"; "domain"?: null | string; "integrationKind": "backend" | "bff" | "frontend-public" | "worker" | "cron"; "requestedScopes": Array<string>; "tokenMode"?: "STATIC" | "REFRESHABLE"; "accessTokenTtlDays"?: null | number; "refreshTokenTtlDays"?: null | number; "notifyBeforeDays"?: number; "defaultFolderPath": string; "additionalFolderPaths": Array<string>; "defaultVisibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "usePresignedUpload": boolean; "notes"?: null | string; "status": "PENDING" | "APPROVED" | "REJECTED"; "reviewNotes"?: null | string; "approvedTokenId"?: null | string; "approvedTokenName"?: null | string; "approvedTokenExpiresAt"?: null | string; "approvedRefreshTokenId"?: null | string; "approvedRefreshTokenName"?: null | string; "approvedRefreshTokenExpiresAt"?: null | string; "approvedAt"?: null | string; "approvedByName"?: null | string; "rejectedAt"?: null | string; "rejectedByName"?: null | string; "createdAt": string; "updatedAt": string; };

export type DeleteOnboardingRequestParams = { "id": string; };

export type DeleteOnboardingRequestResponse = { "id": string; "deleted": boolean; "revokedTokenFamily": boolean; };

export type ApproveOnboardingRequestParams = { "id": string; };

export type ApproveOnboardingRequestRequest = { "purpose"?: string | null; "scopes"?: Array<string>; "tokenMode"?: "STATIC" | "REFRESHABLE"; "accessTokenTtlDays"?: number | null; "refreshTokenTtlDays"?: number | null; "notifyBeforeDays"?: number; "expiresAt"?: string | null; "reviewNotes"?: string | null; "defaultFolderPath"?: string; "additionalFolderPaths"?: Array<string>; "defaultVisibility"?: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; };

export type ApproveOnboardingRequestResponse = { "request": { "id": string; "appName": string; "serviceSlug": string; "teamName"?: null | string; "ownerName": string; "ownerEmail": string; "requestedByName"?: null | string; "requestedByEmail"?: null | string; "environment": "local" | "dev" | "staging" | "uat" | "prod"; "domain"?: null | string; "integrationKind": "backend" | "bff" | "frontend-public" | "worker" | "cron"; "requestedScopes": Array<string>; "tokenMode"?: "STATIC" | "REFRESHABLE"; "accessTokenTtlDays"?: null | number; "refreshTokenTtlDays"?: null | number; "notifyBeforeDays"?: number; "defaultFolderPath": string; "additionalFolderPaths": Array<string>; "defaultVisibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "usePresignedUpload": boolean; "notes"?: null | string; "status": "PENDING" | "APPROVED" | "REJECTED"; "reviewNotes"?: null | string; "approvedTokenId"?: null | string; "approvedTokenName"?: null | string; "approvedTokenExpiresAt"?: null | string; "approvedRefreshTokenId"?: null | string; "approvedRefreshTokenName"?: null | string; "approvedRefreshTokenExpiresAt"?: null | string; "approvedAt"?: null | string; "approvedByName"?: null | string; "rejectedAt"?: null | string; "rejectedByName"?: null | string; "createdAt": string; "updatedAt": string; }; "token": string; "accessToken": string; "tokenName": string; "accessTokenExpiresAt"?: null | string; "tokenMode": "STATIC" | "REFRESHABLE"; "refreshToken"?: null | string; "refreshTokenName"?: null | string; "refreshTokenExpiresAt"?: null | string; "accessTokenTtlDays"?: null | number; "refreshTokenTtlDays"?: null | number; "notifyBeforeDays"?: number; "integrationKit": string; "emailDelivery": { "status": "sent" | "skipped" | "failed"; "recipients": Array<string>; "messageId"?: string; "reason"?: string; "error"?: string; }; "docs": { "baseUrl": string; "docsUrl": string; "integrationUrl": string; "onboardingUrl": string; "demoUrl": string; }; };

export type RejectOnboardingRequestParams = { "id": string; };

export type RejectOnboardingRequestRequest = { "reviewNotes": string; };

export type RejectOnboardingRequestResponse = { "id": string; "appName": string; "serviceSlug": string; "teamName"?: null | string; "ownerName": string; "ownerEmail": string; "requestedByName"?: null | string; "requestedByEmail"?: null | string; "environment": "local" | "dev" | "staging" | "uat" | "prod"; "domain"?: null | string; "integrationKind": "backend" | "bff" | "frontend-public" | "worker" | "cron"; "requestedScopes": Array<string>; "tokenMode"?: "STATIC" | "REFRESHABLE"; "accessTokenTtlDays"?: null | number; "refreshTokenTtlDays"?: null | number; "notifyBeforeDays"?: number; "defaultFolderPath": string; "additionalFolderPaths": Array<string>; "defaultVisibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "usePresignedUpload": boolean; "notes"?: null | string; "status": "PENDING" | "APPROVED" | "REJECTED"; "reviewNotes"?: null | string; "approvedTokenId"?: null | string; "approvedTokenName"?: null | string; "approvedTokenExpiresAt"?: null | string; "approvedRefreshTokenId"?: null | string; "approvedRefreshTokenName"?: null | string; "approvedRefreshTokenExpiresAt"?: null | string; "approvedAt"?: null | string; "approvedByName"?: null | string; "rejectedAt"?: null | string; "rejectedByName"?: null | string; "createdAt": string; "updatedAt": string; };

export type UploadFileRequest = FormData;

export type UploadFileResponse = { "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; };

export type ListFilesByFolderResponse = { "folderPath": string; "folderCount": number; "fileCount": number; "totalFileCount": number; "page": number; "pageSize": number; "totalPages": number; "sortBy": "createdAt" | "updatedAt" | "originalFilename" | "sizeBytes"; "sortOrder": "asc" | "desc"; "folders": Array<{ "name": string; "path": string; "fileCount": number; }>; "files": Array<{ "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; }>; };

export type ListFolderPoliciesResponse = Array<{ "id": string; "folderPath": string; "readServiceNames": Array<string>; "manageServiceNames": Array<string>; "createdAt": string; "updatedAt": string; }>;

export type UpsertFolderPolicyRequest = { "folderPath": string; "readServiceNames"?: Array<string>; "manageServiceNames"?: Array<string>; };

export type UpsertFolderPolicyResponse = { "id": string; "folderPath": string; "readServiceNames": Array<string>; "manageServiceNames": Array<string>; "createdAt": string; "updatedAt": string; };

export type DeleteFolderPolicyParams = { "id": string; };

export type DeleteFolderPolicyResponse = { "deleted": boolean; "id": string; };

export type PurgeExpiredTrashRequest = { "retentionDays"?: number; "batchSize"?: number; };

export type PurgeExpiredTrashResponse = { "processedCount": number; "retentionDays": number; "batchSize": number; "cutoffAt": string; "deletedIds": Array<string>; };

export type CreatePresignedUploadRequest = { "filename": string; "contentType": string; "folder"?: string; "tags"?: Array<string>; "visibility"?: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; };

export type CreatePresignedUploadResponse = { "objectKey": string; "uploadUrl": string; "expiresInSeconds": number; };

export type RegisterUploadedObjectRequest = { "objectKey": string; "originalFilename": string; "folderPath"?: string; "tags"?: Array<string>; "mimeType"?: string; "checksumSha256": string; "sourceService"?: string; "compressImage": boolean; "visibility"?: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; };

export type RegisterUploadedObjectResponse = { "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; };

export type BulkMoveFilesRequest = { "ids": Array<string>; "folderPath": string; };

export type BulkMoveFilesResponse = { "processedCount": number; "items": Array<{ "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; }>; };

export type BulkTrashFilesRequest = { "ids": Array<string>; "reason"?: string; };

export type BulkTrashFilesResponse = { "processedCount": number; "items": Array<{ "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; }>; };

export type BulkRestoreFilesRequest = { "ids": Array<string>; };

export type BulkRestoreFilesResponse = { "processedCount": number; "items": Array<{ "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; }>; };

export type BulkUpdateFileTagsRequest = { "ids": Array<string>; "tags": Array<string>; };

export type BulkUpdateFileTagsResponse = { "processedCount": number; "items": Array<{ "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; }>; };

export type GetFileDetailsParams = { "id": string; };

export type GetFileDetailsResponse = { "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; };

export type DeleteFileParams = { "id": string; };

export type DeleteFileResponse = { "deleted": boolean; "id": string; };

export type MoveFileToFolderParams = { "id": string; };

export type MoveFileToFolderRequest = { "folderPath": string; };

export type MoveFileToFolderResponse = { "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; };

export type RenameFileParams = { "id": string; };

export type RenameFileRequest = { "originalFilename": string; };

export type RenameFileResponse = { "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; };

export type UpdateFileTagsParams = { "id": string; };

export type UpdateFileTagsRequest = { "tags": Array<string>; };

export type UpdateFileTagsResponse = { "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; };

export type TrashFileParams = { "id": string; };

export type TrashFileRequest = { "reason"?: string; };

export type TrashFileResponse = { "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; };

export type RestoreFileParams = { "id": string; };

export type RestoreFileResponse = { "id": string; "originalFilename": string; "folderPath": string; "tags"?: Array<string>; "mimeType": string; "sizeBytes": number; "checksumSha256": string; "bucket": string; "objectKey": string; "status": "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED"; "visibility": "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; "isImage": boolean; "sourceService"?: null | string; "compressRequested": boolean; "perceptualHash"?: null | string; "duplicateOfId"?: null | string; "deletedAt"?: null | string; "deletedByService"?: null | string; "metadata"?: null | Record<string, unknown> | unknown | string | number | boolean; "createdAt": string; "updatedAt": string; "variants": Array<{ "id": string; "kind": "PREVIEW" | "COMPRESSED"; "mimeType": string; "sizeBytes": number; "bucket": string; "objectKey": string; "width"?: null | number; "height"?: null | number; "createdAt": string; }>; };

export type GetFilePreviewUrlParams = { "id": string; };

export type GetFilePreviewUrlResponse = { "url": string; "expiresInSeconds": number; "variant"?: string; "accessMode"?: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; };

export type GetFileDownloadUrlParams = { "id": string; };

export type GetFileDownloadUrlResponse = { "url": string; "expiresInSeconds": number; "variant"?: string; "accessMode"?: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE"; };

export type ProcessStoredFileOcrParams = { "id": string; };

export type ProcessStoredFileOcrRequest = { "type"?: "raw" | "cccd" | "document"; "force"?: boolean; };

export type ProcessStoredFileOcrResponse = { "success"?: boolean; "data"?: { "id"?: string; "rawText"?: string; "structured"?: Record<string, unknown>; "confidence"?: number; "ocrEngine"?: string; "processedAt"?: string; }; };

export type GetIntegrationExamplesResponse = Record<string, unknown>;

export type GetIntegrationLandingPageResponse = string;

export type GetIntegrationOnboardingPageResponse = string;

export type GetIntegrationOnboardingAdminPageResponse = string;

export interface RequestOptions {
  headers?: HeadersInit;
  signal?: AbortSignal;
  token?: string;
}

export class UploadServiceApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "UploadServiceApiError";
    this.status = status;
    this.body = body;
  }
}

export interface UploadServiceClientOptions {
  baseUrl: string;
  token?: string | (() => string | undefined | Promise<string | undefined>);
  headers?: HeadersInit;
  fetch?: typeof fetch;
}

export class UploadServiceClient {
  private readonly baseUrl: string;
  private readonly token?: UploadServiceClientOptions["token"];
  private readonly defaultHeaders: HeadersInit;
  private readonly fetchImpl: typeof fetch;

  constructor(options: UploadServiceClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.token = options.token;
    this.defaultHeaders = options.headers ?? {};
    const resolvedFetch = options.fetch ?? globalThis.fetch;
    this.fetchImpl = resolvedFetch.bind(globalThis);
  }

  private async resolveToken(override?: string): Promise<string | undefined> {
    if (override) {
      return override;
    }

    if (typeof this.token === "function") {
      return this.token();
    }

    return this.token;
  }

  private buildUrl(path: string, params?: Record<string, string | number | boolean>): string {
    let resolvedPath = path;

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        resolvedPath = resolvedPath.replace(`{${key}}`, encodeURIComponent(String(value)));
      }
    }

    return `${this.baseUrl}${resolvedPath}`;
  }

  private mergeHeaders(...headerSets: Array<HeadersInit | undefined>): Headers {
    const headers = new Headers();

    for (const headerSet of headerSets) {
      if (!headerSet) {
        continue;
      }

      const normalized = new Headers(headerSet);
      normalized.forEach((value, key) => headers.set(key, value));
    }

    return headers;
  }

  private async request<T>(
    path: string,
    method: string,
    params?: Record<string, string | number | boolean>,
    body?: unknown,
    isJsonBody = false,
    options: RequestOptions = {}
  ): Promise<T> {
    const token = await this.resolveToken(options.token);
    const headers = this.mergeHeaders(this.defaultHeaders, options.headers);

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    let payload: BodyInit | undefined;
    if (body !== undefined) {
      if (isJsonBody) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      } else {
        payload = body as BodyInit;
      }
    }

    const response = await this.fetchImpl(this.buildUrl(path, params), {
      method,
      headers,
      body: payload,
      signal: options.signal
    });

    if (!response.ok) {
      const contentType = response.headers.get("content-type") ?? "";
      let errorBody: unknown;
      let message = `Request failed with status ${response.status}`;

      if (contentType.includes("application/json")) {
        try {
          errorBody = await response.json();
          if (
            errorBody &&
            typeof errorBody === "object" &&
            "message" in errorBody &&
            typeof (errorBody as { message?: unknown }).message === "string"
          ) {
            message = (errorBody as { message: string }).message;
          }
        } catch {
          errorBody = undefined;
        }
      } else {
        const text = await response.text();
        errorBody = text;
        if (text) {
          message = text;
        }
      }

      throw new UploadServiceApiError(message, response.status, errorBody);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  /**
   * Health check
   */
  async getHealth(options: RequestOptions = {}): Promise<GetHealthResponse> {
    return this.request<GetHealthResponse>("/health", "GET", undefined, undefined, false, options);
  }

  /**
   * Authenticates with the admin portal password and returns a short-lived session token for onboarding approval screens.
   */
  async loginAdminSession(body: LoginAdminSessionRequest, options: RequestOptions = {}): Promise<LoginAdminSessionResponse> {
    return this.request<LoginAdminSessionResponse>("/v1/admin/session/login", "POST", undefined, body, true, options);
  }

  /**
   * Get current admin session profile
   */
  async getAdminSessionProfile(options: RequestOptions = {}): Promise<GetAdminSessionProfileResponse> {
    return this.request<GetAdminSessionProfileResponse>("/v1/admin/session/me", "GET", undefined, undefined, false, options);
  }

  /**
   * Get SMTP settings
   */
  async getAdminSmtpSettings(options: RequestOptions = {}): Promise<GetAdminSmtpSettingsResponse> {
    return this.request<GetAdminSmtpSettingsResponse>("/v1/admin/smtp-settings", "GET", undefined, undefined, false, options);
  }

  /**
   * Create or update SMTP settings
   */
  async updateAdminSmtpSettings(body: UpdateAdminSmtpSettingsRequest, options: RequestOptions = {}): Promise<UpdateAdminSmtpSettingsResponse> {
    return this.request<UpdateAdminSmtpSettingsResponse>("/v1/admin/smtp-settings", "PUT", undefined, body, true, options);
  }

  /**
   * Send SMTP test email
   */
  async sendAdminSmtpTestEmail(body: SendAdminSmtpTestEmailRequest, options: RequestOptions = {}): Promise<SendAdminSmtpTestEmailResponse> {
    return this.request<SendAdminSmtpTestEmailResponse>("/v1/admin/smtp-settings/test", "POST", undefined, body, true, options);
  }

  /**
   * Requires `tokens:write` scope or the bootstrap admin token. Endpoint nay chu yeu dung cho STATIC service token va tooling noi bo.
   */
  async createApiToken(body: CreateApiTokenRequest, options: RequestOptions = {}): Promise<CreateApiTokenResponse> {
    return this.request<CreateApiTokenResponse>("/v1/tokens", "POST", undefined, body, true, options);
  }

  /**
   * Returns token metadata without exposing stored token secrets.
   */
  async listApiTokens(options: RequestOptions = {}): Promise<ListApiTokensResponse> {
    return this.request<ListApiTokensResponse>("/v1/tokens", "GET", undefined, undefined, false, options);
  }

  /**
   * Revokes the current secret, creates a replacement token, and returns the new raw token once. Dung cho STATIC token hoac truong hop van hanh can rotate thu cong.
   */
  async rotateApiToken(params: RotateApiTokenParams, body: RotateApiTokenRequest, options: RequestOptions = {}): Promise<RotateApiTokenResponse> {
    return this.request<RotateApiTokenResponse>("/v1/tokens/{id}/rotate", "POST", params, body, true, options);
  }

  /**
   * Revoke API token
   */
  async revokeApiToken(params: RevokeApiTokenParams, options: RequestOptions = {}): Promise<RevokeApiTokenResponse> {
    return this.request<RevokeApiTokenResponse>("/v1/tokens/{id}", "DELETE", params, undefined, false, options);
  }

  /**
   * Uses a refresh token issued for a REFRESHABLE onboarding request to rotate both the access token and the refresh token. Sau moi lan refresh, hay luu lai cap token moi va bo cap cu.
   */
  async refreshApiToken(body: RefreshApiTokenRequest, options: RequestOptions = {}): Promise<RefreshApiTokenResponse> {
    return this.request<RefreshApiTokenResponse>("/v1/tokens/refresh", "POST", undefined, body, true, options);
  }

  /**
   * Public intake form for app teams. Co the chon tokenMode=STATIC de nhan access token co vong doi co dinh, hoac tokenMode=REFRESHABLE de duoc cap access token ngan han + refresh token.
   */
  async createOnboardingRequest(body: CreateOnboardingRequestRequest, options: RequestOptions = {}): Promise<CreateOnboardingRequestResponse> {
    return this.request<CreateOnboardingRequestResponse>("/v1/onboarding-requests", "POST", undefined, body, true, options);
  }

  /**
   * List onboarding requests
   */
  async listOnboardingRequests(options: RequestOptions = {}): Promise<ListOnboardingRequestsResponse> {
    return this.request<ListOnboardingRequestsResponse>("/v1/onboarding-requests", "GET", undefined, undefined, false, options);
  }

  /**
   * Get onboarding request
   */
  async getOnboardingRequest(params: GetOnboardingRequestParams, options: RequestOptions = {}): Promise<GetOnboardingRequestResponse> {
    return this.request<GetOnboardingRequestResponse>("/v1/onboarding-requests/{id}", "GET", params, undefined, false, options);
  }

  /**
   * Deletes an onboarding request from the system. Neu request da duoc approve va van con token dang active, endpoint nay se revoke token family truoc khi xoa record.
   */
  async deleteOnboardingRequest(params: DeleteOnboardingRequestParams, options: RequestOptions = {}): Promise<DeleteOnboardingRequestResponse> {
    return this.request<DeleteOnboardingRequestResponse>("/v1/onboarding-requests/{id}", "DELETE", params, undefined, false, options);
  }

  /**
   * Approves a pending onboarding request and creates credentials using the standard naming convention. STATIC cap access token thong thuong. REFRESHABLE cap access token + refresh token de app goi /v1/tokens/refresh.
   */
  async approveOnboardingRequest(params: ApproveOnboardingRequestParams, body: ApproveOnboardingRequestRequest, options: RequestOptions = {}): Promise<ApproveOnboardingRequestResponse> {
    return this.request<ApproveOnboardingRequestResponse>("/v1/onboarding-requests/{id}/approve", "POST", params, body, true, options);
  }

  /**
   * Reject onboarding request
   */
  async rejectOnboardingRequest(params: RejectOnboardingRequestParams, body: RejectOnboardingRequestRequest, options: RequestOptions = {}): Promise<RejectOnboardingRequestResponse> {
    return this.request<RejectOnboardingRequestResponse>("/v1/onboarding-requests/{id}/reject", "POST", params, body, true, options);
  }

  /**
   * Uploads any file type through multipart/form-data. Multipart fields: `file`, `folder`, `sourceService`, `compressImage`, `tags`, `visibility`.

Use this endpoint for small and medium internal uploads where sending the file through the Upload Service API is acceptable. It still works with the current API contract and deletes server temp files after each request.

For heavy images or documents, especially around 80 MB, prefer the presigned flow: `POST /v1/files/presign-upload` -> client `PUT uploadUrl` -> `POST /v1/files/register-upload`. Presigned upload sends the binary directly to S3-compatible storage, so the API does less network work and image preview/compression can run in the background worker.

Example curl:
`curl -X POST http://localhost:4000/v1/files/upload -H "Authorization: Bearer <token>" -F "file=@./contract.png" -F "folder=avatars" -F "sourceService=media-service" -F "compressImage=true"`
   */
  async uploadFile(body: FormData, options: RequestOptions = {}): Promise<UploadFileResponse> {
    return this.request<UploadFileResponse>("/v1/files/upload", "POST", undefined, body, false, options);
  }

  /**
   * List files and subfolders by logical folder path
   */
  async listFilesByFolder(options: RequestOptions = {}): Promise<ListFilesByFolderResponse> {
    return this.request<ListFilesByFolderResponse>("/v1/files", "GET", undefined, undefined, false, options);
  }

  /**
   * List folder policies
   */
  async listFolderPolicies(options: RequestOptions = {}): Promise<ListFolderPoliciesResponse> {
    return this.request<ListFolderPoliciesResponse>("/v1/folder-policies", "GET", undefined, undefined, false, options);
  }

  /**
   * Create or update folder policy
   */
  async upsertFolderPolicy(body: UpsertFolderPolicyRequest, options: RequestOptions = {}): Promise<UpsertFolderPolicyResponse> {
    return this.request<UpsertFolderPolicyResponse>("/v1/folder-policies", "PUT", undefined, body, true, options);
  }

  /**
   * Delete folder policy
   */
  async deleteFolderPolicy(params: DeleteFolderPolicyParams, options: RequestOptions = {}): Promise<DeleteFolderPolicyResponse> {
    return this.request<DeleteFolderPolicyResponse>("/v1/folder-policies/{id}", "DELETE", params, undefined, false, options);
  }

  /**
   * Purge trashed files older than the retention policy
   */
  async purgeExpiredTrash(body: PurgeExpiredTrashRequest, options: RequestOptions = {}): Promise<PurgeExpiredTrashResponse> {
    return this.request<PurgeExpiredTrashResponse>("/v1/files/trash/purge", "POST", undefined, body, true, options);
  }

  /**
   * Creates a short-lived signed URL so the client can upload the binary directly to S3-compatible storage. This is the recommended flow for large files, mobile/browser uploads, and images around 80 MB because the Upload Service API does not need to receive the file body. After the client uploads to `uploadUrl`, call `POST /v1/files/register-upload` with the returned `objectKey`.
   */
  async createPresignedUpload(body: CreatePresignedUploadRequest, options: RequestOptions = {}): Promise<CreatePresignedUploadResponse> {
    return this.request<CreatePresignedUploadResponse>("/v1/files/presign-upload", "POST", undefined, body, true, options);
  }

  /**
   * Registers metadata for an object that was already uploaded via the presigned `uploadUrl`. Non-image files usually become `READY` immediately. Image files may return `PROCESSING` while the Redis/BullMQ `file-processing` worker creates `PREVIEW` and optional `COMPRESSED` variants in the background. The original file is readable by metadata/download endpoints after registration; apps that need the generated preview variant should poll `GET /v1/files/{id}` or retry `GET /v1/files/{id}/preview-url` until the file status is `READY` or variants are present.
   */
  async registerUploadedObject(body: RegisterUploadedObjectRequest, options: RequestOptions = {}): Promise<RegisterUploadedObjectResponse> {
    return this.request<RegisterUploadedObjectResponse>("/v1/files/register-upload", "POST", undefined, body, true, options);
  }

  /**
   * Bulk move files to another logical folder
   */
  async bulkMoveFiles(body: BulkMoveFilesRequest, options: RequestOptions = {}): Promise<BulkMoveFilesResponse> {
    return this.request<BulkMoveFilesResponse>("/v1/files/bulk/move", "POST", undefined, body, true, options);
  }

  /**
   * Move multiple files to trash
   */
  async bulkTrashFiles(body: BulkTrashFilesRequest, options: RequestOptions = {}): Promise<BulkTrashFilesResponse> {
    return this.request<BulkTrashFilesResponse>("/v1/files/bulk/trash", "POST", undefined, body, true, options);
  }

  /**
   * Restore multiple files from trash
   */
  async bulkRestoreFiles(body: BulkRestoreFilesRequest, options: RequestOptions = {}): Promise<BulkRestoreFilesResponse> {
    return this.request<BulkRestoreFilesResponse>("/v1/files/bulk/restore", "POST", undefined, body, true, options);
  }

  /**
   * Replace tags on multiple files
   */
  async bulkUpdateFileTags(body: BulkUpdateFileTagsRequest, options: RequestOptions = {}): Promise<BulkUpdateFileTagsResponse> {
    return this.request<BulkUpdateFileTagsResponse>("/v1/files/bulk/tags", "POST", undefined, body, true, options);
  }

  /**
   * Get file metadata
   */
  async getFileDetails(params: GetFileDetailsParams, options: RequestOptions = {}): Promise<GetFileDetailsResponse> {
    return this.request<GetFileDetailsResponse>("/v1/files/{id}", "GET", params, undefined, false, options);
  }

  /**
   * Purge file and all generated variants permanently
   */
  async deleteFile(params: DeleteFileParams, options: RequestOptions = {}): Promise<DeleteFileResponse> {
    return this.request<DeleteFileResponse>("/v1/files/{id}", "DELETE", params, undefined, false, options);
  }

  /**
   * Move file to another logical folder
   */
  async moveFileToFolder(params: MoveFileToFolderParams, body: MoveFileToFolderRequest, options: RequestOptions = {}): Promise<MoveFileToFolderResponse> {
    return this.request<MoveFileToFolderResponse>("/v1/files/{id}/move", "POST", params, body, true, options);
  }

  /**
   * Rename file metadata without moving storage object
   */
  async renameFile(params: RenameFileParams, body: RenameFileRequest, options: RequestOptions = {}): Promise<RenameFileResponse> {
    return this.request<RenameFileResponse>("/v1/files/{id}/rename", "POST", params, body, true, options);
  }

  /**
   * Replace file tags
   */
  async updateFileTags(params: UpdateFileTagsParams, body: UpdateFileTagsRequest, options: RequestOptions = {}): Promise<UpdateFileTagsResponse> {
    return this.request<UpdateFileTagsResponse>("/v1/files/{id}/tags", "POST", params, body, true, options);
  }

  /**
   * Move file to trash
   */
  async trashFile(params: TrashFileParams, body: TrashFileRequest, options: RequestOptions = {}): Promise<TrashFileResponse> {
    return this.request<TrashFileResponse>("/v1/files/{id}/trash", "POST", params, body, true, options);
  }

  /**
   * Restore file from trash
   */
  async restoreFile(params: RestoreFileParams, options: RequestOptions = {}): Promise<RestoreFileResponse> {
    return this.request<RestoreFileResponse>("/v1/files/{id}/restore", "POST", params, undefined, false, options);
  }

  /**
   * Get preview URL for inline rendering
   */
  async getFilePreviewUrl(params: GetFilePreviewUrlParams, options: RequestOptions = {}): Promise<GetFilePreviewUrlResponse> {
    return this.request<GetFilePreviewUrlResponse>("/v1/files/{id}/preview-url", "GET", params, undefined, false, options);
  }

  /**
   * Get signed download URL
   */
  async getFileDownloadUrl(params: GetFileDownloadUrlParams, options: RequestOptions = {}): Promise<GetFileDownloadUrlResponse> {
    return this.request<GetFileDownloadUrlResponse>("/v1/files/{id}/download-url", "GET", params, undefined, false, options);
  }

  /**
   * Sends the file to the internal Python OCR service and saves the result.
   */
  async processStoredFileOcr(params: ProcessStoredFileOcrParams, body: ProcessStoredFileOcrRequest, options: RequestOptions = {}): Promise<ProcessStoredFileOcrResponse> {
    return this.request<ProcessStoredFileOcrResponse>("/files/{id}/ocr", "POST", params, body, true, options);
  }

  /**
   * Integration JSON examples
   */
  async getIntegrationExamples(options: RequestOptions = {}): Promise<GetIntegrationExamplesResponse> {
    return this.request<GetIntegrationExamplesResponse>("/integration/examples.json", "GET", undefined, undefined, false, options);
  }

  /**
   * Integration landing page
   */
  async getIntegrationLandingPage(options: RequestOptions = {}): Promise<GetIntegrationLandingPageResponse> {
    return this.request<GetIntegrationLandingPageResponse>("/integration", "GET", undefined, undefined, false, options);
  }

  /**
   * Onboarding request and approval page
   */
  async getIntegrationOnboardingPage(options: RequestOptions = {}): Promise<GetIntegrationOnboardingPageResponse> {
    return this.request<GetIntegrationOnboardingPageResponse>("/integration/onboarding", "GET", undefined, undefined, false, options);
  }

  /**
   * Onboarding admin review page
   */
  async getIntegrationOnboardingAdminPage(options: RequestOptions = {}): Promise<GetIntegrationOnboardingAdminPageResponse> {
    return this.request<GetIntegrationOnboardingAdminPageResponse>("/integration/onboarding/admin", "GET", undefined, undefined, false, options);
  }
}
