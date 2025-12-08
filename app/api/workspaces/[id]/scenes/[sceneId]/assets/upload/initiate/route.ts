import { generateSceneAssetR2Key } from "@/lib/services/r2";
import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { createMultipartUpload } from "@/lib/services/r2";

// Allowed MIME types by asset type
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const ALLOWED_AUDIO_TYPES = ["audio/mpeg", "audio/wav", "audio/mp4", "audio/aac", "audio/webm", "audio/ogg"];

/**
 * POST /api/workspaces/[id]/scenes/[sceneId]/assets/upload/initiate
 * Initiate a multipart upload for large assets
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
      fileName: string;
      fileSize: number;
      contentType: string;
      assetType: "video" | "image" | "audio";
    };
    const { fileName, fileSize, contentType, assetType } = body;

    if (!fileName || !fileSize || !contentType || !assetType) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Validate asset type
    if (!["video", "image", "audio"].includes(assetType)) {
      return NextResponse.json(
        { success: false, error: "Invalid asset type" },
        { status: 400 }
      );
    }

    // Validate file type based on asset type
    const allowedTypes = 
      assetType === "video" ? ALLOWED_VIDEO_TYPES :
      assetType === "image" ? ALLOWED_IMAGE_TYPES :
      ALLOWED_AUDIO_TYPES;

    if (!allowedTypes.includes(contentType)) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid file type for ${assetType}`,
        },
        { status: 400 }
      );
    }

    // Generate R2 key for the asset
    const r2Key = generateSceneAssetR2Key(
      workspaceId,
      sceneIdNum,
      fileName,
      assetType
    );

    // Initiate multipart upload
    const multipartUpload = await createMultipartUpload(
      r2Bucket,
      r2Key,
      contentType
    );

    return NextResponse.json({
      success: true,
      data: {
        uploadId: multipartUpload.uploadId,
        key: multipartUpload.key,
        r2Key,
      },
    });
  } catch (error) {
    console.error("Error initiating multipart asset upload:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to initiate upload",
      },
      { status: 500 }
    );
  }
}

