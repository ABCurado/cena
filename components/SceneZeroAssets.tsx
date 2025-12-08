"use client";

import { Button } from "@/components/ui/button";
import { UploadModal, FileType, UploadTypeConfig } from "@/components/UploadModal";
import { useToast } from "@/hooks/use-toast";
import type { SceneAsset } from "@/lib/services/types";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";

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
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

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

  // Upload types configuration with endpoints for each type
  const uploadTypes = useMemo<Partial<Record<FileType, UploadTypeConfig>>>(
    () => ({
      video: {
        label: "Video",
        endpoints: {
          direct: `/api/workspaces/${workspaceId}/scenes/${sceneId}/assets/upload`,
          multipart: {
            initiate: `/api/workspaces/${workspaceId}/scenes/${sceneId}/assets/upload/initiate`,
            part: `/api/workspaces/${workspaceId}/scenes/${sceneId}/assets/upload/part`,
            complete: `/api/workspaces/${workspaceId}/scenes/${sceneId}/assets/upload/complete`,
          },
        },
      },
      image: {
        label: "Image",
        endpoints: {
          direct: `/api/workspaces/${workspaceId}/scenes/${sceneId}/assets/upload`,
        },
      },
      audio: {
        label: "Audio",
        endpoints: {
          direct: `/api/workspaces/${workspaceId}/scenes/${sceneId}/assets/upload`,
        },
      },
    }),
    [workspaceId, sceneId]
  );

  useEffect(() => {
    load();
  }, [load]);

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
          <Button
            onClick={() => setIsUploadModalOpen(true)}
            className="flex items-center gap-2"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
            Upload Asset
          </Button>
        </div>
        <div className="text-xs text-muted-foreground mt-2">
          Generation is disabled in Scene 0.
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
              No {t} yet. Click &quot;Upload Asset&quot; to add {t}.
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
                      <video src={a.url} className="w-full rounded" controls preload="metadata" />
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

      {/* Asset Upload Modal */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        types={uploadTypes}
        onUploadSuccess={load}
        title="Upload Asset"
        description="Upload an intro video, branding images, or background audio to Scene 0. These assets are used for your film's intro section."
        infoBox={{
          icon: "🎬",
          title: "Scene 0 Assets:",
          text: "These assets are used for your film's intro section and won't appear in the regular video feed.",
          color: "amber",
        }}
      />
    </div>
  );
}
