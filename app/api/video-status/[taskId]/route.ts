import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/video-status/[taskId]
 * Poll the status of a video generation task
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    // Check authentication
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Await params (Next.js 15 requirement)
    const { taskId } = await params;

    // Get Cloudflare bindings
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      throw new Error("Database not configured");
    }

    // Fetch task from database
    const task = await db
      .prepare(
        `SELECT * FROM video_tasks 
         WHERE id = ? AND user_id = ?`
      )
      .bind(taskId, userId)
      .first();

    if (!task) {
      return NextResponse.json(
        { success: false, error: "Task not found" },
        { status: 404 }
      );
    }

    // Return task status (ensure timestamps are numbers, use snake_case to match interface)
    return NextResponse.json({
      success: true,
      task: {
        id: task.id,
        user_id: task.user_id,
        status: task.status,
        prompt: task.prompt,
        model: task.model,
        resolution: task.resolution,
        duration: Number(task.duration) || 0,
        video_url: task.video_url,
        r2_key: task.r2_key,
        error_message: task.error_message,
        workspace_id: task.workspace_id,
        created_at: Number(task.created_at) || Date.now(),
        updated_at: Number(task.updated_at) || Date.now(),
        completed_at: task.completed_at ? Number(task.completed_at) : null,
      },
    });
  } catch (error) {
    console.error("Error fetching video task status:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch task status",
      },
      { status: 500 }
    );
  }
}
