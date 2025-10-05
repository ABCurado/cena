import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await context.params;

    // Get R2 bucket using the official OpenNext method
    const { env } = getCloudflareContext();
    const r2Bucket = env.R2_BUCKET;

    if (!r2Bucket) {
      return NextResponse.json(
        { error: "R2 bucket not configured" },
        { status: 500 }
      );
    }

    // Get the video from R2
    const object = await r2Bucket.get(key);

    if (!object) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    // Stream the video
    return new NextResponse(object.body, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": object.size.toString(),
        "Cache-Control": "public, max-age=31536000",
      },
    });
  } catch (error) {
    console.error("Error serving video:", error);
    return NextResponse.json(
      { error: "Failed to serve video" },
      { status: 500 }
    );
  }
}
