import { generateVideo } from "@/lib/services/veo3";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  prompt: z.string().min(1, "Prompt is required"),
  duration: z.number().optional().default(5),
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).optional().default("16:9"),
});

export async function POST(request: NextRequest) {
  try {
    // Check authentication
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Get user info from Clerk
    const user = await currentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const { prompt, duration, aspectRatio } = requestSchema.parse(body);

    console.log("Generating video with prompt:", prompt);

    // Access Cloudflare bindings
    const { env } = getCloudflareContext();
    const r2Bucket = env.R2_BUCKET;
    const db = env.DB;

    if (!r2Bucket) {
      throw new Error("R2 storage not configured");
    }

    if (!db) {
      throw new Error("Database not configured");
    }

    // Generate video using Veo3 API and upload to R2
    const result = await generateVideo({
      prompt,
      duration,
      aspectRatio,
      r2Bucket,
    });

    console.log(
      "Video generated successfully:",
      result.r2Key || result.videoUrl
    );

    // Save to history in D1
    const username =
      user.username ||
      user.firstName ||
      user.emailAddresses[0]?.emailAddress ||
      "Anonymous";
    const userAvatar = user.imageUrl;

    await db
      .prepare(
        `INSERT INTO video_history (
          user_id,
          username,
          user_avatar,
          prompt,
          video_url,
          r2_key,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        userId,
        username,
        userAvatar,
        prompt,
        result.videoUrl,
        result.r2Key || "",
        Date.now()
      )
      .run();

    console.log("Saved to history");

    // Return success response
    return NextResponse.json({
      success: true,
      data: {
        videoUrl: result.videoUrl,
        r2Key: result.r2Key,
        message: "Video generated and uploaded successfully",
      },
    });
  } catch (error) {
    console.error("Error generating video:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request data",
          details: error.errors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to generate video",
      },
      { status: 500 }
    );
  }
}
