import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { env } from "../config/env";

export const s3Client = new S3Client({
  region: env.S3_REGION,
  endpoint: env.S3_ENDPOINT,
  forcePathStyle: env.S3_FORCE_PATH_STYLE,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY
  }
});

export type UploadBodyInput = {
  key: string;
  body: Buffer | Readable;
  contentType: string;
  contentLength?: number;
  metadata?: Record<string, string>;
};

export class StorageService {
  async uploadBody(input: UploadBodyInput): Promise<void> {
    const uploader = new Upload({
      client: s3Client,
      params: {
        Bucket: env.S3_BUCKET,
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
        ContentLength: input.contentLength,
        Metadata: input.metadata
      }
    });

    await uploader.done();
  }

  async createPresignedUploadUrl(key: string, contentType: string): Promise<string> {
    return getSignedUrl(
      s3Client,
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        ContentType: contentType
      }),
      { expiresIn: env.PRESIGNED_URL_TTL_SECONDS }
    );
  }

  async createSignedGetUrl(key: string, downloadFilename?: string): Promise<string> {
    return getSignedUrl(
      s3Client,
      new GetObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        ResponseContentDisposition: downloadFilename
          ? `attachment; filename="${encodeURIComponent(downloadFilename)}"`
          : undefined
      }),
      { expiresIn: env.PRESIGNED_URL_TTL_SECONDS }
    );
  }

  async createSignedInlineUrl(key: string): Promise<string> {
    return getSignedUrl(
      s3Client,
      new GetObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        ResponseContentDisposition: "inline"
      }),
      { expiresIn: env.PRESIGNED_URL_TTL_SECONDS }
    );
  }

  async headObject(key: string) {
    return s3Client.send(
      new HeadObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key
      })
    );
  }

  async downloadObjectBuffer(key: string): Promise<Buffer> {
    const result = await s3Client.send(
      new GetObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key
      })
    );

    if (!result.Body) {
      throw new Error(`Object ${key} has no body`);
    }

    const chunks: Buffer[] = [];

    for await (const chunk of result.Body.transformToWebStream() as unknown as AsyncIterable<Uint8Array>) {
      chunks.push(Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
  }

  async downloadObjectToFile(key: string, destinationPath: string): Promise<void> {
    const result = await s3Client.send(
      new GetObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key
      })
    );

    if (!result.Body) {
      throw new Error(`Object ${key} has no body`);
    }

    await pipeline(
      Readable.fromWeb(result.Body.transformToWebStream() as unknown as NodeReadableStream<Uint8Array>),
      createWriteStream(destinationPath)
    );
  }

  async deleteObject(key: string): Promise<void> {
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key
      })
    );
  }
}

export const storageService = new StorageService();
