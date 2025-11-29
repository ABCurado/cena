"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import type { SceneAsset, SceneZeroSettings } from "@/lib/services/types";
import { DEFAULT_SCENE_ZERO_SETTINGS } from "@/lib/services/types";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface SceneZeroAssetsProps {
  workspaceId: number;
  sceneId: number;
}

export function SceneZeroAssets({
  workspaceId,
  sceneId,
}: SceneZeroAssetsProps) {
  const { toast } = useToast();
  const [assets, setAssets] = useState<SceneAsset[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"video" | "image" | "audio">("video");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  
  // Settings state
  const [settings, setSettings] = useState<SceneZeroSettings>(DEFAULT_SCENE_ZERO_SETTINGS);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(
      `/api/workspaces/${workspaceId}/scenes/${sceneId}/assets`
    );
    const data = (await res.json()) as {
      success: boolean;
      data: SceneAsset[];
      error?: string;
    };
    if (data.success && Array.isArray(data.data)) setAssets(data.data);
  }, [workspaceId, sceneId]);

  const loadSettings = useCallback(async () => {
    const res = await fetch(
      `/api/workspaces/${workspaceId}/scenes/${sceneId}`
    );
    const data = (await res.json()) as {
      success: boolean;
      data: { settings?: SceneZeroSettings | null };
      error?: string;
    };
    if (data.success && data.data?.settings) {
      setSettings({
        ...DEFAULT_SCENE_ZERO_SETTINGS,
        ...data.data.settings,
      });
    }
  }, [workspaceId, sceneId]);

  useEffect(() => {
    load();
    loadSettings();
  }, [load, loadSettings]);

  async function saveSettings(newSettings: SceneZeroSettings) {
    setIsSavingSettings(true);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/scenes/${sceneId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ settings: newSettings }),
        }
      );
      const data = (await res.json()) as { success: boolean; error?: string };
      if (!data.success) throw new Error(data.error || "Failed to save settings");
      setSettings(newSettings);
      toast({ title: "Settings saved", description: "Upload limits updated" });
    } catch (e) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "Failed to save settings",
        variant: "destructive",
      });
    } finally {
      setIsSavingSettings(false);
    }
  }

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
      const data = (await res.json()) as {
        success: boolean;
        data?: SceneAsset;
        error?: string;
      };
      if (!data.success) throw new Error(data.error || "Upload failed");
      toast({ title: "Uploaded", description: `${type} added to Scene 0` });
      setName("");
      setDescription("");
      await load();
    } catch (e) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "Upload failed",
        variant: "destructive",
      });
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
      toast({
        title: "Error",
        description: data.error || "Delete failed",
        variant: "destructive",
      });
      return;
    }
    await load();
  }

  const grouped = useMemo(() => {
    return {
      image: assets.filter((a) => a.type === "image"),
      audio: assets.filter((a) => a.type === "audio"),
      video: assets.filter((a) => a.type === "video"),
    } as Record<"image" | "audio" | "video", SceneAsset[]>;
  }, [assets]);

  async function reorderLocalAndPersist(newOrder: SceneAsset[]) {
    setAssets(newOrder);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/scenes/${sceneId}/assets/reorder`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assetIds: newOrder.map((a) => a.id) }),
        }
      );
      const data = (await res.json()) as { success: boolean; error?: string };
      if (!data.success) throw new Error(data.error || "Failed to reorder");
    } catch (e) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "Failed to reorder",
        variant: "destructive",
      });
      load();
    }
  }

  function moveAsset(asset: SceneAsset, direction: "up" | "down") {
    const idx = assets.findIndex((a) => a.id === asset.id);
    if (idx < 0) return;
    const swapWith = direction === "up" ? idx - 1 : idx + 1;
    if (swapWith < 0 || swapWith >= assets.length) return;
    const newOrder = assets.slice();
    const temp = newOrder[idx];
    newOrder[idx] = newOrder[swapWith];
    newOrder[swapWith] = temp;
    void reorderLocalAndPersist(newOrder);
  }

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="rounded-xl border p-5 bg-gradient-to-br from-amber-50 to-transparent dark:from-amber-900/15">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="text-xl font-semibold flex items-center gap-2">
              <span className="text-2xl">🎬</span> Scene 0 • Intro Assets
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Upload an intro clip, branding images, and background audio for
              your film.
            </p>
          </div>
          <div className="flex items-end gap-3">
            <div>
              <label className="text-xs text-muted-foreground">
                Asset type
              </label>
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
            <div className="min-w-[180px]">
              <label className="text-xs text-muted-foreground">Name</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="min-w-[220px]">
              <label className="text-xs text-muted-foreground">
                Description
              </label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="pt-[18px]">
              <input
                ref={fileInputRef}
                type="file"
                disabled={isUploading}
                onChange={(e) => onUpload(e.target.files?.[0] || null)}
                className="hidden"
                accept={
                  type === "video"
                    ? "video/*"
                    : type === "image"
                    ? "image/*"
                    : "audio/*"
                }
              />
              <Button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                {isUploading ? "Uploading..." : "Upload"}
              </Button>
            </div>
            <Button
              disabled={isUploading}
              onClick={() => load()}
              variant="outline"
            >
              Refresh
            </Button>
          </div>
        </div>
        <div className="text-xs text-muted-foreground mt-2">
          Video ≤ {settings.max_video_file_size_mb}MB{settings.enable_max_file_size ? "" : " (limit disabled)"}; Images/Audio ≤ 20MB. Generation is disabled in Scene 0.
        </div>
        
        {/* Settings Section */}
        <div className="mt-4 pt-4 border-t border-border/50">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm font-medium">⚙️ Upload Settings</span>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enable_max_file_size ?? false}
                onChange={(e) => {
                  const newSettings = { ...settings, enable_max_file_size: e.target.checked };
                  saveSettings(newSettings);
                }}
                disabled={isSavingSettings}
                className="h-4 w-4 rounded border-gray-300"
              />
              <span className="text-sm">Enforce max file size</span>
            </label>
            <div className="flex items-center gap-2">
              <label className="text-sm text-muted-foreground">Max video size:</label>
              <Input
                type="number"
                min={1}
                max={10000}
                value={settings.max_video_file_size_mb ?? 100}
                onChange={(e) => {
                  const value = parseInt(e.target.value);
                  if (!isNaN(value) && value >= 1 && value <= 10000) {
                    setSettings({ ...settings, max_video_file_size_mb: value });
                  }
                }}
                onBlur={() => {
                  if (settings.max_video_file_size_mb !== DEFAULT_SCENE_ZERO_SETTINGS.max_video_file_size_mb) {
                    saveSettings(settings);
                  }
                }}
                disabled={isSavingSettings}
                className="w-24 h-8"
              />
              <span className="text-sm text-muted-foreground">MB</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sections */}
      {(["video", "image", "audio"] as const).map((t) => (
        <div key={t} className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              {t === "video" ? "Video" : t === "image" ? "Images" : "Audio"}
              {grouped[t].length > 0 && (
                <span className="ml-2 text-xs opacity-70">
                  ({grouped[t].length})
                </span>
              )}
            </div>
          </div>
          {grouped[t].length === 0 ? (
            <div className="border rounded-lg p-6 text-sm text-muted-foreground text-center">
              No {t} yet. Set type above and upload to add {t}.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {grouped[t].map((a) => (
                <div
                  key={a.id}
                  className="border rounded-lg bg-background overflow-hidden"
                >
                  <div className="p-3 flex items-center justify-between">
                    <div className="text-xs uppercase tracking-wide opacity-70">
                      {a.type}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveAsset(a, "up")}
                        title="Move up"
                        className="h-6 px-2"
                      >
                        ↑
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveAsset(a, "down")}
                        title="Move down"
                        className="h-6 px-2"
                      >
                        ↓
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onDelete(a.id)}
                        className="h-6 px-2 text-destructive"
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                  <div className="px-3 pb-3">
                    {a.type === "image" && (
                      <div className="relative w-full aspect-video">
                        <Image
                          src={a.url}
                          alt={a.name || "image"}
                          fill
                          className="object-cover rounded"
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        />
                      </div>
                    )}
                    {a.type === "video" && (
                      <video src={a.url} className="w-full rounded" controls />
                    )}
                    {a.type === "audio" && (
                      <audio src={a.url} className="w-full" controls />
                    )}
                    <div className="mt-2 text-sm font-medium break-words flex items-center gap-2">
                      {a.name || "Untitled"}
                      {a.role && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 border border-blue-500/20">
                          {a.role}
                        </span>
                      )}
                    </div>
                    {a.description && (
                      <div className="text-xs text-muted-foreground break-words">
                        {a.description}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      {assets.length === 0 && (
        <div className="text-sm text-muted-foreground border rounded-lg p-8 text-center">
          Tip: Start with a short 3–5s intro clip and a subtle BGM loop.
        </div>
      )}
    </div>
  );
}
