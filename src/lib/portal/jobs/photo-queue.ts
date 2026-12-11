import { processPhoto } from "../photo-processor";

/** Queue consumer for `photo.process` messages (SPEC 5.2 step 5). */
export interface PhotoProcessMessage {
  type: "photo.process";
  photoId: string;
  checkEventId: string;
}

export async function handlePhotoQueueBatch(
  batch: MessageBatch<PhotoProcessMessage>,
  env: CloudflareEnv,
  _ctx: ExecutionContext,
): Promise<void> {
  for (const message of batch.messages) {
    try {
      // Every outcome (processed, duplicate delivery, missing, undecodable) is final.
      await processPhoto(message.body, env);
      message.ack();
    } catch (err) {
      // Unexpected (DB/R2 outage): let the queue redeliver.
      console.error("photo.process failed", message.body?.photoId, err);
      message.retry();
    }
  }
}
