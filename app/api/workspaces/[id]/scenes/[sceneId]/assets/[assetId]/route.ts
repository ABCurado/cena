import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { deleteFromR2 } from "@/lib/services/r2";
import { deleteSceneAsset, updateSceneAsset } from "@/lib/services/workspaces";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  role: z.string().nullable().optional(),
  order_index: z.number().int().nonnegative().optional(),
});

/**
 * PATCH /api/workspaces/[id]/scenes/[sceneId]/assets/[assetId]
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sceneId: string; assetId: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });

    const { id, sceneId, assetId } = await params;
    const workspaceId = parseInt(id);
    const sceneIdNum = parseInt(sceneId);
    const assetIdNum = parseInt(assetId);
    if ([workspaceId, sceneIdNum, assetIdNum].some((n) => isNaN(n))) {
      return NextResponse.json({ success: false, error: "Invalid IDs" }, { status: 400 });
    }

    const body = await request.json();
    const data = updateSchema.parse(body);

    const { env } = getCloudflareContext();
    const db = env.DB;
    if (!db) throw new Error("Database not configured");

    // Ensure asset belongs to scene and workspace
    const check = await db
      .prepare(
        `SELECT sa.id
         FROM scene_assets sa
         JOIN scenes s ON s.id = sa.scene_id
         WHERE sa.id = ? AND sa.scene_id = ? AND s.workspace_id = ?`
      )
      .bind(assetIdNum, sceneIdNum, workspaceId)
      .first();
    if (!check) return NextResponse.json({ success: false, error: "Asset not found" }, { status: 404 });

    const updated = await updateSceneAsset(db, assetIdNum, data);
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: "Invalid data", details: error.errors }, { status: 400 });
    }
    console.error("Error updating asset:", error);
    return NextResponse.json({ success: false, error: "Failed to update asset" }, { status: 500 });
  }
}

/**
 * DELETE /api/workspaces/[id]/scenes/[sceneId]/assets/[assetId]
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sceneId: string; assetId: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });

    const { id, sceneId, assetId } = await params;
    const workspaceId = parseInt(id);
    const sceneIdNum = parseInt(sceneId);
    const assetIdNum = parseInt(assetId);
    if ([workspaceId, sceneIdNum, assetIdNum].some((n) => isNaN(n))) {
      return NextResponse.json({ success: false, error: "Invalid IDs" }, { status: 400 });
    }

    const { env } = getCloudflareContext();
    const db = env.DB;
    const r2 = env.R2_BUCKET;
    if (!db || !r2) throw new Error("Database or R2 not configured");

    // Find key then delete
    const asset = await db
      .prepare(
        `SELECT sa.r2_key
         FROM scene_assets sa
         JOIN scenes s ON s.id = sa.scene_id
         WHERE sa.id = ? AND sa.scene_id = ? AND s.workspace_id = ?`
      )
      .bind(assetIdNum, sceneIdNum, workspaceId)
      .first();
    if (!asset) return NextResponse.json({ success: false, error: "Asset not found" }, { status: 404 });

    await deleteFromR2(r2, asset.r2_key as string);
    await deleteSceneAsset(db, assetIdNum);

    return NextResponse.json({ success: true, message: "Asset deleted" });
  } catch (error) {
    console.error("Error deleting asset:", error);
    return NextResponse.json({ success: false, error: "Failed to delete asset" }, { status: 500 });
  }
}


