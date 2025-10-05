/**
 * Veo3 API Service
 * Handles video generation using Google's Veo3 API
 */

export interface Veo3GenerateOptions {
  prompt: string;
  duration?: number;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  quality?: "standard" | "high";
}

export interface Veo3Response {
  videoUrl: string;
  status: "completed" | "processing" | "failed";
  jobId?: string;
}

export interface Veo3VideoResult {
  videoUrl: string;
}

/**
 * Generate a video using the Veo3 API
 * @param options Video generation options
 * @returns Object containing the video URL
 */
export async function generateVideo(
  options: Veo3GenerateOptions
): Promise<Veo3VideoResult> {
  const {
    prompt,
    duration = 5,
    aspectRatio = "16:9",
    quality = "high",
  } = options;

  // Validate environment variables
  const apiKey = process.env.VEO3_API_KEY;
  const apiEndpoint =
    process.env.VEO3_API_ENDPOINT || "https://api.veo3.google.com/v1/generate";

  if (!apiKey) {
    throw new Error("VEO3_API_KEY environment variable is not set");
  }

  try {
    // Call Veo3 API to generate video
    const response = await fetch(apiEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        prompt,
        duration,
        aspect_ratio: aspectRatio,
        quality,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        `Veo3 API error: ${response.status} - ${
          errorData.error || response.statusText
        }`
      );
    }

    const data: Veo3Response = await response.json();

    // If the API returns a URL, return it
    if (data.videoUrl) {
      return { videoUrl: data.videoUrl };
    }

    // If processing is required, poll for completion
    if (data.status === "processing" && data.jobId) {
      return await pollForVideoCompletion(data.jobId, apiKey, apiEndpoint);
    }

    throw new Error("Unexpected response from Veo3 API");
  } catch (error) {
    console.error("Veo3 API error:", error);
    throw error;
  }
}

/**
 * Poll the Veo3 API for video generation completion
 */
async function pollForVideoCompletion(
  jobId: string,
  apiKey: string,
  apiEndpoint: string,
  maxAttempts: number = 30,
  delayMs: number = 2000
): Promise<Veo3VideoResult> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));

    const statusResponse = await fetch(`${apiEndpoint}/${jobId}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (!statusResponse.ok) {
      throw new Error(
        `Failed to check video status: ${statusResponse.statusText}`
      );
    }

    const statusData: Veo3Response = await statusResponse.json();

    if (statusData.status === "completed" && statusData.videoUrl) {
      return { videoUrl: statusData.videoUrl };
    }

    if (statusData.status === "failed") {
      throw new Error("Video generation failed");
    }
  }

  throw new Error("Video generation timeout");
}
