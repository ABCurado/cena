/**
 * OpenAI Video API Service
 * Handles video generation using OpenAI's Sora model via official SDK
 */

import OpenAI from "openai";
import { uploadVideoToR2 } from "./r2";
import { VideoGenerateOptions, VideoGenerationResult } from "./types";

/**
 * Generate a video using OpenAI Sora and upload to R2
 */
export async function generateOpenAIVideo(
  options: VideoGenerateOptions
): Promise<VideoGenerationResult> {
  const { prompt, r2Bucket } = options;

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY environment variable is not set");
  }

  try {
    console.log("Starting video generation with OpenAI Sora...");

    // Initialize OpenAI SDK
    const openai = new OpenAI({
      apiKey: apiKey,
    });

    // Create video generation request
    let video = await openai.videos.create({
      model: "sora-2",
      prompt: prompt,
      seconds: "8", // 8 seconds
      size: "1280x720",
    });

    console.log("Video generation initiated:", video.id);
    const videoId = video.id;

    // Poll for video completion with exponential backoff (10-20 seconds recommended)
    console.log("Polling for video completion...");
    let attempts = 0;
    const maxAttempts = 60; // Maximum polling attempts
    let pollInterval = 10000; // Start with 10 seconds
    const maxPollInterval = 20000; // Max 20 seconds between polls

    while (
      video.status !== "completed" &&
      video.status !== "failed" &&
      attempts < maxAttempts
    ) {
      const progress = video.progress || 0;
      console.log(
        `Polling attempt ${attempts + 1}/${maxAttempts} - Status: ${
          video.status
        }, Progress: ${progress}%`
      );

      // Wait before next poll
      await new Promise((resolve) => setTimeout(resolve, pollInterval));

      // Retrieve updated video status using SDK
      video = await openai.videos.retrieve(videoId);

      attempts++;

      // Exponential backoff: gradually increase polling interval
      if (video.status !== "completed" && video.status !== "failed") {
        pollInterval = Math.min(pollInterval * 1.2, maxPollInterval);
      }
    }

    // Check final status
    if (video.status === "failed") {
      throw new Error(
        `Video generation failed. ${
          (video as any).error || "No error details provided"
        }`
      );
    }

    if (attempts >= maxAttempts) {
      throw new Error(
        "Video generation timeout - exceeded maximum polling attempts"
      );
    }

    console.log("✅ Video generation complete!");
    console.log(
      `Video details: ${(video as any).seconds}s, ${
        (video as any).size
      }, Model: ${video.model}`
    );

    // Download video content using SDK
    // Note: Download URLs are valid for max 24 hours, so we store in R2 immediately
    console.log("📥 Downloading video content from OpenAI...");

    const content = await openai.videos.downloadContent(videoId);
    const videoBuffer = await content.arrayBuffer();

    // If R2 bucket is provided, upload the video to R2
    if (r2Bucket) {
      const sizeMB = (videoBuffer.byteLength / 1024 / 1024).toFixed(2);
      console.log(`✅ Downloaded video: ${sizeMB} MB`);

      console.log("☁️ Uploading to Cloudflare R2 for permanent storage...");

      // Upload to R2
      const r2Result = await uploadVideoToR2(r2Bucket, {
        videoBuffer,
        fileName: `openai-sora-${Date.now()}`,
      });

      console.log(`✅ Video uploaded to R2: ${r2Result.publicUrl}`);

      return {
        videoUrl: r2Result.publicUrl,
        r2Key: r2Result.key,
        model: "openai",
      };
    }

    // OpenAI Sora requires R2 storage since videos don't have persistent URLs
    throw new Error(
      "R2 storage is required for OpenAI Sora videos. Video content must be stored."
    );
  } catch (error) {
    console.error("OpenAI API error:", error);
    throw error;
  }
}
