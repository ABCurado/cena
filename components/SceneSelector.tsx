"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Input } from "@/components/ui/input";
import { Portal } from "@/components/ui/portal";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Scene } from "@/lib/services/types";
import { Reorder } from "framer-motion";
import { Check, MoreHorizontal, Pencil, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

interface SceneSelectorProps {
  workspaceId: number;
  scenes: Scene[];
  currentSceneId: number | null;
  onSceneSelect: (sceneId: number) => void;
  onScenesChange: () => void;
}

export function SceneSelector({
  workspaceId,
  scenes,
  currentSceneId,
  onSceneSelect,
  onScenesChange,
}: SceneSelectorProps) {
  const { toast } = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const [newSceneName, setNewSceneName] = useState("");
  const [editingSceneId, setEditingSceneId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionValue, setDescriptionValue] = useState("");
  const [orderedScenes, setOrderedScenes] = useState<Scene[]>(scenes);
  const [menuOpenId, setMenuOpenId] = useState<number | null>(null);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Scene | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  // keep local order in sync when `scenes` prop changes (e.g., server refresh)
  useEffect(() => {
    setOrderedScenes(scenes);
  }, [scenes]);

  const handleCreateScene = async () => {
    if (!newSceneName.trim()) {
      toast({
        title: "Error",
        description: "Scene name is required",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/scenes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newSceneName }),
      });

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to create scene");
      }

      toast({
        title: "Success",
        description: "Scene created successfully",
      });

      setNewSceneName("");
      setIsCreating(false);
      onScenesChange();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to create scene",
        variant: "destructive",
      });
    }
  };

  const handleRenameScene = async (sceneId: number) => {
    if (!editingName.trim()) {
      toast({
        title: "Error",
        description: "Scene name is required",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch(
        `/api/workspaces/${workspaceId}/scenes/${sceneId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: editingName }),
        }
      );

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to rename scene");
      }

      toast({
        title: "Success",
        description: "Scene renamed successfully",
      });

      setEditingSceneId(null);
      setEditingName("");
      onScenesChange();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to rename scene",
        variant: "destructive",
      });
    }
  };

  const handleDeleteScene = async (sceneId: number) => {
    try {
      const response = await fetch(
        `/api/workspaces/${workspaceId}/scenes/${sceneId}`,
        {
          method: "DELETE",
        }
      );

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to delete scene");
      }

      toast({
        title: "Success",
        description: "Scene deleted successfully",
      });

      // If we deleted the current scene, select the first available scene
      if (sceneId === currentSceneId && scenes.length > 1) {
        const nextScene = scenes.find((s) => s.id !== sceneId);
        if (nextScene) {
          onSceneSelect(nextScene.id);
        }
      }

      onScenesChange();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to delete scene",
        variant: "destructive",
      });
    }
  };

  const handleUpdateDescription = async () => {
    if (!currentSceneId) return;

    try {
      const response = await fetch(
        `/api/workspaces/${workspaceId}/scenes/${currentSceneId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description: descriptionValue }),
        }
      );

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to update description");
      }

      toast({
        title: "Success",
        description: "Scene description updated",
      });

      setEditingDescription(false);
      onScenesChange();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to update description",
        variant: "destructive",
      });
    }
  };

  const handleStartEditingDescription = () => {
    const currentScene = scenes.find((s) => s.id === currentSceneId);
    if (currentScene) {
      setDescriptionValue(currentScene.description || "");
      setEditingDescription(true);
    }
  };

  const handleCancelEditingDescription = () => {
    setEditingDescription(false);
    setDescriptionValue("");
  };

  // Persist reorder with debounce when order changes
  const originalIds = useMemo(
    () => scenes.map((s) => s.id).join(","),
    [scenes]
  );
  useEffect(() => {
    const currentIds = orderedScenes.map((s) => s.id).join(",");
    if (currentIds === originalIds) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/workspaces/${workspaceId}/scenes/reorder`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sceneIds: orderedScenes.map((s) => s.id) }),
          }
        );
        const data = (await res.json()) as { success: boolean; error?: string };
        if (!data.success)
          throw new Error(data.error || "Failed to reorder scenes");

        // Refresh scenes from server to sync with database
        onScenesChange();
      } catch (err) {
        toast({
          title: "Error",
          description:
            err instanceof Error ? err.message : "Failed to reorder scenes",
          variant: "destructive",
        });
        setOrderedScenes(scenes);
      }
    }, 300);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [orderedScenes, originalIds, scenes, toast, workspaceId, onScenesChange]);

  return (
    <div className="border-b mb-8">
      <ScrollArea className="w-full">
        <div className="relative z-10 flex items-center gap-2 pb-3">
          {/* Scene Tabs with drag-and-drop */}
          <Reorder.Group
            axis="x"
            values={orderedScenes}
            onReorder={(newOrder) => setOrderedScenes(newOrder as Scene[])}
            className="flex items-center gap-2"
          >
          {orderedScenes.map((scene) => (
            <Reorder.Item
              key={scene.id}
              value={scene}
              layout
              whileDrag={{ scale: 1.02 }}
              transition={{ type: "spring", stiffness: 500, damping: 40 }}
              className="flex items-center gap-1"
            >
              {editingSceneId === scene.id ? (
                <div className="flex items-center gap-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800">
                  <Input
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleRenameScene(scene.id);
                      } else if (e.key === "Escape") {
                        setEditingSceneId(null);
                        setEditingName("");
                      }
                    }}
                    className="h-6 w-32"
                    autoFocus
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0 hover:text-green-600 transition-colors"
                    onClick={() => handleRenameScene(scene.id)}
                    title="Confirm"
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0 hover:text-destructive transition-colors"
                    onClick={() => {
                      setEditingSceneId(null);
                      setEditingName("");
                    }}
                    title="Cancel"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="relative flex items-center gap-1 group">
                  <button
                    onClick={() => onSceneSelect(scene.id)}
                    className={`px-4 py-2 rounded-lg transition-colors whitespace-nowrap ${
                      currentSceneId === scene.id
                        ? "bg-primary text-primary-foreground font-medium"
                        : "bg-white dark:bg-slate-800 text-foreground border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
                    } ${
                      scene.is_special === 1 ? "ring-1 ring-yellow-400" : ""
                    }`}
                  >
                    {scene.name}
                    {scene.video_count !== undefined &&
                      scene.video_count > 0 && (
                        <span className="ml-2 text-xs opacity-70">
                          ({scene.video_count})
                        </span>
                      )}
                  </button>
                  {/* Compact menu */}
                  <div className="relative">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                      onClick={(e) => {
                        const rect = (
                          e.currentTarget as HTMLButtonElement
                        ).getBoundingClientRect();
                        setMenuPosition({
                          top: rect.bottom + 4,
                          left: rect.right - 144,
                        }); // 144 ~= menu width
                        setMenuOpenId((id) =>
                          id === scene.id ? null : scene.id
                        );
                      }}
                      aria-label="Scene actions"
                      title="Scene actions"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                    {menuOpenId === scene.id && menuPosition && (
                      <Portal>
                        <div
                          className="fixed z-[100] w-36 rounded-md border bg-popover shadow-md"
                          style={{
                            top: menuPosition.top,
                            left: menuPosition.left,
                          }}
                        >
                          {scene.is_special === 1 ? (
                            <div className="px-3 py-2 text-xs text-muted-foreground">
                              Scene 0 is locked
                            </div>
                          ) : (
                            <>
                              <button
                                className="w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center gap-2"
                                onClick={() => {
                                  setEditingSceneId(scene.id);
                                  setEditingName(scene.name);
                                  setMenuOpenId(null);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Rename
                              </button>
                              {scenes.length > 1 && (
                                <button
                                  className="w-full text-left px-3 py-2 text-sm text-muted-foreground hover:text-destructive hover:bg-accent flex items-center gap-2 transition-colors"
                                  onClick={() => {
                                    setDeleteTarget(scene);
                                    setMenuOpenId(null);
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Delete
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </Portal>
                    )}
                  </div>
                </div>
              )}
            </Reorder.Item>
          ))}
        </Reorder.Group>

        {/* Create Scene Button/Form */}
        {isCreating ? (
          <div className="flex items-center gap-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800">
            <Input
              value={newSceneName}
              onChange={(e) => setNewSceneName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleCreateScene();
                } else if (e.key === "Escape") {
                  setIsCreating(false);
                  setNewSceneName("");
                }
              }}
              placeholder="Scene name..."
              className="h-6 w-32"
              autoFocus
            />
            <Button
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0 hover:text-green-600 transition-colors"
              onClick={handleCreateScene}
              title="Create scene"
            >
              <Check className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0 hover:text-destructive transition-colors"
              onClick={() => {
                setIsCreating(false);
                setNewSceneName("");
              }}
              title="Cancel"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setIsCreating(true)}
            className="whitespace-nowrap border-2 border-dashed border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-transparent"
          >
            + New Scene
          </Button>
        )}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* Scene Description Section */}
      {currentSceneId && (
        <div className="mt-4 pb-4">
          {editingDescription ? (
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">
                Scene Description
              </label>
              <textarea
                value={descriptionValue}
                onChange={(e) => setDescriptionValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    handleCancelEditingDescription();
                  }
                }}
                placeholder="Add a description for this scene..."
                className="w-full px-3 py-2 text-sm border rounded-lg bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                rows={2}
                autoFocus
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={handleUpdateDescription}
                  className="h-7"
                >
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCancelEditingDescription}
                  className="h-7"
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div
              onClick={handleStartEditingDescription}
              className="cursor-pointer group/desc"
            >
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-medium text-foreground/70">
                  Scene Description
                </label>
                <span className="text-xs text-foreground/50 opacity-0 group-hover/desc:opacity-100 transition-opacity">
                  Click to edit
                </span>
              </div>
              <div className="text-sm text-foreground/80 px-3 py-2 rounded-lg bg-white/50 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 hover:bg-white/70 dark:hover:bg-slate-800/70 transition-colors min-h-[2.5rem] flex items-center">
                {scenes.find((s) => s.id === currentSceneId)?.description || (
                  <span className="italic text-foreground/50">
                    No description yet. Click to add one.
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <ConfirmDeleteDialog
        open={!!deleteTarget}
        title="Delete scene?"
        description="This will permanently delete the scene and all its videos. This action cannot be undone."
        nameToType={deleteTarget?.name || ""}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await handleDeleteScene(deleteTarget.id);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
