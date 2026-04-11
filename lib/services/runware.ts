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
  isVeo31Model,
} from "./types";

interface RunwareVideoRequest {
  taskType: "videoInference";
  taskUUID: string;
  model?: string;
  positivePrompt: string;
  width: number;
  height: number;
  duration?: number;
  fps?: number;
  seed?: number;
  numberResults?: number;
  outputQuality?: number;
  outputFormat?: string;
  includeCost?: boolean;
  frameImages?: Array<{
    inputImage: string; // Data URI or Runware image UUID
    frame: "first" | "last";
  }>;
  inputs?: {
    references?: Array<{
      image: string; // Runware image UUID
      type: "asset" | "style";
    }>;
  };
  providerSettings?: {
    google?: {
      generateAudio?: boolean;
    };
    lightricks?: {
      generateAudio?: boolean;
    };
    bytedance?: {
      cameraFixed?: boolean;
    };
  };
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
 * Upload an image to Runware and get its UUID (for reference images)
 */
async function uploadImageToRunware(
  r2Object: R2ObjectBody,
  apiKey: string
): Promise<string> {
  console.log(`Uploading image to Runware (size: ${r2Object.size} bytes)`);

  const dataUri = await prepareImageForRunware(r2Object);
  const taskUUID = randomUUID();

  const uploadRequest: RunwareImageUploadRequest = {
    taskType: "imageUpload",
    taskUUID,
    uploadMethod: "base64",
    image: dataUri,
  };

  const response = await fetch("https://api.runware.ai/v1", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify([uploadRequest]),
  });

  const responseData = (await response.json()) as RunwareApiResponse;

  if (!response.ok || responseData.errors?.length) {
    const errorMessage = responseData.errors?.[0]?.message || "Unknown error";
    throw new Error(`Runware image upload error: ${errorMessage}`);
  }

  const imageUUID = responseData.data[0]?.imageUUID;
  if (!imageUUID) {
    throw new Error("No image UUID received from Runware");
  }

  console.log(`✅ Image uploaded to Runware with UUID: ${imageUUID}`);
  return imageUUID;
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
    imageInputs,
    generateAudio = false,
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

    // Separate images by purpose
    let frameImages:
      | Array<{ inputImage: string; frame: "first" | "last" }>
      | undefined;
    let references:
      | Array<{ image: string; type: "asset" | "style" }>
      | undefined;

    if (imageInputs && imageInputs.length > 0 && r2Bucket) {
      console.log(
        `Processing ${imageInputs.length} image input(s) with purposes...`
      );

      const frameInputs = imageInputs.filter(
        (img) => img.purpose === "first-frame" || img.purpose === "last-frame"
      );
      const referenceInputs = imageInputs.filter(
        (img) =>
          img.purpose === "reference-asset" || img.purpose === "reference-style"
      );

      // Process frame images (first/last frame)
      if (frameInputs.length > 0) {
        console.log(`Processing ${frameInputs.length} frame image(s)...`);
        frameImages = [];

        for (const input of frameInputs) {
          const r2Object = await r2Bucket.get(input.r2Key);
          if (!r2Object) {
            console.warn(`Image not found in R2: ${input.r2Key}`);
            continue;
          }

          console.log(
            `Processing frame image (${input.purpose}): ${input.r2Key}`
          );
          const imageDataUri = await prepareImageForRunware(r2Object);

          frameImages.push({
            inputImage: imageDataUri,
            frame: input.purpose === "first-frame" ? "first" : "last",
          });
        }

        console.log(
          `✅ Prepared ${frameImages.length} frame image(s) for frameImages parameter`
        );
      }

      // Process reference images (asset/style)
      if (referenceInputs.length > 0) {
        console.log(
          `Processing ${referenceInputs.length} reference image(s)...`
        );
        references = [];

        for (const input of referenceInputs) {
          const r2Object = await r2Bucket.get(input.r2Key);
          if (!r2Object) {
            console.warn(`Image not found in R2: ${input.r2Key}`);
            continue;
          }

          console.log(
            `Uploading reference image (${input.purpose}): ${input.r2Key}`
          );
          const imageUUID = await uploadImageToRunware(r2Object, runwareApiKey);

          references.push({
            image: imageUUID,
            type: input.purpose === "reference-asset" ? "asset" : "style",
          });
        }

        console.log(
          `✅ Prepared ${references.length} reference image(s) with UUIDs`
        );
      }
    }

    // Generate a valid UUIDv4
    const taskUUID = randomUUID();

    // Get the API model identifier from config
    const modelConfig = getModelConfig(model);
    const apiModel = modelConfig?.apiModel;

    if (!apiModel || typeof apiModel !== "string" || apiModel.trim() === "") {
      throw new Error(
        `Model configuration not found or invalid for: ${model}. Please check AVAILABLE_MODELS in types.ts`
      );
    }

    console.log(
      `Using model AIR identifier: ${apiModel} for internal model ID: ${model}`
    );

    // Convert resolution to width/height based on model requirements
    let width = 1280;
    let height = 720;

    // Handle Sora resolution formats (e.g., "1792x1024 (7:4)", "1280x720 (16:9)")
    if ((model === "sora-2" || model === "sora-2-pro-720p") && resolution) {
      // Parse resolution format like "1792x1024 (7:4)"
      const match = resolution.match(/^(\d+)x(\d+)/);
      if (match) {
        width = parseInt(match[1], 10);
        height = parseInt(match[2], 10);
        console.log(`Parsed Sora resolution: ${width}x${height}`);
      }
    }
    // Handle MiniMax Hailuo resolution formats (e.g., "1920x1080 (16:9 Standard / Landscape)")
    else if (model === "minimax-hailuo-02" && resolution) {
      // Parse resolution format like "1920x1080 (16:9 Standard / Landscape)"
      const match = resolution.match(/^(\d+)x(\d+)/);
      if (match) {
        width = parseInt(match[1], 10);
        height = parseInt(match[2], 10);
        console.log(`Parsed MiniMax resolution: ${width}x${height}`);
      }
    }
    // Handle LTX resolution formats (e.g., "1920x1080 (1080p)", "2560x1440 (1440p)", "3840x2160 (4K)")
    else if ((model === "ltx-2-fast" || model === "ltx-2-pro") && resolution) {
      // Parse resolution format like "1920x1080 (1080p)"
      const match = resolution.match(/^(\d+)x(\d+)/);
      if (match) {
        width = parseInt(match[1], 10);
        height = parseInt(match[2], 10);
        console.log(`Parsed LTX resolution: ${width}x${height}`);
      }
    }
    // Handle Veo 3.1 resolution formats (e.g., "1080p (16:9)")
    else if (isVeo31Model(model) && resolution) {
      if (resolution.includes("1080p")) {
        if (resolution.includes("9:16")) {
          width = 720;
          height = 1280;
        } else {
          // Default to 16:9
          width = 1280;
          height = 720;
        }
      } else if (resolution.includes("720p")) {
        if (resolution.includes("9:16")) {
          width = 720;
          height = 1280;
        } else {
          // Default to 16:9
          width = 1280;
          height = 720;
        }
      }
    }
    // Wan 2.2 A14B model (runware:200@6) requires specific exact dimensions
    else if (apiModel === "runware:200@6") {
      // Wan 2.2 A14B supports specific dimensions as listed in the error message
      if (resolution === "480p") {
        // Use 16:9 landscape format for 480p
        width = 848;
        height = 480;
      } else if (resolution === "720p") {
        // Use 16:9 landscape format for 720p
        width = 1280;
        height = 720;
      } else {
        // Default to 720p if not specified
        width = 1280;
        height = 720;
      }
    }
    // ByteDance models (Seedance) use specific resolutions
    // Support both standard formats (720p, 1080p) and explicit WxH format
    else if (apiModel?.startsWith("bytedance:")) {
      // Try to parse as explicit WxH format first
      const explicitMatch = resolution?.match(/^(\d+)x(\d+)/);
      if (explicitMatch) {
        width = parseInt(explicitMatch[1], 10);
        height = parseInt(explicitMatch[2], 10);
        console.log(`Parsed ByteDance explicit resolution: ${width}x${height}`);
      } else if (resolution === "1080p") {
        width = 1920;
        height = 1088;
      } else if (resolution === "720p") {
        width = 1280;
        height = 720;
      }
    }
    // Standard resolution mapping for other models
    else {
      // Try to parse as explicit WxH format first (handles any "WxH (description)" format)
      const explicitMatch = resolution?.match(/^(\d+)x(\d+)/);
      if (explicitMatch) {
        width = parseInt(explicitMatch[1], 10);
        height = parseInt(explicitMatch[2], 10);
        console.log(`Parsed explicit resolution: ${width}x${height}`);
      } else if (resolution === "1080p") {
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

    // Determine FPS based on model requirements
    // Some models (Vidu, PixVerse) don't support FPS parameter at all
    // ByteDance (Seedance) models require FPS 24
    // Lightricks (LTX) models require FPS 25
    // Other models that support FPS typically use 24
    const supportsFps =
      !apiModel.startsWith("vidu:") && !apiModel.startsWith("pixverse:");
    let fps: number | undefined;

    if (supportsFps) {
      // Use FPS from model config if specified, otherwise use provider defaults
      if (modelConfig.fps !== undefined) {
        fps = modelConfig.fps;
      } else if (apiModel.startsWith("bytedance:")) {
        // Seedance models require FPS 24
        fps = 24;
      } else if (apiModel.startsWith("lightricks:")) {
        // LTX models require FPS 25
        fps = 25;
      } else {
        // Default to 24 for other models that support FPS
        fps = 24;
      }
    }

    // Build request body with optional parameters
    const requestBody: RunwareVideoRequest = {
      taskType: "videoInference",
      taskUUID: taskUUID,
      model: apiModel,
      positivePrompt: prompt,
      width: width,
      height: height,
      duration: duration,
      numberResults: 1,
      outputQuality: 85, // Balanced quality output (matches Runware recommendations)
      outputFormat: "mp4", // Explicit output format
      includeCost: true, // Include cost information in response
    };

    // Only include FPS if the model supports it
    if (fps !== undefined) {
      requestBody.fps = fps;
    }

    // Add frameImages if present
    if (frameImages && frameImages.length > 0) {
      requestBody.frameImages = frameImages;
    }

    // Add reference images if present
    if (references && references.length > 0) {
      requestBody.inputs = {
        references,
      };
    }

    // Add provider settings for audio generation
    // Explicitly set generateAudio for models that support it to ensure consistent behavior
    if (isVeo31Model(model)) {
      requestBody.providerSettings = {
        ...requestBody.providerSettings,
        google: {
          generateAudio: generateAudio,
        },
      };
    }

    // Add provider settings for LTX models
    if (model === "ltx-2-fast" || model === "ltx-2-pro") {
      requestBody.providerSettings = {
        ...requestBody.providerSettings,
        lightricks: {
          generateAudio: generateAudio,
        },
      };
    }

    // Add provider settings for ByteDance (Seedance) models
    if (apiModel.startsWith("bytedance:")) {
      // Initialize providerSettings if not already set
      if (!requestBody.providerSettings) {
        requestBody.providerSettings = {};
      }
      // Merge ByteDance settings without overwriting existing provider settings
      requestBody.providerSettings.bytedance = {
        cameraFixed: false, // Default setting for ByteDance models
      };
    }

    console.log("Creating video inference task...");
    console.log("Model details:", {
      internalModelId: model,
      airIdentifier: apiModel,
      resolution: `${width}x${height}`,
      duration: duration,
      fps: fps,
    });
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
    let consecutiveErrors = 0;
    const maxConsecutiveErrors = 3; // Fail fast after 3 consecutive poll errors
    let lastPollError: string | null = null;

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

        // Track consecutive errors - fail fast if provider is consistently failing
        consecutiveErrors++;
        lastPollError = `${error.code}: ${error.message}`;

        if (consecutiveErrors >= maxConsecutiveErrors) {
          console.error(
            `Provider failing consistently (${consecutiveErrors} consecutive errors). Last error: ${lastPollError}`
          );
          throw new Error(error.message);
        }

        // For transient errors, log and continue polling
        console.warn(
          `Transient error (${error.code}): ${error.message} - will retry (${consecutiveErrors}/${maxConsecutiveErrors} consecutive)`
        );
        attempts++;
        continue;
      }

      // Handle HTTP errors without detailed error response
      if (!statusResponse.ok) {
        consecutiveErrors++;
        lastPollError = `HTTP ${statusResponse.status}: ${statusResponse.statusText}`;

        if (consecutiveErrors >= maxConsecutiveErrors) {
          console.error(
            `Provider failing consistently (${consecutiveErrors} consecutive HTTP errors). Last: ${lastPollError}`
          );
          throw new Error(
            `Video generation failed: provider returned ${consecutiveErrors} consecutive errors. Last: ${lastPollError}`
          );
        }

        console.warn(
          `Failed to check status: ${statusResponse.statusText} - will retry (${consecutiveErrors}/${maxConsecutiveErrors} consecutive)`
        );
        attempts++;
        continue;
      }

      // Successful response - reset consecutive error counter
      consecutiveErrors = 0;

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
