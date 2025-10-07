/**
 * RunwayML API Service
 * Handles video generation using RunwayML's Gen-4 Turbo model via official SDK
 */

import RunwayML, { TaskFailedError } from "@runwayml/sdk";
import { uploadVideoToR2 } from "./r2";
import { VideoGenerateOptions, VideoGenerationResult } from "./types";

/**
 * Generate a video using RunwayML Gen-4 and upload to R2
 */
export async function generateRunwayMLVideo(
  options: VideoGenerateOptions
): Promise<VideoGenerationResult> {
  const { prompt, r2Bucket } = options;

  const apiKey = process.env.RUNWAYML_API_KEY;
  if (!apiKey) {
    throw new Error("RUNWAYML_API_KEY environment variable is not set");
  }

  try {
    console.log("Starting video generation with RunwayML Gen-4...");

    // Initialize RunwayML SDK
    const client = new RunwayML({ apiKey });

    // Use a neutral placeholder image for image-to-video
    // In a production app, you might want to:
    // 1. Generate an image from the text prompt first
    // 2. Allow users to upload their own image
    // 3. Use a library of starter images
    const defaultImage =
      "https://upload.wikimedia.org/wikipedia/commons/e/e0/Moritz_Rugendas.jpg";

    // Create image-to-video task with polling built-in
    console.log("Creating image-to-video task...");
    const task = await client.imageToVideo
      .create({
        model: "gen4_turbo",
        promptImage: defaultImage,
        promptText: prompt,
        ratio: "1280:720",
        duration: 8,
      })
      .waitForTaskOutput();

    console.log("✅ Video generation complete!");
    console.log("Task details:", task.id);

    // Download the generated video
    if (!task.output || task.output.length === 0) {
      throw new Error("No video output in RunwayML response");
    }

    const videoUrl = task.output[0];
    console.log("📥 Downloading video from RunwayML...");

    const videoResponse = await fetch(videoUrl);
    if (!videoResponse.ok) {
      throw new Error(
        `Failed to download video: ${videoResponse.status} ${videoResponse.statusText}`
      );
    }

    const videoBuffer = await videoResponse.arrayBuffer();
    const sizeMB = (videoBuffer.byteLength / 1024 / 1024).toFixed(2);
    console.log(`✅ Downloaded video: ${sizeMB} MB`);

    // Upload to R2 for permanent storage
    if (r2Bucket) {
      console.log("☁️ Uploading to Cloudflare R2 for permanent storage...");

      const r2Result = await uploadVideoToR2(r2Bucket, {
        videoBuffer,
        fileName: `runwayml-${Date.now()}`,
      });

      console.log(`✅ Video uploaded to R2: ${r2Result.publicUrl}`);

      return {
        videoUrl: r2Result.publicUrl,
        r2Key: r2Result.key,
        model: "runwayml",
      };
    }

    // RunwayML requires R2 storage
    throw new Error(
      "R2 storage is required for RunwayML videos. Video content must be stored."
    );
  } catch (error) {
    if (error instanceof TaskFailedError) {
      console.error("RunwayML task failed:", error.taskDetails);
      throw new Error(
        `RunwayML video generation failed: ${JSON.stringify(error.taskDetails)}`
      );
    }
    console.error("RunwayML API error:", error);
    throw error;
  }
}
