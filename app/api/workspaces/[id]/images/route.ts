import { uploadImageToR2 } from "@/lib/services/r2";
import {
  createWorkspaceImage,
  validateWorkspaceOrganization,
} from "@/lib/services/workspaces";
import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

// Note: Edge runtime removed due to OpenNext limitation with nested dynamic routes

/**
 * GET /api/workspaces/[id]/images
 * List all images for a workspace
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { orgId } = await auth();

    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const { id } = await params;
    const workspaceId = parseInt(id);
    if (isNaN(workspaceId)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace ID" },
        { status: 400 }
      );
    }

    // Validate workspace belongs to organization
    const workspace = await validateWorkspaceOrganization(
      db,
      workspaceId,
      orgId || null
    );
    if (!workspace) {
      return NextResponse.json(
        { success: false, error: "Workspace not found" },
        { status: 404 }
      );
    }

    const images = await db
      .prepare(
        "SELECT * FROM workspace_images WHERE workspace_id = ? ORDER BY created_at DESC"
      )
      .bind(workspaceId)
      .all();

    return NextResponse.json({
      success: true,
      data: images.results || [],
    });
  } catch (error) {
    console.error("Error in GET /api/workspaces/[id]/images:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[id]/images
 * Upload a new image to the workspace
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { orgId } = await auth();

    const { env } = getCloudflareContext();
    const db = env.DB;
    const r2Bucket = env.R2_BUCKET;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    if (!r2Bucket) {
      return NextResponse.json(
        { success: false, error: "R2 bucket not configured" },
        { status: 500 }
      );
    }

    const { id } = await params;
    const workspaceId = parseInt(id);
    if (isNaN(workspaceId)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace ID" },
        { status: 400 }
      );
    }

    // Validate workspace belongs to organization
    const workspace = await validateWorkspaceOrganization(
      db,
      workspaceId,
      orgId || null
    );
    if (!workspace) {
      return NextResponse.json(
        { success: false, error: "Workspace not found" },
        { status: 404 }
      );
    }

    // Parse multipart form data
    const formData = await request.formData();
    const file = formData.get("image") as File;
    const name = formData.get("name") as string;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No image file provided" },
        { status: 400 }
      );
    }

    // Validate file type
    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed.",
        },
        { status: 400 }
      );
    }

    // Convert file to ArrayBuffer
    const imageBuffer = await file.arrayBuffer();

    // Upload to R2
    const { key, publicUrl } = await uploadImageToR2(r2Bucket, {
      imageBuffer,
      fileName: file.name,
      workspaceId,
    });

    // Save to database
    const image = await createWorkspaceImage(db, workspaceId, {
      name: name || file.name,
      r2_key: key,
      url: publicUrl,
    });

    return NextResponse.json({
      success: true,
      data: image,
    });
  } catch (error) {
    console.error("Error in POST /api/workspaces/[id]/images:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
