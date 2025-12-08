import { generateUploadedVideoR2Key } from "@/lib/services/r2";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import {
  completeMultipartUpload,
  R2MultipartUploadPart,
} from "@/lib/services/r2";

/**
 * POST /api/workspaces/[id]/scenes/[sceneId]/videos/upload/complete
 * Complete a multipart upload and save to database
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

    // Parse request body
    const body = (await request.json()) as {
      uploadId: string;
      r2Key: string;
      parts: R2MultipartUploadPart[];
      description?: string;
      hasAudio?: boolean;
    };
    const { uploadId, r2Key, parts, description, hasAudio } = body;

    if (!uploadId || !r2Key || !parts || !Array.isArray(parts)) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Sort parts by partNumber (required by R2)
    const sortedParts = [...parts].sort((a, b) => a.partNumber - b.partNumber);

    // Complete multipart upload
    const uploadResult = await completeMultipartUpload(
      r2Bucket,
      r2Key,
      uploadId,
      sortedParts
    );

    console.log(`Multipart upload completed: ${uploadResult.key}`);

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
          has_audio,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'uploaded', ?, ?, ?, ?)`
      )
      .bind(
        userId,
        username,
        userAvatar,
        description || "Uploaded video",
        uploadResult.publicUrl,
        uploadResult.key,
        workspaceId,
        sceneIdNum,
        hasAudio ? 1 : 0,
        now
      )
      .run();

    console.log(`Video saved to history for scene ${sceneIdNum}`);

    return NextResponse.json({
      success: true,
      data: {
        videoUrl: uploadResult.publicUrl,
        r2Key: uploadResult.key,
        description: description || "Uploaded video",
      },
      message: "Video uploaded successfully",
    });
  } catch (error) {
    console.error("Error completing multipart upload:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to complete upload",
      },
      { status: 500 }
    );
  }
}

