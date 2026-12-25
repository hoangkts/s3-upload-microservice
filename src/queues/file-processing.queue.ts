import { Queue } from "bullmq";

import { getRedisConnection } from "../lib/redis";

export const FILE_PROCESSING_QUEUE = "file-processing";

let queue: Queue | null = null;

function getQueue(): Queue | null {
  const connection = getRedisConnection();

  if (!connection) {
    return null;
  }

  if (!queue) {
    queue = new Queue(FILE_PROCESSING_QUEUE, {
      connection
    });
  }

  return queue;
}

export async function enqueueImageVariantGeneration(fileId: string): Promise<boolean> {
  const activeQueue = getQueue();

  if (!activeQueue) {
    return false;
  }

  await activeQueue.add(
    "process-image-variants",
    { fileId },
    {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 2_000
      },
      removeOnComplete: 100,
      removeOnFail: 500
    }
  );

  return true;
}
