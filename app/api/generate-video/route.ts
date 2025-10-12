import { VideoModel } from "@/lib/services/types";
import { processVideoGeneration } from "@/lib/services/video-processor";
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
    const { prompt, model, resolution, duration, workspace_id } =
      requestSchema.parse(body);

    console.log(
      `Queueing video generation with ${model} model. Prompt:`,
      prompt
    );

    // Access Cloudflare bindings
    const { env, ctx } = getCloudflareContext();
    const r2Bucket = env.R2_BUCKET;
    const db = env.DB;

    if (!r2Bucket) {
      throw new Error("R2 storage not configured");
    }

    if (!db) {
      throw new Error("Database not configured");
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
          created_at,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, "pending", ?, ?, ?)`
      )
      .bind(
        taskId,
        userId,
        prompt,
        model,
        resolution || "1080p",
        duration || 5,
        workspace_id || null,
        now,
        now
      )
      .run();

    console.log(`Task ${taskId} created with status: pending`);

    // Process video generation in the background (non-blocking)
    ctx.waitUntil(
      processVideoGeneration({
        taskId,
        db,
        r2Bucket,
        prompt,
        model,
        resolution: resolution || "1080p",
        duration: duration || 5,
        userId,
        username,
        userAvatar,
        workspaceId: workspace_id,
      })
    );

    // Return immediately with task ID
    return NextResponse.json({
      success: true,
      taskId,
      status: "pending",
      message: "Video generation started",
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
