import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/user-tasks
 * Fetch all active (pending/processing) video generation tasks for the current user
 */
export async function GET(request: NextRequest) {
  try {
    // Check authentication
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Get Cloudflare bindings
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      throw new Error("Database not configured");
    }

    // Fetch active tasks for this user
    const result = await db
      .prepare(
        `SELECT * FROM video_tasks 
         WHERE user_id = ? 
         AND status IN ("pending", "processing") 
         ORDER BY created_at DESC`
      )
      .bind(userId)
      .all();

    const tasks = result.results || [];

    return NextResponse.json({
      success: true,
      tasks: tasks.map((task: any) => ({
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
      })),
    });
  } catch (error) {
    console.error("Error fetching user tasks:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to fetch user tasks",
      },
      { status: 500 }
    );
  }
}
