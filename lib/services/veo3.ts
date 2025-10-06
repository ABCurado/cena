/**
 * Veo3 API Service
 * Handles video generation using Google's Veo 3 via @google/genai SDK
 */

import { GoogleGenAI } from "@google/genai";
import { uploadVideoToR2 } from "./r2";

// Type for Cloudflare R2 Bucket
type R2Bucket = any;

export interface Veo3GenerateOptions {
  prompt: string;
  duration?: number;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  r2Bucket?: R2Bucket;
}

export interface Veo3VideoResult {
  videoUrl: string;
  r2Key?: string;
}

/**
 * Generate a video using Veo 3 and upload to R2
 */
export async function generateVideo(
  options: Veo3GenerateOptions
): Promise<Veo3VideoResult> {
  const { prompt, r2Bucket } = options;

  const apiKey = process.env.VEO3_API_KEY;
  if (!apiKey) {
    throw new Error("VEO3_API_KEY environment variable is not set");
  }

  try {
    // Initialize the Google GenAI client
    const ai = new GoogleGenAI({
      apiKey: apiKey,
    });

    console.log("Starting video generation with Veo 3...");

    // Generate video using Veo 3 model
    let operation = await ai.models.generateVideos({
      model: "veo-3.0-fast-generate-001",
      prompt: prompt,
    });

    console.log("Video generation started, polling for completion...");

    // Poll the operation status until the video is ready
    let attempts = 0;
    const maxAttempts = 60; // 10 minutes maximum (60 * 10 seconds)

    while (!operation.done && attempts < maxAttempts) {
      console.log(`Polling attempt ${attempts + 1}/${maxAttempts}...`);
      await new Promise((resolve) => setTimeout(resolve, 10000)); // Wait 10 seconds

      operation = await ai.operations.getVideosOperation({
        operation: operation,
      });

      attempts++;
    }

    if (!operation.done) {
      throw new Error(
        "Video generation timeout - operation did not complete within 10 minutes"
      );
    }

    console.log("Video generation complete!");

    // Get the generated video
    if (operation.response?.generatedVideos?.[0]?.video) {
      const videoFile = operation.response.generatedVideos[0].video;

      // Get the video URI
      const videoUri = videoFile.uri;

      if (!videoUri) {
        throw new Error("Could not extract video URL from response");
      }

      // If R2 bucket is provided, download the video and upload to R2
      if (r2Bucket) {
        console.log("Downloading video from Google...");

        // Download the video with API key for authentication
        const authenticatedUrl = videoUri.includes("?")
          ? `${videoUri}&key=${apiKey}`
          : `${videoUri}?key=${apiKey}`;

        const videoResponse = await fetch(authenticatedUrl);
        if (!videoResponse.ok) {
          throw new Error(
            `Failed to download video: ${videoResponse.status} ${videoResponse.statusText}`
          );
        }

        const videoBuffer = await videoResponse.arrayBuffer();
        console.log(
          `Downloaded video: ${(videoBuffer.byteLength / 1024 / 1024).toFixed(
            2
          )} MB`
        );

        // Upload to R2
        const r2Result = await uploadVideoToR2(r2Bucket, {
          videoBuffer,
          fileName: `veo3-${Date.now()}`,
        });

        console.log(`Video uploaded to R2: ${r2Result.publicUrl}`);

        return {
          videoUrl: r2Result.publicUrl,
          r2Key: r2Result.key,
        };
      }

      // If no R2 bucket, return the authenticated Google URL
      const authenticatedUrl = videoUri.includes("?")
        ? `${videoUri}&key=${apiKey}`
        : `${videoUri}?key=${apiKey}`;

      return { videoUrl: authenticatedUrl };
    }

    throw new Error("No video generated in response");
  } catch (error) {
    console.error("Veo3 API error:", error);
    throw error;
  }
}
