import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { createSceneAsset } from "@/lib/services/workspaces";
import {
  generateSceneAssetR2Key,
  uploadSceneAssetToR2,
} from "@/lib/services/r2";

const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB
const MAX_IMAGE_SIZE = 20 * 1024 * 1024; // 20MB
const MAX_AUDIO_SIZE = 20 * 1024 * 1024; // 20MB

const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const AUDIO_TYPES = ["audio/mpeg", "audio/wav", "audio/mp4", "audio/aac", "audio/webm", "audio/ogg"];

/**
 * POST /api/workspaces/[id]/scenes/[sceneId]/assets/upload
 * Multipart: fields => type (video|image|audio), file, optional name, description, role
 */
export async function POST(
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
    const r2Bucket = env.R2_BUCKET;
    if (!db || !r2Bucket) throw new Error("Database or R2 not configured");

    // Verify scene exists and belongs to workspace
    const scene = await db
      .prepare("SELECT id, is_special, special_kind FROM scenes WHERE id = ? AND workspace_id = ?")
      .bind(sceneIdNum, workspaceId)
      .first();
    if (!scene) {
      return NextResponse.json(
        { success: false, error: "Scene not found" },
        { status: 404 }
      );
    }

    // Parse multipart form
    const formData = await request.formData();
    const type = (formData.get("type") as string) as "video" | "image" | "audio";
    const file = formData.get("file") as File | null;
    const name = (formData.get("name") as string) || null;
    const description = (formData.get("description") as string) || null;
    const role = (formData.get("role") as string) || null;

    if (!type || !["video", "image", "audio"].includes(type)) {
      return NextResponse.json(
        { success: false, error: "Invalid type. Must be video, image or audio" },
        { status: 400 }
      );
    }
    if (!file) {
      return NextResponse.json(
        { success: false, error: "File is required" },
        { status: 400 }
      );
    }

    // Validate type-specific size and MIME
    const size = file.size;
    const mime = file.type;
    if (type === "video") {
      if (!VIDEO_TYPES.includes(mime)) {
        return NextResponse.json({ success: false, error: "Invalid video type" }, { status: 400 });
      }
      if (size > MAX_VIDEO_SIZE) {
        return NextResponse.json({ success: false, error: "Video too large (max 100MB)" }, { status: 400 });
      }
    } else if (type === "image") {
      if (!IMAGE_TYPES.includes(mime)) {
        return NextResponse.json({ success: false, error: "Invalid image type" }, { status: 400 });
      }
      if (size > MAX_IMAGE_SIZE) {
        return NextResponse.json({ success: false, error: "Image too large (max 20MB)" }, { status: 400 });
      }
    } else if (type === "audio") {
      if (!AUDIO_TYPES.includes(mime)) {
        return NextResponse.json({ success: false, error: "Invalid audio type" }, { status: 400 });
      }
      if (size > MAX_AUDIO_SIZE) {
        return NextResponse.json({ success: false, error: "Audio too large (max 20MB)" }, { status: 400 });
      }
    }

    // Upload
    const buffer = await file.arrayBuffer();
    const key = generateSceneAssetR2Key(workspaceId, sceneIdNum, file.name, type);
    const { key: r2Key, publicUrl } = await uploadSceneAssetToR2(r2Bucket, key, buffer, mime);

    // Persist
    const asset = await createSceneAsset(db, sceneIdNum, {
      type,
      name,
      description,
      r2_key: r2Key,
      url: publicUrl,
      mime_type: mime,
      role,
    });

    return NextResponse.json({ success: true, data: asset, message: "Asset uploaded" });
  } catch (error) {
    console.error("Error uploading scene asset:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to upload asset" },
      { status: 500 }
    );
  }
}


