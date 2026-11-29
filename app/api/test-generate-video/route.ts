import { ImagePurpose, VideoModel } from "@/lib/services/types";
import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateRunwareVideo } from "@/lib/services/runware";
import {
  getConfiguredPaidPlanSlugs,
  isPaidUser,
} from "@/lib/services/generation-limits";

const requestSchema = z.object({
  prompt: z.string().min(1, "Prompt is required"),
  model: z.custom<VideoModel>().default("vidu-q3"),
  resolution: z.string().optional(),
  duration: z.number().optional(),
  image_inputs: z
    .array(
      z.object({
        imageId: z.number(),
        purpose: z.enum([
          "first-frame",
          "last-frame",
          "reference-asset",
          "reference-style",
        ] as const),
      })
    )
    .optional(), // Images with assigned purposes
});

/**
 * Synchronous test endpoint for video generation
 * 
 * This endpoint waits for video generation to complete before returning.
 * Useful for testing new models during development.
 * 
 * Note: This bypasses the queue system and will block until generation completes.
 * Production code should use /api/generate-video instead.
 */
export async function POST(request: NextRequest) {
  try {
    // Check authentication
    const { userId, has } = await auth();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // This endpoint generates synchronously and bills the provider without
    // recording a video_tasks row, so free users must not reach it: otherwise
    // it is a way around the free generation allowance.
    if (!isPaidUser(has, getConfiguredPaidPlanSlugs())) {
      return NextResponse.json(
        {
          success: false,
          error: "This test endpoint requires a paid plan.",
        },
        { status: 403 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const {
      prompt,
      model,
      resolution,
      duration,
      image_inputs,
    } = requestSchema.parse(body);

    console.log(
      `[TEST] Synchronous video generation with ${model} model. Prompt:`,
      prompt
    );

    // Access Cloudflare bindings
    let env;
    try {
      env = getCloudflareContext().env;
    } catch (error) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Cloudflare bindings not available. Please use 'npm run preview' instead of 'npm run dev' for testing this endpoint.",
        },
        { status: 500 }
      );
    }

    const db = env?.DB;
    const r2Bucket = env?.R2_BUCKET;

    if (!db) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Database not configured. Please use 'npm run preview' to test this endpoint (it requires Cloudflare D1 bindings).",
        },
        { status: 500 }
      );
    }

    if (!r2Bucket) {
      return NextResponse.json(
        {
          success: false,
          error:
            "R2 bucket not configured. Please use 'npm run preview' to test this endpoint (it requires Cloudflare R2 bindings).",
        },
        { status: 500 }
      );
    }

    // Get API key from environment
    const runwareApiKey = env?.RUNWARE_API_KEY || process.env.RUNWARE_API_KEY;
    if (!runwareApiKey) {
      return NextResponse.json(
        {
          success: false,
          error:
            "RUNWARE_API_KEY not configured. Please set it as an environment variable or Cloudflare secret.",
        },
        { status: 500 }
      );
    }

    // Fetch R2 keys for selected images with purposes (if any)
    let imageInputsWithR2Keys: Array<{ r2Key: string; purpose: ImagePurpose }> =
      [];
    if (image_inputs && image_inputs.length > 0) {
      const imageIds = image_inputs.map((img) => img.imageId);
      const placeholders = imageIds.map(() => "?").join(",");
      const imagesResult = await db
        .prepare(
          `SELECT id, r2_key FROM workspace_images WHERE id IN (${placeholders})`
        )
        .bind(...imageIds)
        .all();

      if (imagesResult.results) {
        // Map R2 keys to purposes
        const idToR2Key = new Map(
          imagesResult.results.map((row) => [
            row.id as number,
            row.r2_key as string,
          ])
        );

        imageInputsWithR2Keys = image_inputs
          .map((img) => {
            const r2Key = idToR2Key.get(img.imageId);
            if (!r2Key) return null;
            return { r2Key, purpose: img.purpose };
          })
          .filter((img) => img !== null) as Array<{
          r2Key: string;
          purpose: ImagePurpose;
        }>;

        console.log(
          `[TEST] Selected ${imageInputsWithR2Keys.length} image(s) for video generation with purposes`
        );
      }
    }

    // Get base URL from request for constructing absolute image URLs
    const baseUrl = new URL(request.url).origin;
    console.log(`[TEST] Base URL for image access: ${baseUrl}`);

    // Generate video synchronously (this will block until complete)
    console.log(`[TEST] Starting synchronous video generation...`);
    const startTime = Date.now();

    const result = await generateRunwareVideo({
      prompt,
      model,
      resolution: resolution || "1080p",
      duration: duration || 5,
      imageInputs:
        imageInputsWithR2Keys.length > 0 ? imageInputsWithR2Keys : undefined,
      r2Bucket,
      apiKey: runwareApiKey,
      baseUrl,
    });

    const elapsedTime = Date.now() - startTime;
    const elapsedSeconds = (elapsedTime / 1000).toFixed(1);

    console.log(
      `[TEST] ✅ Video generation completed in ${elapsedSeconds}s`
    );

    // Return result immediately
    return NextResponse.json({
      success: true,
      videoUrl: result.videoUrl,
      r2Key: result.r2Key,
      model: result.model,
      elapsedTime: elapsedSeconds,
      message: `Video generated successfully in ${elapsedSeconds}s`,
    });
  } catch (error) {
    console.error("[TEST] Error in synchronous video generation:", error);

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
          error instanceof Error
            ? error.message
            : "Failed to generate video",
      },
      { status: 500 }
    );
  }
}

