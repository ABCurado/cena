import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

// Zod schema for tag update request
const tagSchema = z.object({
  tag: z.enum(["selected", "funny", "best"]).nullable(),
});

/**
 * PATCH /api/video/[key]/tag
 * Update the tag for a specific video
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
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

    const { key } = await params;
    const videoIdNum = parseInt(key);

    if (isNaN(videoIdNum)) {
      return NextResponse.json(
        { success: false, error: "Invalid video ID" },
        { status: 400 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const validation = tagSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Invalid tag value" },
        { status: 400 }
      );
    }

    const { tag } = validation.data;

    // First, check if video exists
    const existingVideo = await db
      .prepare("SELECT * FROM video_history WHERE id = ?")
      .bind(videoIdNum)
      .first();

    if (!existingVideo) {
      return NextResponse.json(
        { success: false, error: "Video not found" },
        { status: 404 }
      );
    }

    // Update the video tag
    const updateResult = await db
      .prepare("UPDATE video_history SET tag = ? WHERE id = ?")
      .bind(tag, videoIdNum)
      .run();

    // Fetch the updated video
    const updatedVideo = await db
      .prepare("SELECT * FROM video_history WHERE id = ?")
      .bind(videoIdNum)
      .first();

    return NextResponse.json({
      success: true,
      data: updatedVideo,
    });
  } catch (error) {
    console.error("Error updating video tag:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
