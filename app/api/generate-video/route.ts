import { generateVideo } from "@/lib/services/veo3";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

// Configure for Edge Runtime (required for Cloudflare Workers)
export const runtime = "edge";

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

    // Generate video using Veo3 API
    const { videoUrl } = await generateVideo({
      prompt,
      duration,
      aspectRatio,
    });

    console.log("Video generated successfully:", videoUrl);

    // Return success response with video URL
    return NextResponse.json({
      success: true,
      data: {
        videoUrl,
        message: "Video generated successfully",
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
