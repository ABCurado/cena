import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

// Note: Edge runtime removed due to OpenNext limitation with nested dynamic routes

/**
 * GET /api/workspaces/[id]/videos
 * List videos for a specific workspace
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const { id } = await params;
    const workspaceId = parseInt(id);
    if (isNaN(workspaceId)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace ID" },
        { status: 400 }
      );
    }

    const videos = await db
      .prepare(
        "SELECT * FROM video_history WHERE workspace_id = ? ORDER BY CASE WHEN tag = 'selected' THEN 0 ELSE 1 END, created_at DESC LIMIT 50"
      )
      .bind(workspaceId)
      .all();

    return NextResponse.json({
      success: true,
      data: videos.results || [],
    });
  } catch (error) {
    console.error("Error in GET /api/workspaces/[id]/videos:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
