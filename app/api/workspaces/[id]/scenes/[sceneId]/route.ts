import {
  deleteScene,
  getScene,
  updateScene,
  validateWorkspaceOrganization,
} from "@/lib/services/workspaces";
import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const sceneZeroSettingsSchema = z.object({
  max_video_file_size_mb: z.number().min(1).max(10000).optional(),
  enable_max_file_size: z.boolean().optional(),
});

const updateSceneSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  settings: sceneZeroSettingsSchema.optional(),
});

/**
 * GET /api/workspaces/[id]/scenes/[sceneId]
 * Get scene details
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
  try {
    // Check authentication
    const { userId, orgId } = await auth();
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

    if (!db) {
      throw new Error("Database not configured");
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

    const scene = await getScene(db, sceneIdNum);

    if (!scene) {
      return NextResponse.json(
        { success: false, error: "Scene not found" },
        { status: 404 }
      );
    }

    // Verify scene belongs to this workspace
    if (scene.workspace_id !== workspaceId) {
      return NextResponse.json(
        { success: false, error: "Scene not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: scene,
    });
  } catch (error) {
    console.error("Error fetching scene:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to fetch scene",
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[id]/scenes/[sceneId]
 * Update scene (rename, change description)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
  try {
    // Check authentication
    const { userId, orgId } = await auth();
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

    // Parse request body
    const body = await request.json();
    const data = updateSceneSchema.parse(body);

    // Access Cloudflare bindings
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      throw new Error("Database not configured");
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

    // Verify scene belongs to this workspace
    const scene = await getScene(db, sceneIdNum);
    if (!scene || scene.workspace_id !== workspaceId) {
      return NextResponse.json(
        { success: false, error: "Scene not found" },
        { status: 404 }
      );
    }

    const updatedScene = await updateScene(db, sceneIdNum, data);

    return NextResponse.json({
      success: true,
      data: updatedScene,
    });
  } catch (error) {
    console.error("Error updating scene:", error);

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
        error:
          error instanceof Error ? error.message : "Failed to update scene",
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/workspaces/[id]/scenes/[sceneId]
 * Delete scene (prevent if last scene)
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
  try {
    // Check authentication
    const { userId, orgId } = await auth();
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

    if (!db) {
      throw new Error("Database not configured");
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

    // Verify scene belongs to this workspace
    const scene = await getScene(db, sceneIdNum);
    if (!scene || scene.workspace_id !== workspaceId) {
      return NextResponse.json(
        { success: false, error: "Scene not found" },
        { status: 404 }
      );
    }

    await deleteScene(db, sceneIdNum);

    return NextResponse.json({
      success: true,
      message: "Scene deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting scene:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to delete scene",
      },
      { status: 500 }
    );
  }
}
