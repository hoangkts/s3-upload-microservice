import { prisma } from "../../lib/prisma";
import { decryptSecret, encryptSecret } from "../../utils/secret-box";

const SMTP_SETTINGS_ID = "default";

export type PublicSmtpSettings = {
  enabled: boolean;
  host: string | null;
  port: number | null;
  secure: boolean;
  username: string | null;
  hasPassword: boolean;
  fromEmail: string | null;
  fromName: string | null;
  replyToEmail: string | null;
  rejectUnauthorized: boolean;
  updatedByName: string | null;
  updatedAt: string | null;
};

export type ResolvedSmtpSettings = {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  username: string | null;
  password: string | null;
  fromEmail: string;
  fromName: string | null;
  replyToEmail: string | null;
  rejectUnauthorized: boolean;
};

function toPublicSettings(record: {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  username: string | null;
  passwordCiphertext: string | null;
  fromEmail: string;
  fromName: string | null;
  replyToEmail: string | null;
  rejectUnauthorized: boolean;
  updatedByName: string | null;
  updatedAt: Date;
} | null): PublicSmtpSettings {
  if (!record) {
    return {
      enabled: false,
      host: null,
      port: null,
      secure: false,
      username: null,
      hasPassword: false,
      fromEmail: null,
      fromName: null,
      replyToEmail: null,
      rejectUnauthorized: true,
      updatedByName: null,
      updatedAt: null
    };
  }

  return {
    enabled: record.enabled,
    host: record.host,
    port: record.port,
    secure: record.secure,
    username: record.username,
    hasPassword: Boolean(record.passwordCiphertext),
    fromEmail: record.fromEmail,
    fromName: record.fromName,
    replyToEmail: record.replyToEmail,
    rejectUnauthorized: record.rejectUnauthorized,
    updatedByName: record.updatedByName,
    updatedAt: record.updatedAt.toISOString()
  };
}

export class SmtpSettingsService {
  async getPublicSettings(): Promise<PublicSmtpSettings> {
    const record = await prisma.smtpSettings.findUnique({
      where: {
        id: SMTP_SETTINGS_ID
      }
    });

    return toPublicSettings(record);
  }

  async getResolvedSettings(): Promise<ResolvedSmtpSettings | null> {
    const record = await prisma.smtpSettings.findUnique({
      where: {
        id: SMTP_SETTINGS_ID
      }
    });

    if (!record || !record.enabled) {
      return null;
    }

    return {
      enabled: record.enabled,
      host: record.host,
      port: record.port,
      secure: record.secure,
      username: record.username,
      password: record.passwordCiphertext ? decryptSecret(record.passwordCiphertext) : null,
      fromEmail: record.fromEmail,
      fromName: record.fromName,
      replyToEmail: record.replyToEmail,
      rejectUnauthorized: record.rejectUnauthorized
    };
  }

  async upsertSettings(input: {
    enabled: boolean;
    host: string;
    port: number;
    secure: boolean;
    username?: string | null;
    password?: string | null;
    clearPassword?: boolean;
    fromEmail: string;
    fromName?: string | null;
    replyToEmail?: string | null;
    rejectUnauthorized: boolean;
    updatedByName: string;
  }): Promise<PublicSmtpSettings> {
    const existing = await prisma.smtpSettings.findUnique({
      where: {
        id: SMTP_SETTINGS_ID
      }
    });

    const nextPasswordCiphertext =
      typeof input.password === "string" && input.password.trim()
        ? encryptSecret(input.password.trim())
        : input.clearPassword
          ? null
          : existing?.passwordCiphertext ?? null;

    const record = await prisma.smtpSettings.upsert({
      where: {
        id: SMTP_SETTINGS_ID
      },
      create: {
        id: SMTP_SETTINGS_ID,
        enabled: input.enabled,
        host: input.host.trim(),
        port: input.port,
        secure: input.secure,
        username: input.username?.trim() || null,
        passwordCiphertext: nextPasswordCiphertext,
        fromEmail: input.fromEmail.trim(),
        fromName: input.fromName?.trim() || null,
        replyToEmail: input.replyToEmail?.trim() || null,
        rejectUnauthorized: input.rejectUnauthorized,
        updatedByName: input.updatedByName
      },
      update: {
        enabled: input.enabled,
        host: input.host.trim(),
        port: input.port,
        secure: input.secure,
        username: input.username?.trim() || null,
        passwordCiphertext: nextPasswordCiphertext,
        fromEmail: input.fromEmail.trim(),
        fromName: input.fromName?.trim() || null,
        replyToEmail: input.replyToEmail?.trim() || null,
        rejectUnauthorized: input.rejectUnauthorized,
        updatedByName: input.updatedByName
      }
    });

    return toPublicSettings(record);
  }
}

export const smtpSettingsService = new SmtpSettingsService();
