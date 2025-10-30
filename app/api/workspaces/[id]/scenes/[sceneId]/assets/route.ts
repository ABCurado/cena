import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { getSceneAssets } from "@/lib/services/workspaces";

/**
 * GET /api/workspaces/[id]/scenes/[sceneId]/assets
 * List assets for a scene
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
  try {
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

    const { env } = getCloudflareContext();
    const db = env.DB;
    if (!db) throw new Error("Database not configured");

    // Optional: ensure the scene belongs to the workspace
    const scene = await db
      .prepare("SELECT id FROM scenes WHERE id = ? AND workspace_id = ?")
      .bind(sceneIdNum, workspaceId)
      .first();
    if (!scene) {
      return NextResponse.json(
        { success: false, error: "Scene not found" },
        { status: 404 }
      );
    }

    const assets = await getSceneAssets(db, sceneIdNum);
    return NextResponse.json({ success: true, data: assets });
  } catch (error) {
    console.error("Error listing scene assets:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to list assets" },
      { status: 500 }
    );
  }
}


