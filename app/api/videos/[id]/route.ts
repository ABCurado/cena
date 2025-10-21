import { deleteFromR2 } from "@/lib/services/r2";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

/**
 * DELETE /api/videos/[id]
 * Hard delete a video from database and R2 storage
 * Admin only - requires user to have publicMetadata.admin = true
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Get authenticated user
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized - not signed in" },
        { status: 401 }
      );
    }

    // Verify user is admin
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    const isAdmin = user.publicMetadata?.admin === true;

    if (!isAdmin) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden - admin privileges required",
        },
        { status: 403 }
      );
    }

    const { env } = getCloudflareContext();
    const db = env.DB;
    const r2Bucket = env.R2_BUCKET;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const { id } = await params;
    const videoId = parseInt(id);

    if (isNaN(videoId)) {
      return NextResponse.json(
        { success: false, error: "Invalid video ID" },
        { status: 400 }
      );
    }

    // Get video to retrieve r2_key for deletion
    const video = await db
      .prepare("SELECT id, r2_key FROM video_history WHERE id = ?")
      .bind(videoId)
      .first<{ id: number; r2_key: string }>();

    if (!video) {
      return NextResponse.json(
        { success: false, error: "Video not found" },
        { status: 404 }
      );
    }

    // Delete video from database
    await db
      .prepare("DELETE FROM video_history WHERE id = ?")
      .bind(videoId)
      .run();

    // Delete video from R2 storage
    if (r2Bucket && video.r2_key) {
      try {
        await deleteFromR2(r2Bucket, video.r2_key);
      } catch (error) {
        console.error(`Failed to delete video from R2: ${video.r2_key}`, error);
        // Continue even if R2 deletion fails - database record is already deleted
      }
    }

    return NextResponse.json({
      success: true,
      message: "Video deleted successfully",
    });
  } catch (error) {
    console.error("Error in DELETE /api/videos/[id]:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
