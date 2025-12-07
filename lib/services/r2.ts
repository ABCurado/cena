/**
 * Cloudflare R2 Service
 * Handles video and image uploads to R2 storage
 */

// Type for Cloudflare R2 Bucket
type R2Bucket = any;

export interface UploadToR2Options {
  videoBuffer: ArrayBuffer;
  fileName: string;
}

export interface UploadImageToR2Options {
  imageBuffer: ArrayBuffer;
  fileName: string;
  workspaceId: number;
}

export interface R2UploadResult {
  key: string;
  publicUrl: string;
}

/**
 * Get public URL for an R2 object
 * For now, returns the API proxy URL. In production, you should:
 * 1. Enable R2 public bucket (r2.dev domain) for development
 * 2. Configure custom domain for production
 * 3. Use S3-compatible presigned URLs for secure access
 */
export function getPublicUrl(key: string): string {
  // For development, you can enable the r2.dev subdomain in R2 settings
  // (Cloudflare Dashboard > R2 > cena-videos > Settings > Public Access)
  // Then return: `https://pub-{YOUR_BUCKET_ID}.r2.dev/${key}`
  // Note: The bucket ID can be found in your R2 bucket URL

  // For now, use the API proxy
  return `/api/video/${encodeURIComponent(key)}`;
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

/**
 * Upload a workspace image to Cloudflare R2
 */
export async function uploadImageToR2(
  r2Bucket: R2Bucket,
  options: UploadImageToR2Options
): Promise<R2UploadResult> {
  const { imageBuffer, fileName, workspaceId } = options;

  // Create a unique key for the image in workspace folder
  const timestamp = Date.now();
  const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
  const key = `workspace-images/${workspaceId}/${timestamp}-${sanitizedFileName}`;

  try {
    console.log(`Uploading workspace image to R2: ${key}`);

    // Determine content type based on file extension
    const ext = fileName.split(".").pop()?.toLowerCase();
    const contentTypeMap: Record<string, string> = {
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      gif: "image/gif",
      webp: "image/webp",
    };
    const contentType = contentTypeMap[ext || ""] || "image/jpeg";

    // Upload to R2
    await r2Bucket.put(key, imageBuffer, {
      httpMetadata: {
        contentType,
      },
    });

    console.log(`Successfully uploaded workspace image: ${key}`);

    // Return the key - the public URL will be served through our API
    const publicUrl = `/api/video/${encodeURIComponent(key)}`;

    return {
      key,
      publicUrl,
    };
  } catch (error) {
    console.error("Error uploading image to R2:", error);
    throw new Error(
      `Failed to upload image to R2: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

/**
 * Delete an object from R2
 */
export async function deleteFromR2(
  r2Bucket: R2Bucket,
  key: string
): Promise<void> {
  try {
    console.log(`Deleting from R2: ${key}`);
    await r2Bucket.delete(key);
    console.log(`Successfully deleted: ${key}`);
  } catch (error) {
    console.error("Error deleting from R2:", error);
    throw new Error(
      `Failed to delete from R2: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

/**
 * Generate unique R2 key for user-uploaded videos
 */
export function generateUploadedVideoR2Key(
  workspaceId: number,
  sceneId: number,
  fileName: string
): string {
  const timestamp = Date.now();
  const uuid = crypto.randomUUID();
  const ext = fileName.split(".").pop()?.toLowerCase() || "mp4";
  const sanitizedExt = ext.replace(/[^a-z0-9]/g, "");
  return `uploaded-videos/${workspaceId}/${sceneId}/${timestamp}-${uuid}.${sanitizedExt}`;
}

/**
 * Upload a user-uploaded video to Cloudflare R2
 */
export async function uploadUserVideoToR2(
  r2Bucket: R2Bucket,
  videoBuffer: ArrayBuffer,
  key: string,
  contentType: string
): Promise<R2UploadResult> {
  try {
    console.log(`Uploading user video to R2: ${key}`);

    // Upload to R2
    await r2Bucket.put(key, videoBuffer, {
      httpMetadata: {
        contentType,
      },
    });

    console.log(`Successfully uploaded user video: ${key}`);

    // Return the key - the public URL will be served through our API
    const publicUrl = `/api/video/${encodeURIComponent(key)}`;

    return {
      key,
      publicUrl,
    };
  } catch (error) {
    console.error("Error uploading user video to R2:", error);
    throw new Error(
      `Failed to upload video to R2: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

/**
 * Scene asset helpers
 */
export function generateSceneAssetR2Key(
  workspaceId: number,
  sceneId: number,
  fileName: string,
  type: "video" | "image" | "audio"
): string {
  const timestamp = Date.now();
  const uuid = crypto.randomUUID();
  const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
  const base = type === "image" ? "scene-images" : type === "audio" ? "scene-audio" : "scene-videos";
  return `${base}/${workspaceId}/${sceneId}/${timestamp}-${uuid}-${sanitizedFileName}`;
}

export async function uploadSceneAssetToR2(
  r2Bucket: R2Bucket,
  key: string,
  buffer: ArrayBuffer,
  contentType: string
): Promise<R2UploadResult> {
  await r2Bucket.put(key, buffer, {
    httpMetadata: { contentType },
  });
  const publicUrl = `/api/video/${encodeURIComponent(key)}`;
  return { key, publicUrl };
}

/**
 * R2 Multipart Upload interfaces and functions
 * Used for large file uploads (>50MB) to avoid Cloudflare Workers 100MB request limit
 */
export interface R2MultipartUploadInit {
  uploadId: string;
  key: string;
}

export interface R2MultipartUploadPart {
  partNumber: number;
  etag: string;
}

/**
 * Initiate a multipart upload to R2
 */
export async function createMultipartUpload(
  r2Bucket: R2Bucket,
  key: string,
  contentType: string
): Promise<R2MultipartUploadInit> {
  try {
    const upload = await r2Bucket.createMultipartUpload(key, {
      httpMetadata: {
        contentType,
      },
    });

    return {
      uploadId: upload.uploadId,
      key: upload.key,
    };
  } catch (error) {
    console.error("Error creating multipart upload:", error);
    throw new Error(
      `Failed to create multipart upload: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

/**
 * Upload a single part of a multipart upload
 */
export async function uploadPart(
  r2Bucket: R2Bucket,
  key: string,
  uploadId: string,
  partNumber: number,
  chunk: ArrayBuffer | Blob
): Promise<R2MultipartUploadPart> {
  try {
    const upload = r2Bucket.resumeMultipartUpload(key, uploadId);
    const part = await upload.uploadPart(partNumber, chunk);

    return {
      partNumber: part.partNumber,
      etag: part.etag,
    };
  } catch (error) {
    console.error(`Error uploading part ${partNumber}:`, error);
    throw new Error(
      `Failed to upload part ${partNumber}: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

/**
 * Complete a multipart upload
 */
export async function completeMultipartUpload(
  r2Bucket: R2Bucket,
  key: string,
  uploadId: string,
  parts: R2MultipartUploadPart[]
): Promise<R2UploadResult> {
  try {
    const upload = r2Bucket.resumeMultipartUpload(key, uploadId);
    await upload.complete(parts);

    const publicUrl = `/api/video/${encodeURIComponent(key)}`;

    return {
      key,
      publicUrl,
    };
  } catch (error) {
    console.error("Error completing multipart upload:", error);
    throw new Error(
      `Failed to complete multipart upload: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

/**
 * Abort a multipart upload
 */
export async function abortMultipartUpload(
  r2Bucket: R2Bucket,
  key: string,
  uploadId: string
): Promise<void> {
  try {
    const upload = r2Bucket.resumeMultipartUpload(key, uploadId);
    await upload.abort();
  } catch (error) {
    console.error("Error aborting multipart upload:", error);
    // Don't throw - abort is best effort
  }
}
