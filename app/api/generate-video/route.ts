import { generateOpenAIVideo } from "@/lib/services/openai";
import { generateRunwayMLVideo } from "@/lib/services/runwayml";
import { generateVeo3Video } from "@/lib/services/veo3";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  prompt: z.string().min(1, "Prompt is required"),
  model: z.enum(["veo3", "openai", "runwayml"]).default("veo3"),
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
    const { prompt, model } = requestSchema.parse(body);

    console.log(`Generating video with ${model} model. Prompt:`, prompt);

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

    // Generate video using the selected model
    let result;
    if (model === "openai") {
      result = await generateOpenAIVideo({
        prompt,
        model,
        r2Bucket,
      });
    } else if (model === "runwayml") {
      result = await generateRunwayMLVideo({
        prompt,
        model,
        r2Bucket,
      });
    } else {
      result = await generateVeo3Video({
        prompt,
        model,
        r2Bucket,
      });
    }

    console.log(
      `Video generated successfully with ${model}:`,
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
          model,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        userId,
        username,
        userAvatar,
        prompt,
        result.videoUrl,
        result.r2Key || "",
        result.model,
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
