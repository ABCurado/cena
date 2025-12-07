import { generateUploadedVideoR2Key } from "@/lib/services/r2";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { createMultipartUpload } from "@/lib/services/r2";

// Allowed video MIME types
const ALLOWED_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

/**
 * POST /api/workspaces/[id]/scenes/[sceneId]/videos/upload/initiate
 * Initiate a multipart upload for large videos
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
      fileName: string;
      fileSize: number;
      contentType: string;
    };
    const { fileName, fileSize, contentType } = body;

    if (!fileName || !fileSize || !contentType) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Validate file type
    if (!ALLOWED_TYPES.includes(contentType)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid file type. Please upload MP4, WebM, or MOV",
        },
        { status: 400 }
      );
    }

    // Generate R2 key
    const r2Key = generateUploadedVideoR2Key(
      workspaceId,
      sceneIdNum,
      fileName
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
    console.error("Error initiating multipart upload:", error);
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

