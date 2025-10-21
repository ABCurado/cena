import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

/**
 * DELETE /api/workspaces/[id]/videos/[videoId]
 * Unlink a video from a workspace (sets workspace_id to NULL)
 * Video remains in database and R2, still visible in main feed
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; videoId: string }> }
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

    const { id, videoId } = await params;
    const workspaceId = parseInt(id);
    const videoIdNum = parseInt(videoId);

    if (isNaN(workspaceId) || isNaN(videoIdNum)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace or video ID" },
        { status: 400 }
      );
    }

    // Verify video belongs to this workspace before unlinking
    const video = await db
      .prepare("SELECT id, workspace_id FROM video_history WHERE id = ?")
      .bind(videoIdNum)
      .first();

    if (!video) {
      return NextResponse.json(
        { success: false, error: "Video not found" },
        { status: 404 }
      );
    }

    if (video.workspace_id !== workspaceId) {
      return NextResponse.json(
        { success: false, error: "Video does not belong to this workspace" },
        { status: 403 }
      );
    }

    // Unlink video from workspace (set workspace_id to NULL)
    // Video remains in database and R2, still visible in main feed if not uploaded
    await db
      .prepare("UPDATE video_history SET workspace_id = NULL WHERE id = ?")
      .bind(videoIdNum)
      .run();

    return NextResponse.json({
      success: true,
      message: "Video unlinked from workspace",
    });
  } catch (error) {
    console.error(
      "Error in DELETE /api/workspaces/[id]/videos/[videoId]:",
      error
    );
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
