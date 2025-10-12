import { deleteFromR2 } from "@/lib/services/r2";
import { deleteWorkspaceImage } from "@/lib/services/workspaces";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

// Note: Edge runtime removed due to OpenNext limitation with deeply nested dynamic routes
// This route will still work on Cloudflare Workers via the Node.js compatibility layer

/**
 * DELETE /api/workspaces/[id]/images/[imageId]
 * Delete an image from the workspace and R2
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; imageId: string }> }
) {
  try {
    const { env } = getCloudflareContext();
    const db = env.DB;
    const r2Bucket = env.R2_BUCKET;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const { imageId: imageIdParam } = await params;
    const imageId = parseInt(imageIdParam);
    if (isNaN(imageId)) {
      return NextResponse.json(
        { success: false, error: "Invalid image ID" },
        { status: 400 }
      );
    }

    // Delete from database (returns image data for R2 cleanup)
    const image = await deleteWorkspaceImage(db, imageId);

    if (!image) {
      return NextResponse.json(
        { success: false, error: "Image not found" },
        { status: 404 }
      );
    }

    // Delete from R2
    if (r2Bucket) {
      try {
        await deleteFromR2(r2Bucket, image.r2_key);
      } catch (error) {
        console.error(`Failed to delete image from R2: ${image.r2_key}`, error);
        // Continue even if R2 deletion fails
      }
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error(
      "Error in DELETE /api/workspaces/[id]/images/[imageId]:",
      error
    );
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
