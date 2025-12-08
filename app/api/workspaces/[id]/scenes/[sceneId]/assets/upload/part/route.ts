import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { uploadPart } from "@/lib/services/r2";

/**
 * POST /api/workspaces/[id]/scenes/[sceneId]/assets/upload/part
 * Upload a single part of a multipart asset upload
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
    const r2Bucket = env.R2_BUCKET;

    if (!r2Bucket) {
      throw new Error("R2 not configured");
    }

    // Parse multipart form data
    const formData = await request.formData();
    const chunk = formData.get("chunk") as File | null;
    const uploadId = formData.get("uploadId") as string | null;
    const r2Key = formData.get("r2Key") as string | null;
    const partNumberStr = formData.get("partNumber") as string | null;

    if (!chunk || !uploadId || !r2Key || !partNumberStr) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    const partNumber = parseInt(partNumberStr);
    if (isNaN(partNumber) || partNumber < 1) {
      return NextResponse.json(
        { success: false, error: "Invalid part number" },
        { status: 400 }
      );
    }

    // Convert chunk to ArrayBuffer
    const chunkBuffer = await chunk.arrayBuffer();

    // Upload part
    const uploadedPart = await uploadPart(
      r2Bucket,
      r2Key,
      uploadId,
      partNumber,
      chunkBuffer
    );

    return NextResponse.json({
      success: true,
      data: {
        partNumber: uploadedPart.partNumber,
        etag: uploadedPart.etag,
      },
    });
  } catch (error) {
    console.error("Error uploading asset part:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to upload part",
      },
      { status: 500 }
    );
  }
}

