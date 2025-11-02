import {
  createScene,
  getScenes,
  validateWorkspaceOrganization,
} from "@/lib/services/workspaces";
import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createSceneSchema = z.object({
  name: z.string().min(1, "Scene name is required"),
  description: z.string().optional(),
});

/**
 * GET /api/workspaces/[id]/scenes
 * List all scenes in a workspace
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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

    const { id } = await params;
    const workspaceId = parseInt(id);

    if (isNaN(workspaceId)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace ID" },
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

    const scenes = await getScenes(db, workspaceId);

    return NextResponse.json({
      success: true,
      data: scenes,
    });
  } catch (error) {
    console.error("Error fetching scenes:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to fetch scenes",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[id]/scenes
 * Create a new scene in a workspace
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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

    const { id } = await params;
    const workspaceId = parseInt(id);

    if (isNaN(workspaceId)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace ID" },
        { status: 400 }
      );
    }

    // Parse request body
    const body = await request.json();
    const { name, description } = createSceneSchema.parse(body);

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

    const scene = await createScene(db, workspaceId, {
      name,
      description: description || null,
    });

    return NextResponse.json({
      success: true,
      data: scene,
    });
  } catch (error) {
    console.error("Error creating scene:", error);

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
          error instanceof Error ? error.message : "Failed to create scene",
      },
      { status: 500 }
    );
  }
}
