import { env } from "../config/env";
import { sendTokenExpiryReminderEmail } from "../lib/mailer";
import { prisma } from "../lib/prisma";
import { onboardingService } from "../modules/onboarding/service";

const once = process.argv.includes("--once");
const intervalMs = env.TOKEN_REMINDER_INTERVAL_MINUTES * 60 * 1000;

let shuttingDown = false;

async function runReminderCycle() {
  const baseUrl = env.PUBLIC_BASE_URL ?? "https://upload.example.com";
  const docsUrl = `${baseUrl}/docs`;
  const onboardingUrl = `${baseUrl}/`;
  const items = await onboardingService.listRequestsNeedingExpiryReminder();
  const batch = items.slice(0, env.TOKEN_REMINDER_BATCH_SIZE);

  let sentCount = 0;
  for (const item of batch) {
    const result = await sendTokenExpiryReminderEmail({
      request: item.request,
      reminderType: item.reminderType,
      expiresAt: item.expiresAt,
      docs: {
        docsUrl,
        onboardingUrl
      }
    });

    if (result.status === "sent") {
      await onboardingService.markExpiryReminderSent(item.request.id, item.reminderType);
      sentCount += 1;
    }
  }

  console.log(
    `[token-reminder] matched=${items.length} processed=${batch.length} sent=${sentCount} baseUrl=${baseUrl}`
  );
}

async function runLoop() {
  while (!shuttingDown) {
    await runReminderCycle();

    if (once) {
      break;
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

async function shutdown(signal: string) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log(`[token-reminder] shutting down on ${signal}`);
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

runLoop()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error("[token-reminder] worker failed", error);
    await prisma.$disconnect();
    process.exit(1);
  });
