import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { filesService } from "../modules/files/files.service";

const once = process.argv.includes("--once");
const intervalMs = env.TRASH_PURGE_INTERVAL_MINUTES * 60 * 1000;

let shuttingDown = false;

async function runPurgeCycle() {
  const result = await filesService.purgeExpiredTrash();
  console.log(
    `[trash-purge] deleted ${result.processedCount} file(s), cutoff=${result.cutoffAt}, retentionDays=${result.retentionDays}, batchSize=${result.batchSize}`
  );
}

async function runLoop() {
  while (!shuttingDown) {
    await runPurgeCycle();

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
  console.log(`[trash-purge] shutting down on ${signal}`);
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
    console.error("[trash-purge] worker failed", error);
    await prisma.$disconnect();
    process.exit(1);
  });
