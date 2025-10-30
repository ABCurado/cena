import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { reorderSceneAssets } from "@/lib/services/workspaces";
import { z } from "zod";

const schema = z.object({ assetIds: z.array(z.number().int().nonnegative()).min(1) });

/**
 * POST /api/workspaces/[id]/scenes/[sceneId]/assets/reorder
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });

    const { id, sceneId } = await params;
    const workspaceId = parseInt(id);
    const sceneIdNum = parseInt(sceneId);
    if (isNaN(workspaceId) || isNaN(sceneIdNum)) {
      return NextResponse.json({ success: false, error: "Invalid IDs" }, { status: 400 });
    }

    const body = await request.json();
    const { assetIds } = schema.parse(body);

    const { env } = getCloudflareContext();
    const db = env.DB;
    if (!db) throw new Error("Database not configured");

    // Verify assets belong to scene/workspace
    const rows = await db
      .prepare(
        `SELECT sa.id
         FROM scene_assets sa
         JOIN scenes s ON s.id = sa.scene_id
         WHERE sa.scene_id = ? AND s.workspace_id = ?`
      )
      .bind(sceneIdNum, workspaceId)
      .all();
    const validIds = new Set((rows.results || []).map((r: any) => r.id as number));
    if (!assetIds.every((id: number) => validIds.has(id))) {
      return NextResponse.json({ success: false, error: "Invalid asset IDs for this scene" }, { status: 400 });
    }

    await reorderSceneAssets(db, sceneIdNum, assetIds);
    return NextResponse.json({ success: true, message: "Assets reordered" });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: "Invalid data", details: error.errors }, { status: 400 });
    }
    console.error("Error reordering assets:", error);
    return NextResponse.json({ success: false, error: "Failed to reorder assets" }, { status: 500 });
  }
}


