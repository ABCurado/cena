import { VideoModel } from "@/lib/services/types";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  prompt: z.string().min(1, "Prompt is required"),
  model: z.custom<VideoModel>().default("vidu-q1"),
  resolution: z.string().optional(),
  duration: z.number().optional(),
  workspace_id: z.number().optional(),
  scene_id: z.number().optional(), // Scene ID for organizing videos
  image_ids: z.array(z.number()).optional(), // IDs of workspace images to use as first frame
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
      image_ids,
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

    if (!videoQueue) {
      throw new Error("Video queue not configured");
    }

    // Check concurrent task limit (max 5 per user)
    const activeTasksResult = await db
      .prepare(
        `SELECT COUNT(*) as count FROM video_tasks 
         WHERE user_id = ? AND status IN ("pending", "processing")`
      )
      .bind(userId)
      .first();

    const activeCount = (activeTasksResult?.count as number) || 0;
    if (activeCount >= 5) {
      return NextResponse.json(
        {
          success: false,
          error:
            "You have 5 videos currently generating. Please wait for one to complete before creating another.",
        },
        { status: 429 }
      );
    }

    // Fetch R2 keys for selected images (if any)
    let imageR2Keys: string[] = [];
    if (image_ids && image_ids.length > 0) {
      const placeholders = image_ids.map(() => "?").join(",");
      const imagesResult = await db
        .prepare(
          `SELECT r2_key FROM workspace_images WHERE id IN (${placeholders})`
        )
        .bind(...image_ids)
        .all();

      if (imagesResult.results) {
        imageR2Keys = imagesResult.results.map((row) => row.r2_key as string);
        console.log(
          `Selected ${imageR2Keys.length} image(s) for image-to-video generation`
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
        imageR2Keys.length,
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
      imageR2Keys: imageR2Keys.length > 0 ? imageR2Keys : undefined,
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
