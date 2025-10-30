import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

// Zod schema for tag vote toggle request
const tagSchema = z.object({
  tag: z.enum(["selected", "funny", "best", "trash"]),
});

/**
 * PATCH /api/video/[key]/tag
 * Toggle user's vote for a specific tag on a video
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    // Authenticate user
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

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

    // Check if video exists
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

    // Check if user has already voted for this tag
    const existingVote = await db
      .prepare(
        "SELECT * FROM video_tag_votes WHERE video_id = ? AND user_id = ? AND tag = ?"
      )
      .bind(videoIdNum, userId, tag)
      .first();

    let userVoted: boolean;

    if (existingVote) {
      // Remove vote (un-vote this tag)
      await db
        .prepare(
          "DELETE FROM video_tag_votes WHERE video_id = ? AND user_id = ? AND tag = ?"
        )
        .bind(videoIdNum, userId, tag)
        .run();
      userVoted = false;
    } else {
      // Add vote (vote for this tag)
      await db
        .prepare(
          "INSERT INTO video_tag_votes (video_id, user_id, tag, created_at) VALUES (?, ?, ?, ?)"
        )
        .bind(videoIdNum, userId, tag, Date.now())
        .run();
      userVoted = true;
    }

    // Get updated vote counts for all tags
    const voteCounts = await db
      .prepare(
        `SELECT tag, COUNT(*) as count 
         FROM video_tag_votes 
         WHERE video_id = ? 
         GROUP BY tag`
      )
      .bind(videoIdNum)
      .all();

    // Get all tags the current user has voted for on this video
    const userVotes = await db
      .prepare(
        "SELECT tag FROM video_tag_votes WHERE video_id = ? AND user_id = ?"
      )
      .bind(videoIdNum, userId)
      .all();

    const userVotedTags = (userVotes.results || []).map(
      (row: any) => row.tag
    );

    // Format vote counts with defaults for all tags
    const tagCounts: Record<string, number> = {
      selected: 0,
      funny: 0,
      best: 0,
      trash: 0,
    };
    (voteCounts.results || []).forEach((row: any) => {
      tagCounts[row.tag] = row.count;
    });

    return NextResponse.json({
      success: true,
      data: {
        tag,
        userVoted,
        tagCounts,
        userVotedTags,
      },
    });
  } catch (error) {
    console.error("Error toggling tag vote:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
