"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import type { SceneAsset } from "@/lib/services/types";

interface SceneZeroAssetsProps {
  workspaceId: number;
  sceneId: number;
}

export function SceneZeroAssets({ workspaceId, sceneId }: SceneZeroAssetsProps) {
  const { toast } = useToast();
  const [assets, setAssets] = useState<SceneAsset[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"video" | "image" | "audio">("video");

  async function load() {
    const res = await fetch(`/api/workspaces/${workspaceId}/scenes/${sceneId}/assets`);
    const data = (await res.json()) as { success: boolean; data: SceneAsset[]; error?: string };
    if (data.success && Array.isArray(data.data)) setAssets(data.data);
  }

  useEffect(() => {
    load();
  }, [workspaceId, sceneId]);

  async function onUpload(file: File | null) {
    if (!file) return;
    setIsUploading(true);
    try {
      const form = new FormData();
      form.append("type", type);
      form.append("file", file);
      if (name) form.append("name", name);
      if (description) form.append("description", description);

      const res = await fetch(
        `/api/workspaces/${workspaceId}/scenes/${sceneId}/assets/upload`,
        { method: "POST", body: form }
      );
      const data = (await res.json()) as { success: boolean; data?: SceneAsset; error?: string };
      if (!data.success) throw new Error(data.error || "Upload failed");
      toast({ title: "Uploaded", description: `${type} added to Scene 0` });
      setName("");
      setDescription("");
      await load();
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Upload failed", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  }

  async function onDelete(assetId: number) {
    if (!confirm("Delete this asset?")) return;
    const res = await fetch(
      `/api/workspaces/${workspaceId}/scenes/${sceneId}/assets/${assetId}`,
      { method: "DELETE" }
    );
    const data = (await res.json()) as { success: boolean; error?: string };
    if (!data.success) {
      toast({ title: "Error", description: data.error || "Delete failed", variant: "destructive" });
      return;
    }
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-4 bg-secondary/30">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="text-xs text-muted-foreground">Asset type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as any)}
              className="h-9 px-3 border rounded-md bg-background"
            >
              <option value="video">Video</option>
              <option value="image">Image</option>
              <option value="audio">Audio</option>
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs text-muted-foreground">Name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional" />
          </div>
          <div className="flex-1 min-w-[240px]">
            <label className="text-xs text-muted-foreground">Description</label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block">Upload</label>
            <input
              type="file"
              disabled={isUploading}
              onChange={(e) => onUpload(e.target.files?.[0] || null)}
              className="block"
              accept={
                type === "video"
                  ? "video/*"
                  : type === "image"
                  ? "image/*"
                  : "audio/*"
              }
            />
          </div>
          <Button disabled={isUploading} onClick={() => load()} variant="outline">
            Refresh
          </Button>
        </div>
        <div className="text-xs text-muted-foreground mt-2">
          Video ≤ 100MB; Images/Audio ≤ 20MB. Scene 0 is assets-only.
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {assets.map((a) => (
          <div key={a.id} className="border rounded-lg p-3 bg-background">
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs uppercase tracking-wide opacity-70">{a.type}</div>
              <Button size="sm" variant="ghost" onClick={() => onDelete(a.id)}>
                Delete
              </Button>
            </div>
            {a.type === "image" && (
              <img src={a.url} alt={a.name || "image"} className="w-full rounded" />
            )}
            {a.type === "video" && (
              <video src={a.url} className="w-full rounded" controls />
            )}
            {a.type === "audio" && (
              <audio src={a.url} className="w-full" controls />
            )}
            <div className="mt-2 text-sm font-medium break-words">{a.name || "Untitled"}</div>
            {a.description && (
              <div className="text-xs text-muted-foreground break-words">{a.description}</div>
            )}
          </div>
        ))}
      </div>
      {assets.length === 0 && (
        <div className="text-sm text-muted-foreground border rounded-lg p-8 text-center">
          No assets yet. Upload an intro video, images for branding, or background audio.
        </div>
      )}
    </div>
  );
}


