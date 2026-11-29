import { captureServerException } from "@/lib/posthog";
import {
  FREE_LIMIT_REACHED_MESSAGE,
  FREE_GENERATION_LIMIT,
  INSERT_TASK_WITHIN_FREE_LIMIT_SQL,
  getConfiguredPaidPlanSlugs,
  getRemainingFreeGenerations,
  isPaidUser,
} from "@/lib/services/generation-limits";
import { ImagePurpose, VideoModel } from "@/lib/services/types";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  prompt: z.string().min(1, "Prompt is required"),
  model: z.custom<VideoModel>().default("vidu-q3"),
  resolution: z.string().optional(),
  duration: z.number().optional(),
  generate_audio: z.boolean().optional().default(false), // Whether to generate audio (default: false)
  workspace_id: z.number().optional(),
  scene_id: z.number().optional(), // Scene ID for organizing videos
  image_inputs: z
    .array(
      z.object({
        imageId: z.number(),
        purpose: z.enum([
          "first-frame",
          "last-frame",
          "reference-asset",
          "reference-style",
        ] as const),
      })
    )
    .optional(), // Images with assigned purposes
  count: z.number().int().min(1).max(5).default(1), // Number of generations (1-5)
});

export async function POST(request: NextRequest) {
  let authedUserId: string | null = null;
  let parsedModel: string | null = null;

  try {
    // Check authentication
    const { userId, has } = await auth();
    authedUserId = userId;
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Get user info from Clerk
    const user = await currentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const {
      prompt,
      model,
      resolution,
      duration,
      generate_audio,
      workspace_id,
      scene_id,
      image_inputs,
      count,
    } = requestSchema.parse(body);

    parsedModel = model;

    console.log(
      `Queueing ${count} video generation(s) with ${model} model. Prompt:`,
      prompt
    );

    // Access Cloudflare bindings
    const { env } = getCloudflareContext();
    const db = env.DB;
    const videoQueue = env.VIDEO_QUEUE;

    if (!db) {
      throw new Error("Database not configured");
    }
    // If targeting a scene, prevent generation for special Scene 0
    if (scene_id) {
      const special = await db
        .prepare(
          "SELECT is_special, special_kind FROM scenes WHERE id = ? AND is_special = 1 AND special_kind = 'scene-0'"
        )
        .bind(scene_id)
        .first();
      if (special) {
        return NextResponse.json(
          { success: false, error: "Generation is disabled for Scene 0 (assets-only)." },
          { status: 400 }
        );
      }
    }

    if (!videoQueue) {
      throw new Error("Video queue not configured");
    }

    // Free-tier cap: users without a paid plan get a lifetime allowance of
    // FREE_GENERATION_LIMIT generations. Paid users are unlimited.
    const isPaid = isPaidUser(has, getConfiguredPaidPlanSlugs(env));
    const freeRemaining = await getRemainingFreeGenerations(db, userId, isPaid);

    if (freeRemaining <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: FREE_LIMIT_REACHED_MESSAGE,
          limitReached: true,
        },
        { status: 402 }
      );
    }

    // Check concurrent task limit (max 10 per user)
    const activeTasksResult = await db
      .prepare(
        `SELECT COUNT(*) as count FROM video_tasks 
         WHERE user_id = ? AND status IN ("pending", "processing")`
      )
      .bind(userId)
      .first();

    const activeCount = (activeTasksResult?.count as number) || 0;
    
    // Calculate how many generations we can actually create
    const maxAllowed = 10 - activeCount;
    if (maxAllowed <= 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "You have 10 videos currently generating. Please wait for one to complete before creating another.",
        },
        { status: 429 }
      );
    }

    // Determine how many tasks to create (may be less than requested if the
    // concurrent limit or the free allowance would be exceeded)
    const tasksToCreate = Math.min(count, maxAllowed, freeRemaining);
    const limitedByFreeTier = freeRemaining < Math.min(count, maxAllowed);

    // Fetch R2 keys for selected images with purposes (if any)
    let imageInputsWithR2Keys: Array<{ r2Key: string; purpose: ImagePurpose }> =
      [];
    if (image_inputs && image_inputs.length > 0) {
      const imageIds = image_inputs.map((img) => img.imageId);
      const placeholders = imageIds.map(() => "?").join(",");
      const imagesResult = await db
        .prepare(
          `SELECT id, r2_key FROM workspace_images WHERE id IN (${placeholders})`
        )
        .bind(...imageIds)
        .all();

      if (imagesResult.results) {
        // Map R2 keys to purposes
        const idToR2Key = new Map(
          imagesResult.results.map((row) => [
            row.id as number,
            row.r2_key as string,
          ])
        );

        imageInputsWithR2Keys = image_inputs
          .map((img) => {
            const r2Key = idToR2Key.get(img.imageId);
            if (!r2Key) return null;
            return { r2Key, purpose: img.purpose };
          })
          .filter((img) => img !== null) as Array<{
          r2Key: string;
          purpose: ImagePurpose;
        }>;

        console.log(
          `Selected ${imageInputsWithR2Keys.length} image(s) for video generation with purposes`
        );
      }
    }

    // Get user display info
    const username =
      user.username ||
      user.firstName ||
      user.emailAddresses[0]?.emailAddress ||
      "Anonymous";
    const userAvatar = user.imageUrl;

    // Get base URL from request for constructing absolute image URLs
    const baseUrl = new URL(request.url).origin;
    console.log(`Base URL for image access: ${baseUrl}`);

    // Create multiple tasks in a loop
    const taskIds: string[] = [];
    const now = Date.now();

    for (let i = 0; i < tasksToCreate; i++) {
      // Generate unique task ID for each generation
      const taskId = crypto.randomUUID();

      // Create task record immediately.
      //
      // Free users insert through a statement that re-checks their allowance,
      // so two concurrent requests cannot both spend the last free generation.
      const taskBindings = [
        taskId,
        userId,
        prompt,
        model,
        resolution || "1080p",
        duration || 5,
        workspace_id || null,
        scene_id || null,
        imageInputsWithR2Keys.length,
        now,
        now,
      ] as const;

      if (isPaid) {
        await db
          .prepare(
            `INSERT INTO video_tasks (
          id,
          user_id,
          prompt,
          model,
          resolution,
          duration,
          status,
          workspace_id,
          scene_id,
          image_count,
          created_at,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, "pending", ?, ?, ?, ?, ?)`
          )
          .bind(...taskBindings)
          .run();
      } else {
        const guarded = await db
          .prepare(INSERT_TASK_WITHIN_FREE_LIMIT_SQL)
          .bind(...taskBindings, userId, FREE_GENERATION_LIMIT)
          .run();

        if (!guarded.meta?.changes) {
          console.log(
            `Free generation limit reached for user ${userId} while queueing; stopping at ${taskIds.length} task(s)`
          );
          break;
        }
      }

      console.log(`Task ${taskId} created with status: pending (${i + 1}/${tasksToCreate})`);

      // Send message to queue for processing
      await videoQueue.send({
        taskId,
        userId,
        username,
        userAvatar,
        prompt,
        model,
        resolution: resolution || "1080p",
        duration: duration || 5,
        generateAudio: generate_audio,
        workspaceId: workspace_id,
        sceneId: scene_id,
        imageInputs:
          imageInputsWithR2Keys.length > 0 ? imageInputsWithR2Keys : undefined,
        baseUrl, // Pass base URL so worker can construct absolute image URLs
      });

      console.log(`Task ${taskId} sent to queue for processing`);
      taskIds.push(taskId);
    }

    // A free user who lost the race for their last generation gets no tasks
    if (taskIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: FREE_LIMIT_REACHED_MESSAGE,
          limitReached: true,
        },
        { status: 402 }
      );
    }

    const createdCount = taskIds.length;
    const partialSuccess = createdCount < count;

    // Return immediately with task IDs
    return NextResponse.json({
      success: true,
      taskIds,
      count: createdCount,
      requestedCount: count,
      partialSuccess,
      status: "pending",
      message: partialSuccess
        ? limitedByFreeTier
          ? `Created ${createdCount} of ${count} requested video generation(s). You have reached your free generation limit \u2014 visit /pricing to generate more.`
          : `Created ${createdCount} of ${count} requested video generation(s) due to concurrent limit.`
        : `Created ${createdCount} video generation(s).`,
    });
  } catch (error) {
    console.error("Error creating video task:", error);
    captureServerException(error, {
      route: "/api/generate-video",
    });

    // Log to generation_errors table
    try {
      const { env: cfEnv } = getCloudflareContext();
      if (cfEnv.DB) {
        const errorMsg =
          error instanceof z.ZodError
            ? `Validation error: ${error.errors.map((e) => e.message).join(", ")}`
            : error instanceof Error
              ? error.message
              : "Failed to create video task";
        await cfEnv.DB.prepare(
          `INSERT INTO generation_errors (task_id, user_id, error_type, error_message, model, source, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            null,
            authedUserId,
            error instanceof z.ZodError ? "config_error" : "system_error",
            errorMsg,
            parsedModel,
            "api_route",
            Date.now()
          )
          .run();
      }
    } catch {
      // Don't let error logging prevent the response
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request data",
          details: error.errors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to create video task",
      },
      { status: 500 }
    );
  }
}
