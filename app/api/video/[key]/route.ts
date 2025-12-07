import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await context.params;
    console.log(`[Video Serve] Fetching video: ${key}`);

    // Get R2 bucket using the official OpenNext method
    const { env } = getCloudflareContext();
    const r2Bucket = env.R2_BUCKET;

    if (!r2Bucket) {
      console.error("[Video Serve] R2 bucket not configured");
      return NextResponse.json(
        { error: "R2 bucket not configured" },
        { status: 500 }
      );
    }

    // Handle range requests for video streaming
    const range = request.headers.get("range");

    if (range) {
      // For range requests, use head() first to get metadata without fetching the body
      const headObject = await r2Bucket.head(key);

      if (!headObject) {
        console.log(`[Video Serve] Video not found: ${key}`);
        return NextResponse.json({ error: "Video not found" }, { status: 404 });
      }

      const fileSize = headObject.size;
      const contentType = key.toLowerCase().endsWith(".mp4")
        ? "video/mp4"
        : headObject.httpMetadata?.contentType || "application/octet-stream";

      // Parse range header
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = end - start + 1;

      console.log(
        `[Video Serve] Range request for ${key}: bytes ${start}-${end}/${fileSize}`
      );

      // Get only the requested range from R2
      const rangeObject = await r2Bucket.get(key, {
        range: { offset: start, length: chunksize },
      });

      if (!rangeObject) {
        return NextResponse.json(
          { error: "Range not satisfiable" },
          { status: 416 }
        );
      }

      return new NextResponse(rangeObject.body, {
        status: 206,
        headers: {
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": chunksize.toString(),
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    // Full file request - get the entire object
    const object = await r2Bucket.get(key);

    if (!object) {
      console.log(`[Video Serve] Video not found: ${key}`);
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    console.log(
      `[Video Serve] Serving full video: ${key}, size: ${object.size} bytes`
    );

    // Determine content type based on file extension
    const contentType = key.toLowerCase().endsWith(".mp4")
      ? "video/mp4"
      : object.httpMetadata?.contentType || "application/octet-stream";

    // Full file response
    return new NextResponse(object.body, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": object.size.toString(),
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("[Video Serve] Error serving video:", error);
    return NextResponse.json(
      {
        error: "Failed to serve video",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
