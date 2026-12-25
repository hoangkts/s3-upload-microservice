import { Worker } from "bullmq";

import { env } from "../config/env";
import { getRedisConnection } from "../lib/redis";
import { prisma } from "../lib/prisma";
import { FILE_PROCESSING_QUEUE } from "../queues/file-processing.queue";
import { processStoredImage } from "../modules/files/file-processing";

async function main() {
  const connection = getRedisConnection();

  if (!connection) {
    throw new Error("REDIS_URL is required to run the worker");
  }

  const worker = new Worker(
    FILE_PROCESSING_QUEUE,
    async (job) => {
      if (job.name === "process-image-variants") {
        await processStoredImage(job.data.fileId as string);
      }
    },
    { connection }
  );

  worker.on("completed", (job) => {
    console.log(`[worker] completed job ${job.id}`);
  });

  worker.on("failed", async (job, error) => {
    const fileId = job?.data?.fileId as string | undefined;
    console.error(`[worker] failed job ${job?.id}:`, error);

    if (fileId) {
      await prisma.fileAsset.update({
        where: { id: fileId },
        data: {
          status: "FAILED",
          metadata: {
            workerError: error.message
          }
        }
      });
    }
  });

  console.log(`[worker] file processing worker started in ${env.NODE_ENV}`);
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
