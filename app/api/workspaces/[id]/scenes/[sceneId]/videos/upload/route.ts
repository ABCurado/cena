import {
  generateUploadedVideoR2Key,
  uploadUserVideoToR2,
} from "@/lib/services/r2";
import { DEFAULT_SCENE_ZERO_SETTINGS } from "@/lib/services/types";
import { getSceneZeroSettings } from "@/lib/services/workspaces";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

// Allowed video MIME types
const ALLOWED_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

/**
 * POST /api/workspaces/[id]/scenes/[sceneId]/videos/upload
 * Upload a user video to a scene
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
  try {
    // Check authentication
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Get user info
    const user = await currentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    const { id, sceneId } = await params;
    const workspaceId = parseInt(id);
    const sceneIdNum = parseInt(sceneId);

    if (isNaN(workspaceId) || isNaN(sceneIdNum)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace or scene ID" },
        { status: 400 }
      );
    }

    // Access Cloudflare bindings
    const { env } = getCloudflareContext();
    const db = env.DB;
    const r2Bucket = env.R2_BUCKET;

    if (!db || !r2Bucket) {
      throw new Error("Database or R2 not configured");
    }

    // Verify scene exists and belongs to workspace
    const scene = await db
      .prepare("SELECT * FROM scenes WHERE id = ? AND workspace_id = ?")
      .bind(sceneIdNum, workspaceId)
      .first();

    if (!scene) {
      return NextResponse.json(
        {
          success: false,
          error: "Scene not found or does not belong to this workspace",
        },
        { status: 404 }
      );
    }

    // Parse multipart form data
    const formData = await request.formData();
    const videoFile = formData.get("video") as File | null;
    const description =
      (formData.get("description") as string) || "Uploaded video";

    if (!videoFile) {
      return NextResponse.json(
        { success: false, error: "No video file provided" },
        { status: 400 }
      );
    }

    // Validate file type
    if (!ALLOWED_TYPES.includes(videoFile.type)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid file type. Please upload MP4, WebM, or MOV",
        },
        { status: 400 }
      );
    }

    // Get Scene 0 settings for file size validation
    const sceneZeroSettings = await getSceneZeroSettings(db, workspaceId);
    const enableMaxFileSize = sceneZeroSettings.enable_max_file_size ?? DEFAULT_SCENE_ZERO_SETTINGS.enable_max_file_size;
    const maxFileSizeMb = sceneZeroSettings.max_video_file_size_mb ?? DEFAULT_SCENE_ZERO_SETTINGS.max_video_file_size_mb;
    const maxFileSizeBytes = (maxFileSizeMb ?? 100) * 1024 * 1024;

    // Validate file size if enabled in Scene 0 settings
    if (enableMaxFileSize && videoFile.size > maxFileSizeBytes) {
      return NextResponse.json(
        {
          success: false,
          error: `File too large. Maximum size is ${maxFileSizeMb}MB`,
        },
        { status: 400 }
      );
    }

    console.log(
      `Uploading video: ${videoFile.name} (${videoFile.size} bytes, ${videoFile.type})`
    );

    // Convert file to ArrayBuffer
    const videoBuffer = await videoFile.arrayBuffer();

    // Generate R2 key
    const r2Key = generateUploadedVideoR2Key(
      workspaceId,
      sceneIdNum,
      videoFile.name
    );

    // Upload to R2
    const uploadResult = await uploadUserVideoToR2(
      r2Bucket,
      videoBuffer,
      r2Key,
      videoFile.type
    );

    console.log(`Video uploaded to R2: ${uploadResult.key}`);

    // Get user display info
    const username =
      user.username ||
      user.firstName ||
      user.emailAddresses[0]?.emailAddress ||
      "Anonymous";
    const userAvatar = user.imageUrl;

    // Save to video_history with model='uploaded'
    const now = Date.now();
    await db
      .prepare(
        `INSERT INTO video_history (
          user_id,
          username,
          user_avatar,
          prompt,
          video_url,
          r2_key,
          model,
          workspace_id,
          scene_id,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'uploaded', ?, ?, ?)`
      )
      .bind(
        userId,
        username,
        userAvatar,
        description,
        uploadResult.publicUrl,
        uploadResult.key,
        workspaceId,
        sceneIdNum,
        now
      )
      .run();

    console.log(`Video saved to history for scene ${sceneIdNum}`);

    return NextResponse.json({
      success: true,
      data: {
        videoUrl: uploadResult.publicUrl,
        r2Key: uploadResult.key,
        description,
      },
      message: "Video uploaded successfully",
    });
  } catch (error) {
    console.error("Error uploading video:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to upload video",
      },
      { status: 500 }
    );
  }
}
