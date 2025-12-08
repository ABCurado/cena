import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import {
  completeMultipartUpload,
  R2MultipartUploadPart,
} from "@/lib/services/r2";
import { createSceneAsset } from "@/lib/services/workspaces";

/**
 * POST /api/workspaces/[id]/scenes/[sceneId]/assets/upload/complete
 * Complete a multipart upload and save to scene_assets table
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
      uploadId: string;
      r2Key: string;
      parts: R2MultipartUploadPart[];
      assetType: "video" | "image" | "audio";
      name?: string;
      description?: string;
      contentType?: string;
    };
    const { uploadId, r2Key, parts, assetType, name, description, contentType } = body;

    if (!uploadId || !r2Key || !parts || !Array.isArray(parts) || !assetType) {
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

    // Sort parts by partNumber (required by R2)
    const sortedParts = [...parts].sort((a, b) => a.partNumber - b.partNumber);

    // Complete multipart upload
    const uploadResult = await completeMultipartUpload(
      r2Bucket,
      r2Key,
      uploadId,
      sortedParts
    );

    console.log(`Multipart asset upload completed: ${uploadResult.key}`);

    // Save to scene_assets table
    const asset = await createSceneAsset(db, sceneIdNum, {
      type: assetType,
      name: name || null,
      description: description || null,
      r2_key: uploadResult.key,
      url: uploadResult.publicUrl,
      mime_type: contentType || null,
    });

    console.log(`Asset saved to scene ${sceneIdNum}`);

    return NextResponse.json({
      success: true,
      data: asset,
      message: "Asset uploaded successfully",
    });
  } catch (error) {
    console.error("Error completing multipart asset upload:", error);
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

