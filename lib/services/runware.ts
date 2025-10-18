/**
 * Runware API Service
 * Unified API for multiple video generation models
 */

import { randomUUID } from "crypto";
import { uploadVideoToR2 } from "./r2";
import {
  VideoGenerateOptions,
  VideoGenerationResult,
  getModelConfig,
} from "./types";

interface RunwareVideoRequest {
  taskType: "videoInference";
  taskUUID: string;
  model?: string;
  positivePrompt: string;
  width: number;
  height: number;
  duration?: number;
  seed?: number;
  numberResults?: number;
  outputQuality?: number;
  frameImages?: Array<{
    inputImage: string; // Runware image UUID
    frame: "first" | "last";
  }>;
}

interface RunwareImageUploadRequest {
  taskType: "imageUpload";
  taskUUID: string;
  uploadMethod?: "base64" | "URL";
  image?: string; // Image data (data URI or base64)
  inputImage?: string; // Alternative parameter name
  uploadURL?: string; // URL for URL upload method
}

interface RunwareApiResponse {
  data: RunwareTaskResponse[];
  errors?: Array<{
    code: string;
    message: string;
    [key: string]: any;
  }>;
}

/**
 * Determines if an error from Runware API is permanent and should not be retried
 */
function isPermanentError(error: {
  code: string;
  message: string;
  [key: string]: any;
}): boolean {
  const { code, message } = error;
  const messageLower = message.toLowerCase();

  // Content moderation errors - permanent
  if (
    messageLower.includes("content") ||
    messageLower.includes("moderation") ||
    messageLower.includes("flagged") ||
    messageLower.includes("rejected") ||
    messageLower.includes("inappropriate") ||
    messageLower.includes("violation")
  ) {
    return true;
  }

  // Invalid parameter errors - permanent
  const permanentCodes = [
    "unsupportedDuration",
    "invalidParameter",
    "unsupportedResolution",
    "unsupportedModel",
    "invalidInput",
    "providerError",
    "timeoutProvider",
  ];

  if (permanentCodes.includes(code)) {
    return true;
  }

  // Generic provider errors - permanent
  if (
    code.toLowerCase().includes("error") &&
    !code.toLowerCase().includes("timeout")
  ) {
    return true;
  }

  return false;
}

interface RunwareTaskResponse {
  taskUUID: string;
  taskType: string;
  status?: "queued" | "processing" | "success" | "failed";
  videoURL?: string;
  imageUUID?: string; // For image upload responses
  cost?: number;
  error?: string;
}

/**
 * Convert R2 image to a format that Runware can use in frameImages
 * Returns a data URI that can be used directly in the inputImage parameter
 */
async function prepareImageForRunware(r2Object: R2ObjectBody): Promise<string> {
  console.log(`Preparing image for Runware (size: ${r2Object.size} bytes)`);

  // Read image data from R2
  const imageArrayBuffer = await r2Object.arrayBuffer();
  const imageBuffer = Buffer.from(imageArrayBuffer);

  // Convert to base64
  const base64Image = imageBuffer.toString("base64");

  // Get content type from R2 metadata
  const contentType = r2Object.httpMetadata?.contentType || "image/jpeg";

  // Create data URI format according to Runware docs
  const dataUri = `data:${contentType};base64,${base64Image}`;

  console.log(
    `✅ Prepared image as data URI (${dataUri.length} chars, type: ${contentType})`
  );

  return dataUri;
}

/**
 * Generate a video using Runware's unified API and upload to R2
 */
export async function generateRunwareVideo(
  options: VideoGenerateOptions
): Promise<VideoGenerationResult> {
  const {
    prompt,
    model,
    resolution,
    duration,
    frameImageR2Keys,
    r2Bucket,
    apiKey,
    baseUrl,
  } = options;

  // Support both passed apiKey and process.env for backwards compatibility
  const runwareApiKey = apiKey || process.env.RUNWARE_API_KEY;
  if (!runwareApiKey) {
    throw new Error(
      "RUNWARE_API_KEY is required (pass as option or set in environment)"
    );
  }

  try {
    console.log(
      `Starting video generation with Runware (${model}, ${resolution}, ${duration}s)...`
    );

    // Prepare images for frameImages parameter if provided
    let frameImages:
      | Array<{ inputImage: string; frame: "first" | "last" }>
      | undefined;
    if (frameImageR2Keys && frameImageR2Keys.length > 0 && r2Bucket) {
      console.log(
        `Preparing ${frameImageR2Keys.length} reference image(s) for frameImages...`
      );
      frameImages = [];

      for (const r2Key of frameImageR2Keys) {
        // Get R2 object
        const r2Object = await r2Bucket.get(r2Key);
        if (!r2Object) {
          console.warn(`Image not found in R2: ${r2Key}`);
          continue;
        }

        console.log(`Processing image from R2: ${r2Key}`);

        // Convert to data URI for direct use in frameImages parameter
        // According to Runware docs, inputImage can be a URL or data URI
        const imageDataUri = await prepareImageForRunware(r2Object);

        // Use as first frame (supporting only first frame for now)
        frameImages.push({
          inputImage: imageDataUri,
          frame: "first",
        });
      }

      if (frameImages.length > 0) {
        console.log(
          `✅ Prepared ${frameImages.length} image(s) as data URIs for frameImages parameter`
        );
      }
    }

    // Generate a valid UUIDv4
    const taskUUID = randomUUID();

    // Get the API model identifier from config
    const modelConfig = getModelConfig(model);
    const apiModel = modelConfig?.apiModel;

    // Convert resolution to width/height based on model requirements
    let width = 1280;
    let height = 720;

    // ByteDance models (Seedance, OmniHuman) use specific resolutions
    if (apiModel?.startsWith("bytedance:")) {
      if (resolution === "1080p") {
        width = 1920;
        height = 1088;
      } else if (resolution === "720p") {
        width = 1280;
        height = 720;
      }
    }
    // Standard resolution mapping for other models
    else {
      if (resolution === "1080p") {
        width = 1920;
        height = 1080;
      } else if (resolution === "768p") {
        width = 1366;
        height = 768;
      } else if (resolution === "720p") {
        width = 1280;
        height = 720;
      } else if (resolution === "480p") {
        width = 854;
        height = 480;
      }
    }

    // Create video generation task
    const requestBody: RunwareVideoRequest = {
      taskType: "videoInference",
      taskUUID: taskUUID,
      model: apiModel,
      positivePrompt: prompt,
      width: width,
      height: height,
      duration: duration,
      numberResults: 1,
      outputQuality: 99,
      ...(frameImages && frameImages.length > 0 && { frameImages }),
    };

    console.log("Creating video inference task...");
    console.log("Request payload:", JSON.stringify([requestBody], null, 2));

    const createResponse = await fetch("https://api.runware.ai/v1", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${runwareApiKey}`,
      },
      body: JSON.stringify([requestBody]), // Runware API expects an array
    });

    const responseData = (await createResponse.json()) as RunwareApiResponse;

    if (!createResponse.ok || responseData.errors?.length) {
      const errorMessage = responseData.errors?.[0]?.message || "Unknown error";
      throw new Error(
        `Runware API error (${createResponse.status}): ${errorMessage}`
      );
    }

    if (!responseData.data || responseData.data.length === 0) {
      throw new Error("No data received from Runware API");
    }

    const createData = responseData.data[0];

    // Verify the response contains our task UUID
    if (createData.taskUUID !== taskUUID) {
      console.warn(
        `Response taskUUID (${createData.taskUUID}) differs from request (${taskUUID})`
      );
    }

    console.log(`Task created with UUID: ${taskUUID}`);

    // Poll for completion
    let attempts = 0;
    const maxAttempts = 120; // 10 minutes max (5 second intervals)
    let taskStatus: RunwareTaskResponse | null = null;

    while (attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 5000)); // Wait 5 seconds

      console.log(
        `Polling task status (attempt ${attempts + 1}/${maxAttempts})...`
      );

      // Use getResponse task to poll for status
      const getResponseRequest = {
        taskType: "getResponse",
        taskUUID: taskUUID,
      };

      const statusResponse = await fetch("https://api.runware.ai/v1", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${runwareApiKey}`,
        },
        body: JSON.stringify([getResponseRequest]),
      });

      const statusResponseData =
        (await statusResponse.json()) as RunwareApiResponse;

      // Check for errors in the response
      if (statusResponseData.errors?.length) {
        const error = statusResponseData.errors[0];

        // Check if this is a permanent error that should not be retried
        if (isPermanentError(error)) {
          console.error(
            `Permanent error detected (${error.code}): ${error.message}`
          );
          throw new Error(error.message);
        }

        // For transient errors, log and continue polling
        console.warn(
          `Transient error (${error.code}): ${error.message} - will retry`
        );
        attempts++;
        continue;
      }

      // Handle HTTP errors without detailed error response
      if (!statusResponse.ok) {
        console.warn(
          `Failed to check status: ${statusResponse.statusText} - will retry`
        );
        attempts++;
        continue;
      }

      if (!statusResponseData.data || statusResponseData.data.length === 0) {
        console.warn("No status data received, task may still be queued");
        attempts++;
        continue;
      }

      taskStatus = statusResponseData.data[0];

      if (!taskStatus) {
        console.warn("No task status data received");
        attempts++;
        continue;
      }

      if (taskStatus.status === "success" && taskStatus.videoURL) {
        console.log("✅ Video generation complete!");
        console.log(`Cost: $${taskStatus.cost || "unknown"}`);
        break;
      } else if (taskStatus.status === "failed") {
        throw new Error(
          `Video generation failed: ${taskStatus.error || "Unknown error"}`
        );
      } else {
        console.log(`Current status: ${taskStatus.status || "unknown"}`);
      }

      attempts++;
    }

    if (
      !taskStatus ||
      taskStatus.status !== "success" ||
      !taskStatus.videoURL
    ) {
      throw new Error("Video generation timed out or failed");
    }

    const videoUrl = taskStatus.videoURL;

    // Download the generated video
    console.log("📥 Downloading video from Runware...");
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
    if (!r2Bucket) {
      throw new Error("R2 storage is required for Runware videos");
    }

    console.log("☁️ Uploading to Cloudflare R2 for permanent storage...");

    const r2Result = await uploadVideoToR2(r2Bucket, {
      videoBuffer,
      fileName: `runware-${model}-${Date.now()}`,
    });

    console.log(`✅ Video uploaded to R2: ${r2Result.publicUrl}`);

    return {
      videoUrl: r2Result.publicUrl,
      r2Key: r2Result.key,
      model: model,
    };
  } catch (error) {
    console.error("Runware API error:", error);
    throw error;
  }
}
