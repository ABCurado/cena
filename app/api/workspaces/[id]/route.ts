import { deleteFromR2 } from "@/lib/services/r2";
import {
  deleteWorkspace,
  getWorkspace,
  updateWorkspace,
  validateWorkspaceOrganization,
} from "@/lib/services/workspaces";
import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const updateWorkspaceSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  emoji: z.string().max(10).optional(),
  thumbnail_key: z.string().optional(),
});

// Note: Edge runtime removed due to OpenNext limitation with nested dynamic routes

/**
 * GET /api/workspaces/[id]
 * Get workspace details with templates, images, and videos
 * Optional query param: sceneId - filter videos by scene
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    // Get current user and organization
    const { userId, orgId } = await auth();

    const { id } = await params;
    const workspaceId = parseInt(id);
    if (isNaN(workspaceId)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace ID" },
        { status: 400 }
      );
    }

    // Get optional query params
    const { searchParams } = new URL(request.url);
    const sceneIdParam = searchParams.get("sceneId");
    const sceneId = sceneIdParam ? parseInt(sceneIdParam) : undefined;
    const sortBy = (searchParams.get("sortBy") || "emoji") as "time" | "emoji";

    const workspace = await getWorkspace(
      db,
      workspaceId,
      sceneId,
      userId,
      orgId || null,
      sortBy
    );

    if (!workspace) {
      return NextResponse.json(
        { success: false, error: "Workspace not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: workspace,
    });
  } catch (error) {
    console.error("Error in GET /api/workspaces/[id]:", error);
    
    // Log more details for debugging
    if (error instanceof Error) {
      console.error("Error name:", error.name);
      console.error("Error message:", error.message);
      console.error("Error stack:", error.stack);
    }
    
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        // Include error details in development
        ...(process.env.NODE_ENV === "development" && {
          details: error instanceof Error ? {
            name: error.name,
            message: error.message,
            stack: error.stack,
          } : error,
        }),
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[id]
 * Update workspace details
 */
export async function PATCH(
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
    const validWorkspace = await validateWorkspaceOrganization(
      db,
      workspaceId,
      orgId || null
    );
    if (!validWorkspace) {
      return NextResponse.json(
        { success: false, error: "Workspace not found" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const data = updateWorkspaceSchema.parse(body);

    const workspace = await updateWorkspace(db, workspaceId, data);

    return NextResponse.json({
      success: true,
      data: workspace,
    });
  } catch (error) {
    console.error("Error in PATCH /api/workspaces/[id]:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request data",
          details: error.errors,
        },
        { status: 400 }
      );
    }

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
 * DELETE /api/workspaces/[id]
 * Delete a workspace
 */
export async function DELETE(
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

    const { id } = await params;
    const workspaceId = parseInt(id);
    if (isNaN(workspaceId)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace ID" },
        { status: 400 }
      );
    }

    // Validate workspace belongs to organization
    const validWorkspace = await validateWorkspaceOrganization(
      db,
      workspaceId,
      orgId || null
    );
    if (!validWorkspace) {
      return NextResponse.json(
        { success: false, error: "Workspace not found" },
        { status: 404 }
      );
    }

    // Get workspace with images to delete from R2
    const workspace = await getWorkspace(db, workspaceId);
    if (!workspace) {
      return NextResponse.json(
        { success: false, error: "Workspace not found" },
        { status: 404 }
      );
    }

    // Delete workspace (cascade deletes templates and image records)
    await deleteWorkspace(db, workspaceId);

    // Delete images from R2
    if (r2Bucket && workspace.images.length > 0) {
      for (const image of workspace.images) {
        try {
          await deleteFromR2(r2Bucket, image.r2_key);
        } catch (error) {
          console.error(
            `Failed to delete image from R2: ${image.r2_key}`,
            error
          );
        }
      }
    }

    // Delete thumbnail from R2 if exists
    if (r2Bucket && workspace.thumbnail_key) {
      try {
        await deleteFromR2(r2Bucket, workspace.thumbnail_key);
      } catch (error) {
        console.error(
          `Failed to delete thumbnail from R2: ${workspace.thumbnail_key}`,
          error
        );
      }
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error("Error in DELETE /api/workspaces/[id]:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
