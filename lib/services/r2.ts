/**
 * Cloudflare R2 Service
 * Handles video uploads to R2 storage
 */

// Type for Cloudflare R2 Bucket
type R2Bucket = any;

export interface UploadToR2Options {
  videoBuffer: ArrayBuffer;
  fileName: string;
}

export interface R2UploadResult {
  key: string;
  publicUrl: string;
}

/**
 * Upload a video to Cloudflare R2
 * This uses the R2 bucket binding available in the Cloudflare Worker runtime
 */
export async function uploadVideoToR2(
  r2Bucket: R2Bucket,
  options: UploadToR2Options
): Promise<R2UploadResult> {
  const { videoBuffer, fileName } = options;

  // Create a unique key for the video
  const timestamp = Date.now();
  const key = `videos/${timestamp}-${fileName}.mp4`;

  try {
    console.log(`Uploading video to R2: ${key}`);

    // Upload to R2
    await r2Bucket.put(key, videoBuffer, {
      httpMetadata: {
        contentType: "video/mp4",
      },
    });

    console.log(`Successfully uploaded video: ${key}`);

    // Return the key - the public URL will be served through our API
    const publicUrl = `/api/video/${encodeURIComponent(key)}`;

    return {
      key,
      publicUrl,
    };
  } catch (error) {
    console.error("Error uploading to R2:", error);
    throw new Error(
      `Failed to upload video to R2: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}
