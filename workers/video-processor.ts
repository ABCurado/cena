/**
 * Cloudflare Queue Consumer Worker
 * Processes video generation tasks from the queue
 */

import { generateRunwareVideo } from "../lib/services/runware";
import { ImageInput, VideoModel } from "../lib/services/types";

interface Env {
  DB: D1Database;
  R2_BUCKET: R2Bucket;
  RUNWARE_API_KEY: string;
}

interface VideoTaskMessage {
  taskId: string;
  userId: string;
  username: string;
  userAvatar: string;
  prompt: string;
  model: VideoModel;
  resolution: string;
  duration: number;
  workspaceId?: number;
  sceneId?: number;
  imageInputs?: ImageInput[]; // Images with purposes (frame or reference)
  baseUrl?: string; // Base URL for constructing absolute image URLs
}

export default {
  /**
   * Handle queue messages for video generation
   */
  async queue(batch: MessageBatch<VideoTaskMessage>, env: Env): Promise<void> {
    console.log(
      `[Queue Consumer] Processing batch of ${batch.messages.length} messages`
    );

    for (const message of batch.messages) {
      try {
        await processVideoTask(message.body, env);
        message.ack(); // Acknowledge successful processing
        console.log(
          `[Queue Consumer] ✅ Task ${message.body.taskId} acknowledged`
        );
      } catch (error) {
        console.error(
          `[Queue Consumer] ❌ Failed to process task ${message.body.taskId}:`,
          error
        );
        message.retry(); // Retry on failure (up to max_retries)
      }
    }
  },

  /**
   * Scheduled cron job: runs every 15 minutes to check for stuck videos
   * Marks videos as failed if they've been processing for more than 10 minutes
   */
  async scheduled(
    event: ScheduledEvent,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    console.log("[Cron] 🕐 Running stuck video check...");

    try {
      await checkAndFailStuckVideos(env);
      console.log("[Cron] ✅ Stuck video check completed");
    } catch (error) {
      console.error("[Cron] ❌ Failed to check stuck videos:", error);
    }
  },
};

async function processVideoTask(
  task: VideoTaskMessage,
  env: Env
): Promise<void> {
  const {
    taskId,
    userId,
    username,
    userAvatar,
    prompt,
    model,
    resolution,
    duration,
    workspaceId,
    sceneId,
    imageInputs,
    baseUrl,
  } = task;

  console.log(
    `[Queue Consumer] 🎬 Processing task ${taskId} for user ${userId}`
  );
  console.log(
    `[Queue Consumer] Model: ${model}, Resolution: ${resolution}, Duration: ${duration}s`
  );

  try {
    // Update status to 'processing'
    await env.DB.prepare(
      `UPDATE video_tasks 
       SET status = "processing", updated_at = ? 
       WHERE id = ?`
    )
      .bind(Date.now(), taskId)
      .run();

    console.log(
      `[Queue Consumer] Updated task ${taskId} status to 'processing'`
    );

    // Generate video (this can take 10 minutes - that's OK in queue consumer!)
    console.log(
      `[Queue Consumer] Starting video generation for task ${taskId}...`
    );

    if (imageInputs && imageInputs.length > 0) {
      console.log(
        `[Queue Consumer] Using ${imageInputs.length} image(s) for video generation:`
      );
      for (const input of imageInputs) {
        console.log(`  - ${input.purpose}: ${input.r2Key}`);
      }
    }

    const result = await generateRunwareVideo({
      prompt,
      model,
      resolution,
      duration,
      imageInputs,
      r2Bucket: env.R2_BUCKET,
      apiKey: env.RUNWARE_API_KEY, // Pass API key from Cloudflare Worker env
      baseUrl, // Pass base URL for image access
    });

    console.log(`[Queue Consumer] ✅ Video generated for task ${taskId}`);
    console.log(`[Queue Consumer] Video URL: ${result.videoUrl}`);
    console.log(`[Queue Consumer] R2 Key: ${result.r2Key}`);

    // Update task as completed
    await env.DB.prepare(
      `UPDATE video_tasks 
       SET status = "completed", 
           video_url = ?, 
           r2_key = ?, 
           completed_at = ?, 
           updated_at = ? 
       WHERE id = ?`
    )
      .bind(result.videoUrl, result.r2Key || "", Date.now(), Date.now(), taskId)
      .run();

    console.log(
      `[Queue Consumer] Updated task ${taskId} status to 'completed'`
    );

    // Save to video_history for public feed
    await env.DB.prepare(
      `INSERT INTO video_history (
        user_id,
        username,
        user_avatar,
        prompt,
        video_url,
        r2_key,
        model,
        workspace_id,
        scene_id,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        userId,
        username,
        userAvatar,
        prompt,
        result.videoUrl,
        result.r2Key || "",
        result.model,
        workspaceId || null,
        sceneId || null,
        Date.now()
      )
      .run();

    console.log(
      `[Queue Consumer] ✅ Task ${taskId} completed successfully and saved to history`
    );
  } catch (error) {
    console.error(`[Queue Consumer] ❌ Task ${taskId} failed:`, error);

    // Update task as failed
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error occurred";

    try {
      await env.DB.prepare(
        `UPDATE video_tasks 
         SET status = "failed", 
             error_message = ?, 
             updated_at = ? 
         WHERE id = ?`
      )
        .bind(errorMessage, Date.now(), taskId)
        .run();

      console.log(`[Queue Consumer] Updated task ${taskId} status to 'failed'`);
    } catch (updateError) {
      console.error(
        `[Queue Consumer] Failed to update task ${taskId} status:`,
        updateError
      );
    }

    // Re-throw to trigger retry mechanism
    throw error;
  }
}

/**
 * Check for videos that have been processing for more than 10 minutes
 * and mark them as failed
 */
async function checkAndFailStuckVideos(env: Env): Promise<void> {
  const now = Date.now();
  const tenMinutesAgo = now - 10 * 60 * 1000; // 10 minutes in milliseconds

  console.log(
    "[Cron] Checking for videos processing longer than 10 minutes..."
  );

  try {
    // Find all tasks with status='processing' that started more than 10 minutes ago
    const stuckTasks = await env.DB.prepare(
      `SELECT id, prompt, user_id, created_at, updated_at
       FROM video_tasks 
       WHERE status = "processing" 
       AND created_at < ?`
    )
      .bind(tenMinutesAgo)
      .all();

    if (!stuckTasks.results || stuckTasks.results.length === 0) {
      console.log("[Cron] No stuck videos found");
      return;
    }

    console.log(`[Cron] Found ${stuckTasks.results.length} stuck video(s)`);

    // Mark each stuck task as failed
    for (const task of stuckTasks.results) {
      const taskId = task.id as string;
      const elapsedMinutes = Math.floor(
        (now - (task.created_at as number)) / (60 * 1000)
      );

      console.log(
        `[Cron] Marking task ${taskId} as failed (processing for ${elapsedMinutes} minutes)`
      );

      await env.DB.prepare(
        `UPDATE video_tasks 
         SET status = "failed", 
             error_message = ?, 
             updated_at = ? 
         WHERE id = ?`
      )
        .bind(
          `Video generation timed out after ${elapsedMinutes} minutes`,
          now,
          taskId
        )
        .run();

      console.log(`[Cron] ✅ Task ${taskId} marked as failed`);
    }

    console.log(
      `[Cron] Successfully processed ${stuckTasks.results.length} stuck video(s)`
    );
  } catch (error) {
    console.error("[Cron] Error checking stuck videos:", error);
    throw error;
  }
}
