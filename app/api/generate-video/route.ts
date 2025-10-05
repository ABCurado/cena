import { generateVideo } from "@/lib/services/veo3";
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
    // Parse and validate request body
    const body = await request.json();
    const { prompt, duration, aspectRatio } = requestSchema.parse(body);

    console.log("Generating video with prompt:", prompt);

    // Access Cloudflare bindings
    const { env } = getCloudflareContext();
    const r2Bucket = env.R2_BUCKET;

    if (!r2Bucket) {
      console.error("R2_BUCKET binding not available");
      throw new Error("R2 storage not configured");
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
