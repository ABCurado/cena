import { ImagePurpose, VideoModel } from "@/lib/services/types";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  prompt: z.string().min(1, "Prompt is required"),
  model: z.custom<VideoModel>().default("vidu-q2"),
  resolution: z.string().optional(),
  duration: z.number().optional(),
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
});

export async function POST(request: NextRequest) {
  try {
    // Check authentication
    const { userId } = await auth();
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
      workspace_id,
      scene_id,
      image_inputs,
    } = requestSchema.parse(body);

    console.log(
      `Queueing video generation with ${model} model. Prompt:`,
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

    // Check concurrent task limit (max 10 per user)
    const activeTasksResult = await db
      .prepare(
        `SELECT COUNT(*) as count FROM video_tasks 
         WHERE user_id = ? AND status IN ("pending", "processing")`
      )
      .bind(userId)
      .first();

    const activeCount = (activeTasksResult?.count as number) || 0;
    if (activeCount >= 10) {
      return NextResponse.json(
        {
          success: false,
          error:
            "You have 10 videos currently generating. Please wait for one to complete before creating another.",
        },
        { status: 429 }
      );
    }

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

    // Generate unique task ID
    const taskId = crypto.randomUUID();

    // Get user display info
    const username =
      user.username ||
      user.firstName ||
      user.emailAddresses[0]?.emailAddress ||
      "Anonymous";
    const userAvatar = user.imageUrl;

    // Create task record immediately
    const now = Date.now();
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
      .bind(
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
        now
      )
      .run();

    console.log(`Task ${taskId} created with status: pending`);

    // Get base URL from request for constructing absolute image URLs
    const baseUrl = new URL(request.url).origin;
    console.log(`Base URL for image access: ${baseUrl}`);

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
      workspaceId: workspace_id,
      sceneId: scene_id,
      imageInputs:
        imageInputsWithR2Keys.length > 0 ? imageInputsWithR2Keys : undefined,
      baseUrl, // Pass base URL so worker can construct absolute image URLs
    });

    console.log(`Task ${taskId} sent to queue for processing`);

    // Return immediately with task ID
    return NextResponse.json({
      success: true,
      taskId,
      status: "pending",
      message: "Video generation queued",
    });
  } catch (error) {
    console.error("Error creating video task:", error);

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
