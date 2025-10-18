import { reorderScenes } from "@/lib/services/workspaces";
import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const reorderSchema = z.object({
  sceneIds: z.array(z.number()).min(1, "At least one scene ID is required"),
});

/**
 * POST /api/workspaces/[id]/scenes/reorder
 * Reorder scenes
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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
    const { sceneIds } = reorderSchema.parse(body);

    // Access Cloudflare bindings
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      throw new Error("Database not configured");
    }

    await reorderScenes(db, workspaceId, sceneIds);

    return NextResponse.json({
      success: true,
      message: "Scenes reordered successfully",
    });
  } catch (error) {
    console.error("Error reordering scenes:", error);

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
          error instanceof Error ? error.message : "Failed to reorder scenes",
      },
      { status: 500 }
    );
  }
}

export const runtime = "edge";
