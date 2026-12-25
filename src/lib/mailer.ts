import nodemailer from "nodemailer";

import type { OnboardingRequest, TokenMode } from "@prisma/client";

import { smtpSettingsService } from "../modules/admin/smtp-settings.service";

export type EmailDeliveryResult =
  | {
      status: "sent";
      recipients: string[];
      messageId: string;
    }
  | {
      status: "skipped";
      recipients: string[];
      reason: string;
    }
  | {
      status: "failed";
      recipients: string[];
      error: string;
    };

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function uniqueRecipients(values: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const next = value?.trim().toLowerCase();
    if (!next || seen.has(next)) {
      continue;
    }
    seen.add(next);
    result.push(next);
  }

  return result;
}

export async function sendOnboardingApprovalEmail(input: {
  request: OnboardingRequest;
  tokenName: string;
  tokenMode: TokenMode;
  integrationKit: string;
  docs: {
    baseUrl: string;
    docsUrl: string;
    integrationUrl: string;
    onboardingUrl: string;
    demoUrl: string;
  };
}): Promise<EmailDeliveryResult> {
  const recipients = uniqueRecipients([input.request.ownerEmail, input.request.requestedByEmail]);
  if (recipients.length === 0) {
    return {
      status: "skipped",
      recipients,
      reason: "No recipient email addresses"
    };
  }

  const settings = await smtpSettingsService.getResolvedSettings();
  if (!settings) {
    return {
      status: "skipped",
      recipients,
      reason: "SMTP is not configured"
    };
  }

  try {
    const transport = nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth: settings.username
        ? {
            user: settings.username,
            pass: settings.password ?? undefined
          }
        : undefined,
      tls: {
        rejectUnauthorized: settings.rejectUnauthorized
      }
    });

    const expiresAtText = input.request.approvedTokenExpiresAt?.toISOString() ?? "null";
    const refreshExpiresAtText = input.request.approvedRefreshTokenExpiresAt?.toISOString() ?? "null";
    const subject = `[Upload Service] Da duyet token ${input.tokenName}`;
    const text = [
      `Xin chao ${input.request.ownerName},`,
      "",
      `Yeu cau onboarding cho app ${input.request.appName} da duoc duyet.`,
      `Token mode: ${input.tokenMode}`,
      `Token name: ${input.tokenName}`,
      `accessTokenExpiresAt: ${expiresAtText}`,
      `refreshTokenExpiresAt: ${refreshExpiresAtText}`,
      "",
      input.integrationKit
    ].join("\n");
    const html = [
      `<p>Xin chao <strong>${escapeHtml(input.request.ownerName)}</strong>,</p>`,
      `<p>Yeu cau onboarding cho app <strong>${escapeHtml(input.request.appName)}</strong> da duoc duyet.</p>`,
      "<ul>",
      `<li><strong>Token mode:</strong> ${escapeHtml(input.tokenMode)}</li>`,
      `<li><strong>Token name:</strong> ${escapeHtml(input.tokenName)}</li>`,
      `<li><strong>Access token expiresAt:</strong> <code>${escapeHtml(expiresAtText)}</code></li>`,
      `<li><strong>Refresh token expiresAt:</strong> <code>${escapeHtml(refreshExpiresAtText)}</code></li>`,
      `<li><strong>Base URL:</strong> <a href="${escapeHtml(input.docs.baseUrl)}">${escapeHtml(input.docs.baseUrl)}</a></li>`,
      `<li><strong>Swagger:</strong> <a href="${escapeHtml(input.docs.docsUrl)}">${escapeHtml(input.docs.docsUrl)}</a></li>`,
      "</ul>",
      `<pre style="white-space:pre-wrap;background:#20150d;color:#fdf1df;padding:16px;border-radius:14px">${escapeHtml(input.integrationKit)}</pre>`
    ].join("");

    const info = await transport.sendMail({
      from: settings.fromName ? `"${settings.fromName}" <${settings.fromEmail}>` : settings.fromEmail,
      to: recipients.join(", "),
      replyTo: settings.replyToEmail ?? undefined,
      subject,
      text,
      html
    });

    return {
      status: "sent",
      recipients,
      messageId: info.messageId
    };
  } catch (error) {
    return {
      status: "failed",
      recipients,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

export async function sendTokenExpiryReminderEmail(input: {
  request: OnboardingRequest;
  reminderType: "ACCESS" | "REFRESH";
  expiresAt: Date;
  docs: {
    docsUrl: string;
    onboardingUrl: string;
  };
}): Promise<EmailDeliveryResult> {
  const recipients = uniqueRecipients([input.request.ownerEmail, input.request.requestedByEmail]);
  if (recipients.length === 0) {
    return {
      status: "skipped",
      recipients,
      reason: "No recipient email addresses"
    };
  }

  const settings = await smtpSettingsService.getResolvedSettings();
  if (!settings) {
    return {
      status: "skipped",
      recipients,
      reason: "SMTP is not configured"
    };
  }

  try {
    const transport = nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth: settings.username
        ? {
            user: settings.username,
            pass: settings.password ?? undefined
          }
        : undefined,
      tls: {
        rejectUnauthorized: settings.rejectUnauthorized
      }
    });

    const tokenLabel = input.reminderType === "REFRESH" ? "refresh token" : "access token";
    const subject = `[Upload Service] ${tokenLabel} sap het han cho ${input.request.appName}`;
    const text = [
      `Xin chao ${input.request.ownerName},`,
      "",
      `Token onboarding cua app ${input.request.appName} sap het han.`,
      `Loai token: ${tokenLabel}`,
      `Het han luc: ${input.expiresAt.toISOString()}`,
      `Token mode: ${input.request.tokenMode}`,
      "",
      `Swagger: ${input.docs.docsUrl}`,
      `Onboarding: ${input.docs.onboardingUrl}`
    ].join("\n");
    const html = [
      `<p>Xin chao <strong>${escapeHtml(input.request.ownerName)}</strong>,</p>`,
      `<p>Token onboarding cua app <strong>${escapeHtml(input.request.appName)}</strong> sap het han.</p>`,
      "<ul>",
      `<li><strong>Loai token:</strong> ${escapeHtml(tokenLabel)}</li>`,
      `<li><strong>Het han luc:</strong> <code>${escapeHtml(input.expiresAt.toISOString())}</code></li>`,
      `<li><strong>Token mode:</strong> ${escapeHtml(input.request.tokenMode)}</li>`,
      `<li><strong>Swagger:</strong> <a href="${escapeHtml(input.docs.docsUrl)}">${escapeHtml(input.docs.docsUrl)}</a></li>`,
      `<li><strong>Onboarding:</strong> <a href="${escapeHtml(input.docs.onboardingUrl)}">${escapeHtml(input.docs.onboardingUrl)}</a></li>`,
      "</ul>"
    ].join("");

    const info = await transport.sendMail({
      from: settings.fromName ? `"${settings.fromName}" <${settings.fromEmail}>` : settings.fromEmail,
      to: recipients.join(", "),
      replyTo: settings.replyToEmail ?? undefined,
      subject,
      text,
      html
    });

    return {
      status: "sent",
      recipients,
      messageId: info.messageId
    };
  } catch (error) {
    return {
      status: "failed",
      recipients,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

export async function sendSmtpTestEmail(input: { recipient: string }): Promise<EmailDeliveryResult> {
  const recipients = uniqueRecipients([input.recipient]);
  if (recipients.length === 0) {
    return {
      status: "skipped",
      recipients,
      reason: "No recipient email addresses"
    };
  }

  const settings = await smtpSettingsService.getResolvedSettings();
  if (!settings) {
    return {
      status: "skipped",
      recipients,
      reason: "SMTP is not configured"
    };
  }

  try {
    const transport = nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth: settings.username
        ? {
            user: settings.username,
            pass: settings.password ?? undefined
          }
        : undefined,
      tls: {
        rejectUnauthorized: settings.rejectUnauthorized
      }
    });

    const info = await transport.sendMail({
      from: settings.fromName ? `"${settings.fromName}" <${settings.fromEmail}>` : settings.fromEmail,
      to: recipients.join(", "),
      replyTo: settings.replyToEmail ?? undefined,
      subject: "[Upload Service] SMTP test",
      text: "SMTP test email from upload-service admin settings.",
      html: "<p>SMTP test email from <strong>upload-service</strong> admin settings.</p>"
    });

    return {
      status: "sent",
      recipients,
      messageId: info.messageId
    };
  } catch (error) {
    return {
      status: "failed",
      recipients,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}
