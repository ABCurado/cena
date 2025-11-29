import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      throw new Error("Database not configured");
    }

    // Get current user (may be null if not authenticated)
    const { userId } = await auth();

    // Get pagination and sorting parameters from URL
    const { searchParams } = new URL(request.url);
    const countOnly = searchParams.get("count") === "true";
    const limit = parseInt(searchParams.get("limit") || "30");
    const offset = parseInt(searchParams.get("offset") || "0");
    const sortBy = searchParams.get("sortBy") || "emoji"; // "time" or "emoji"

    // If count-only request, return total count of non-deleted videos
    if (countOnly) {
      const countResult = await db
        .prepare(
          `SELECT COUNT(DISTINCT vh.id) as total
           FROM video_history vh
           WHERE vh.model != 'uploaded'
             AND NOT EXISTS (
               SELECT 1 FROM video_tag_votes vtv
               WHERE vtv.video_id = vh.id AND vtv.tag = 'trash'
             )`
        )
        .first<{ total: number }>();

      return NextResponse.json({
        success: true,
        count: countResult?.total || 0,
      });
    }

    // Fetch history from D1
    // Exclude uploaded videos (model='uploaded') - they are private to workspaces
    // sortBy=emoji: Use time+reactions decay algorithm
    //   Score formula: reaction_score - (age_hours / 24) to balance freshness and quality
    //   Reaction weights: Diamond=5, Eyes=3, Laugh=2, Trash=-10
    // sortBy=time: Pure chronological order (most recent first)
    
    const query = sortBy === "time"
      ? `SELECT 
          vh.id,
          vh.user_id,
          vh.username,
          vh.user_avatar,
          vh.prompt,
          vh.video_url,
          vh.r2_key,
          vh.model,
          vh.tag,
          vh.created_at
        FROM video_history vh
        WHERE vh.model != 'uploaded'
        ORDER BY vh.created_at DESC
        LIMIT ? OFFSET ?`
      : `SELECT 
          vh.id,
          vh.user_id,
          vh.username,
          vh.user_avatar,
          vh.prompt,
          vh.video_url,
          vh.r2_key,
          vh.model,
          vh.tag,
          vh.created_at,
          (
            COALESCE(SUM(CASE WHEN vtv.tag = 'selected' THEN 5 ELSE 0 END), 0) +
            COALESCE(SUM(CASE WHEN vtv.tag = 'funny' THEN 3 ELSE 0 END), 0) +
            COALESCE(SUM(CASE WHEN vtv.tag = 'best' THEN 2 ELSE 0 END), 0) +
            COALESCE(SUM(CASE WHEN vtv.tag = 'trash' THEN -10 ELSE 0 END), 0)
          ) - 
          (
            (CAST(strftime('%s', 'now') AS REAL) - (vh.created_at / 1000.0)) / 86400.0
          ) AS decay_score
        FROM video_history vh
        LEFT JOIN video_tag_votes vtv ON vtv.video_id = vh.id
        WHERE vh.model != 'uploaded'
        GROUP BY vh.id
        ORDER BY decay_score DESC
        LIMIT ? OFFSET ?`;

    const { results } = await db
      .prepare(query)
      .bind(limit, offset)
      .all();

    // For each video, get tag vote counts and user's votes
    const videosWithVotes = await Promise.all(
      (results || []).map(async (video: any) => {
        // Get vote counts for each tag
        const voteCounts = await db
          .prepare(
            `SELECT tag, COUNT(*) as count 
             FROM video_tag_votes 
             WHERE video_id = ? 
             GROUP BY tag`
          )
          .bind(video.id)
          .all();

        const tagCounts: Record<string, number> = {
          selected: 0,
          funny: 0,
          best: 0,
          trash: 0,
        };
        (voteCounts.results || []).forEach((row: any) => {
          tagCounts[row.tag] = row.count;
        });

        // Get user's voted tags if authenticated
        let userVotedTags: string[] = [];
        if (userId) {
          const userVotes = await db
            .prepare(
              "SELECT tag FROM video_tag_votes WHERE video_id = ? AND user_id = ?"
            )
            .bind(video.id, userId)
            .all();
          userVotedTags = (userVotes.results || []).map(
            (row: any) => row.tag
          );
        }

        return {
          ...video,
          tagCounts,
          userVotedTags,
        };
      })
    );

    return NextResponse.json({
      success: true,
      data: videosWithVotes,
      pagination: {
        limit,
        offset,
        hasMore: results.length === limit,
      },
    });
  } catch (error) {
    console.error("Error fetching history:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to fetch history",
      },
      { status: 500 }
    );
  }
}
