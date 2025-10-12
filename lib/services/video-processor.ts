/**
 * Background Video Processing Service
 * Handles async video generation with status updates
 */

import { generateRunwareVideo } from "./runware";
import { VideoModel } from "./types";

export interface ProcessVideoOptions {
  taskId: string;
  db: any; // D1Database
  r2Bucket: any; // R2Bucket
  prompt: string;
  model: VideoModel;
  resolution: string;
  duration: number;
  userId: string;
  username: string;
  userAvatar: string;
  workspaceId?: number;
}

/**
 * Process video generation in the background
 * Updates task status in database as it progresses
 */
export async function processVideoGeneration(
  options: ProcessVideoOptions
): Promise<void> {
  const {
    taskId,
    db,
    r2Bucket,
    prompt,
    model,
    resolution,
    duration,
    userId,
    username,
    userAvatar,
    workspaceId,
  } = options;

  try {
    console.log(`[Task ${taskId}] Starting video generation...`);

    // Update status to 'processing'
    await db
      .prepare(
        `UPDATE video_tasks 
         SET status = "processing", updated_at = ? 
         WHERE id = ?`
      )
      .bind(Date.now(), taskId)
      .run();

    console.log(`[Task ${taskId}] Status updated to processing`);

    // Generate video using Runware
    const result = await generateRunwareVideo({
      prompt,
      model,
      resolution,
      duration,
      r2Bucket,
    });

    console.log(`[Task ${taskId}] Video generated successfully`);

    // Update task as completed
    await db
      .prepare(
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

    console.log(`[Task ${taskId}] Task status updated to completed`);

    // Save to video_history for public feed
    await db
      .prepare(
        `INSERT INTO video_history (
          user_id,
          username,
          user_avatar,
          prompt,
          video_url,
          r2_key,
          model,
          workspace_id,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
        Date.now()
      )
      .run();

    console.log(`[Task ${taskId}] Saved to video history`);
  } catch (error) {
    console.error(`[Task ${taskId}] Error during video generation:`, error);

    // Update task as failed
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error occurred";

    try {
      await db
        .prepare(
          `UPDATE video_tasks 
           SET status = "failed", 
               error_message = ?, 
               updated_at = ? 
           WHERE id = ?`
        )
        .bind(errorMessage, Date.now(), taskId)
        .run();

      console.log(`[Task ${taskId}] Task status updated to failed`);
    } catch (updateError) {
      console.error(
        `[Task ${taskId}] Failed to update task status to failed:`,
        updateError
      );
    }
  }
}
