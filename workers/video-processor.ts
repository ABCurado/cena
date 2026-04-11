/**
 * Cloudflare Queue Consumer Worker
 * Processes video generation tasks from the queue
 */

import { generateRunwareVideo } from "../lib/services/runware";
import { ImageInput, VideoModel, getModelConfig } from "../lib/services/types";

/**
 * Classify an error message into a category for the generation_errors table
 */
function classifyError(message: string): string {
  const lower = message.toLowerCase();
  if (
    lower.includes("timed out") ||
    lower.includes("timeout")
  )
    return "timeout";
  if (
    lower.includes("content") ||
    lower.includes("moderation") ||
    lower.includes("flagged") ||
    lower.includes("rejected") ||
    lower.includes("auditsubmitillegal")
  )
    return "content_moderation";
  if (
    lower.includes("model configuration not found") ||
    lower.includes("not configured")
  )
    return "config_error";
  if (
    lower.includes("responded with an error") ||
    lower.includes("provider")
  )
    return "provider_error";
  if (lower.includes("runware api error") || lower.includes("invalid"))
    return "api_error";
  return "system_error";
}

/**
 * Log an error to the generation_errors table
 */
async function logErrorToDb(
  db: D1Database,
  opts: {
    taskId?: string;
    userId?: string;
    errorMessage: string;
    model?: string;
    source: string;
  }
): Promise<void> {
  try {
    const errorType = classifyError(opts.errorMessage);
    await db
      .prepare(
        `INSERT INTO generation_errors (task_id, user_id, error_type, error_message, model, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        opts.taskId || null,
        opts.userId || null,
        errorType,
        opts.errorMessage,
        opts.model || null,
        opts.source,
        Date.now()
      )
      .run();
  } catch (logErr) {
    console.error("[ErrorLog] Failed to write to generation_errors:", logErr);
  }
}

interface Env {
  DB: D1Database;
  R2_BUCKET: R2Bucket;
  RUNWARE_API_KEY: string;
  VIDEO_QUEUE: Queue;
  POSTHOG_API_KEY?: string;
  POSTHOG_HOST?: string;
}

async function captureWorkerException(
  error: unknown,
  env: Env,
  context: { distinctId?: string; taskId?: string; [key: string]: unknown }
): Promise<void> {
  const apiKey = env.POSTHOG_API_KEY;
  if (!apiKey) {
    console.warn("[PostHog] POSTHOG_API_KEY not set — exception not captured. Run: wrangler secret put POSTHOG_API_KEY --config wrangler.consumer.jsonc");
    return;
  }

  const host = env.POSTHOG_HOST || "https://eu.i.posthog.com";
  const { distinctId = "worker", taskId, ...extra } = context;
  const errorMessage =
    error instanceof Error ? error.message : String(error);
  const errorStack =
    error instanceof Error ? error.stack : undefined;

  try {
    const resp = await fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        distinct_id: distinctId,
        event: "$exception",
        properties: {
          $exception_message: errorMessage,
          $exception_stack_trace_raw: errorStack,
          $exception_type: error instanceof Error ? error.constructor.name : "Error",
          $exception_source: "worker",
          taskId,
          ...extra,
        },
      }),
    });
    if (!resp.ok) {
      console.warn(`[PostHog] Failed to capture exception: ${resp.status} ${resp.statusText}`);
    }
  } catch (fetchErr) {
    console.warn("[PostHog] Failed to send exception:", fetchErr);
  }
}

/**
 * Capture a video generation as a PostHog $ai_generation event.
 * Maps Runware video model calls to PostHog's LLM analytics schema
 * so they appear in the LLM analytics dashboard alongside LLM calls.
 */
async function captureVideoGeneration(
  env: Env,
  opts: {
    distinctId: string;
    traceId: string;
    model: string;
    prompt: string;
    resolution: string;
    duration: number;
    latencyMs: number;
    success: boolean;
    error?: string;
    videoUrl?: string;
    cost?: number; // Actual cost from Runware API (USD)
  }
): Promise<void> {
  const apiKey = env.POSTHOG_API_KEY;
  if (!apiKey) {
    console.warn("[PostHog] POSTHOG_API_KEY not set — $ai_generation event not captured");
    return;
  }

  const host = env.POSTHOG_HOST || "https://eu.i.posthog.com";

  // Use actual Runware API cost, fall back to model config price estimate
  const modelConfig = getModelConfig(opts.model as VideoModel);
  const totalCost = opts.cost ?? modelConfig?.price;

  try {
    const resp = await fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        distinct_id: opts.distinctId,
        event: "$ai_generation",
        properties: {
          $ai_provider: "runware",
          $ai_model: opts.model,
          $ai_input: JSON.stringify([{ role: "user", content: opts.prompt }]),
          $ai_output_choices: opts.success
            ? JSON.stringify([{ role: "assistant", content: opts.videoUrl }])
            : undefined,
          $ai_latency: opts.latencyMs / 1000, // seconds
          $ai_is_error: !opts.success,
          $ai_error: opts.error,
          $ai_http_status: opts.success ? 200 : 500,
          $ai_trace_id: opts.traceId,
          $ai_input_cost_usd: 0, // Video generation has no separate input cost
          $ai_output_cost_usd: totalCost, // Full generation cost
          $ai_model_parameters: JSON.stringify({
            resolution: opts.resolution,
            duration: opts.duration,
            task_type: "video_generation",
          }),
          // Custom properties for video-specific context
          video_resolution: opts.resolution,
          video_duration_seconds: opts.duration,
          video_url: opts.videoUrl,
        },
      }),
    });
    if (!resp.ok) {
      console.warn(`[PostHog] Failed to capture $ai_generation: ${resp.status} ${resp.statusText}`);
    }
  } catch (fetchErr) {
    console.warn("[PostHog] Failed to send $ai_generation:", fetchErr);
  }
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
  generateAudio?: boolean; // Whether to generate audio (default: false)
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
        await captureWorkerException(error, env, {
          distinctId: message.body.userId,
          taskId: message.body.taskId,
          model: message.body.model,
          stage: "queue_consumer",
        });
        message.retry(); // Retry on failure (up to max_retries)
      }
    }
  },

  /**
   * Scheduled cron job: runs every 15 minutes to:
   * 1. Re-queue pending tasks older than 5 minutes
   * 2. Mark videos as failed if they've been processing for more than 10 minutes
   */
  async scheduled(
    event: ScheduledEvent,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    console.log("[Cron] 🕐 Running scheduled maintenance...");

    try {
      // First, re-queue orphaned pending tasks
      console.log("[Cron] Checking for orphaned pending tasks...");
      const requeuedCount = await requeuePendingTasks(env);
      console.log(`[Cron] ✅ Re-queued ${requeuedCount} pending task(s)`);

      // Then, fail stuck processing tasks
      console.log("[Cron] Checking for stuck processing tasks...");
      await checkAndFailStuckVideos(env);
      console.log("[Cron] ✅ Stuck video check completed");

      console.log("[Cron] ✅ Scheduled maintenance completed successfully");
    } catch (error) {
      console.error(
        "[Cron] ❌ Failed to complete scheduled maintenance:",
        error
      );

      await logErrorToDb(env.DB, {
        errorMessage: `Scheduled maintenance failed: ${error instanceof Error ? error.message : "Unknown error"}`,
        source: "cron",
      });
    }
  },

  /**
   * HTTP fetch handler for manual triggers and health checks
   */
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Health check endpoint
    if (url.pathname === "/health") {
      return new Response(
        JSON.stringify({
          status: "ok",
          timestamp: Date.now(),
          service: "cena-video-processor",
        }),
        {
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Manual trigger for re-queuing pending tasks
    if (url.pathname === "/requeue-pending" && request.method === "POST") {
      try {
        const count = await requeuePendingTasks(env);
        return new Response(
          JSON.stringify({
            success: true,
            message: `Re-queued ${count} pending tasks`,
            count,
          }),
          {
            headers: { "Content-Type": "application/json" },
          }
        );
      } catch (error) {
        return new Response(
          JSON.stringify({
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
          }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          }
        );
      }
    }

    return new Response("Not found", { status: 404 });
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
    generateAudio,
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

  let genStartTime = Date.now();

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

    const genStartTime = Date.now();
    const result = await generateRunwareVideo({
      prompt,
      model,
      resolution,
      duration,
      imageInputs,
      generateAudio,
      r2Bucket: env.R2_BUCKET,
      apiKey: env.RUNWARE_API_KEY, // Pass API key from Cloudflare Worker env
      baseUrl, // Pass base URL for image access
    });
    const genLatencyMs = Date.now() - genStartTime;

    console.log(`[Queue Consumer] ✅ Video generated for task ${taskId}`);
    console.log(`[Queue Consumer] Video URL: ${result.videoUrl}`);
    console.log(`[Queue Consumer] R2 Key: ${result.r2Key}`);

    // Capture successful generation to PostHog LLM analytics
    await captureVideoGeneration(env, {
      distinctId: userId,
      traceId: taskId,
      model,
      prompt,
      resolution,
      duration,
      latencyMs: genLatencyMs,
      success: true,
      videoUrl: result.videoUrl,
      cost: result.cost,
    });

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
        has_audio,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
        generateAudio ? 1 : 0,
        Date.now()
      )
      .run();

    console.log(
      `[Queue Consumer] ✅ Task ${taskId} completed successfully and saved to history`
    );
  } catch (error) {
    console.error(`[Queue Consumer] ❌ Task ${taskId} failed:`, error);
    await captureWorkerException(error, env, {
      distinctId: userId,
      taskId,
      model,
      stage: "video_generation",
    });

    // Capture failed generation to PostHog LLM analytics
    const failLatencyMs = Date.now() - genStartTime;
    await captureVideoGeneration(env, {
      distinctId: userId,
      traceId: taskId,
      model,
      prompt,
      resolution,
      duration,
      latencyMs: failLatencyMs,
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    // Update task as failed
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error occurred";

    // Log to centralized generation_errors table
    await logErrorToDb(env.DB, {
      taskId,
      userId,
      errorMessage,
      model,
      source: "queue_consumer",
    });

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

      // Log the DB update failure too
      await logErrorToDb(env.DB, {
        taskId,
        userId,
        errorMessage: `Failed to update task status: ${updateError instanceof Error ? updateError.message : "Unknown error"}`,
        model,
        source: "queue_consumer",
      });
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

      const timeoutMessage = `Video generation timed out after ${elapsedMinutes} minutes`;

      await env.DB.prepare(
        `UPDATE video_tasks
         SET status = "failed",
             error_message = ?,
             updated_at = ?
         WHERE id = ?`
      )
        .bind(timeoutMessage, now, taskId)
        .run();

      await logErrorToDb(env.DB, {
        taskId,
        userId: task.user_id as string,
        errorMessage: timeoutMessage,
        source: "cron",
      });

      console.log(`[Cron] ✅ Task ${taskId} marked as failed`);
    }

    console.log(
      `[Cron] Successfully processed ${stuckTasks.results.length} stuck video(s)`
    );
  } catch (error) {
    console.error("[Cron] Error checking stuck videos:", error);

    await logErrorToDb(env.DB, {
      errorMessage: `Stuck video check failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      source: "cron",
    });

    throw error;
  }
}

/**
 * Re-queue pending tasks that have been stuck for more than 5 minutes
 * This handles cases where queue messages were lost or failed
 */
async function requeuePendingTasks(env: Env): Promise<number> {
  const now = Date.now();
  const fiveMinutesAgo = now - 5 * 60 * 1000; // 5 minutes in milliseconds

  console.log("[Requeue] Checking for orphaned pending tasks...");

  try {
    // Find all tasks with status='pending' that were created more than 5 minutes ago
    const orphanedTasks = await env.DB.prepare(
      `SELECT id, user_id, prompt, model, resolution, duration, workspace_id, scene_id, image_count
       FROM video_tasks 
       WHERE status = "pending" 
       AND created_at < ?`
    )
      .bind(fiveMinutesAgo)
      .all();

    if (!orphanedTasks.results || orphanedTasks.results.length === 0) {
      console.log("[Requeue] No orphaned pending tasks found");
      return 0;
    }

    console.log(
      `[Requeue] Found ${orphanedTasks.results.length} orphaned pending task(s)`
    );

    let requeuedCount = 0;

    // Re-queue each task
    for (const task of orphanedTasks.results) {
      const taskId = task.id as string;
      const elapsedMinutes = Math.floor(
        (now - (task.created_at as number)) / (60 * 1000)
      );

      console.log(
        `[Requeue] Re-queuing task ${taskId} (pending for ${elapsedMinutes} minutes)`
      );

      try {
        // Note: We don't have user info, so we'll use placeholder values
        // This is a limitation but better than leaving tasks stuck
        await env.VIDEO_QUEUE.send({
          taskId,
          userId: task.user_id as string,
          username: "System", // Placeholder
          userAvatar: "", // Placeholder
          prompt: task.prompt as string,
          model: task.model as VideoModel,
          resolution: task.resolution as string,
          duration: task.duration as number,
          generateAudio: false, // Default to false for re-queued tasks
          workspaceId: (task.workspace_id as number) || undefined,
          sceneId: (task.scene_id as number) || undefined,
          // Note: We can't re-construct imageInputs without additional database queries
          // Tasks with images may need manual intervention
        });

        requeuedCount++;
        console.log(`[Requeue] ✅ Task ${taskId} re-queued successfully`);
      } catch (error) {
        console.error(`[Requeue] ❌ Failed to re-queue task ${taskId}:`, error);

        await logErrorToDb(env.DB, {
          taskId,
          userId: task.user_id as string,
          errorMessage: `Failed to re-queue task: ${error instanceof Error ? error.message : "Unknown error"}`,
          source: "requeue",
        });
      }
    }

    console.log(
      `[Requeue] Successfully re-queued ${requeuedCount}/${orphanedTasks.results.length} task(s)`
    );

    return requeuedCount;
  } catch (error) {
    console.error("[Requeue] Error re-queuing pending tasks:", error);

    await logErrorToDb(env.DB, {
      errorMessage: `Requeue sweep failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      source: "requeue",
    });

    throw error;
  }
}
