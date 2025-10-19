import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      throw new Error("Database not configured");
    }

    // Get pagination parameters from URL
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "30");
    const offset = parseInt(searchParams.get("offset") || "0");

    // Fetch history from D1 (newest first)
    // Exclude uploaded videos (model='uploaded') - they are private to workspaces
    const { results } = await db
      .prepare(
        `SELECT DISTINCT
          id,
          user_id,
          username,
          user_avatar,
          prompt,
          video_url,
          r2_key,
          model,
          tag,
          created_at
        FROM video_history
        WHERE model != 'uploaded'
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?`
      )
      .bind(limit, offset)
      .all();

    return NextResponse.json({
      success: true,
      data: results,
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
