"use client";

import { Card, CardContent } from "@/components/ui/card";
import { VideoTagToggle } from "@/components/VideoTagToggle";
import { useToast } from "@/hooks/use-toast";
import { getModelInfo, VideoRecord } from "@/lib/services/types";
import { Trash2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

interface WorkspaceVideoHistoryProps {
  videos: VideoRecord[];
  workspaceId: number;
  onTagChange?: () => void;
}

export function WorkspaceVideoHistory({
  videos,
  workspaceId,
  onTagChange,
}: WorkspaceVideoHistoryProps) {
  const { toast } = useToast();
  // Use local state to handle tag updates
  const [localVideos, setLocalVideos] = useState(videos);
  const [deletingVideoId, setDeletingVideoId] = useState<number | null>(null);

  // Sync local state with prop changes (when new videos are added)
  useEffect(() => {
    setLocalVideos(videos);
  }, [videos]);

  // Deduplicate videos by ID (safety measure)
  const uniqueVideos = localVideos.filter(
    (video, index, self) => self.findIndex((v) => v.id === video.id) === index
  );

  const handleDeleteVideo = async (videoId: number) => {
    if (
      !confirm(
        "Remove this video from the workspace? It will remain in the main feed."
      )
    ) {
      return;
    }

    setDeletingVideoId(videoId);
    try {
      const response = await fetch(
        `/api/workspaces/${workspaceId}/videos/${videoId}`,
        {
          method: "DELETE",
        }
      );

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to remove video");
      }

      // Remove video from local state
      setLocalVideos((prev) => prev.filter((v) => v.id !== videoId));

      toast({
        title: "Success",
        description: "Video removed from workspace",
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to remove video",
        variant: "destructive",
      });
    } finally {
      setDeletingVideoId(null);
    }
  };

  if (uniqueVideos.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>No videos in this workspace yet.</p>
        <p className="text-sm mt-2">
          Generate your first video to get started!
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {uniqueVideos.map((video) => {
        const modelInfo = getModelInfo(video.model as any);
        const isGood = (video.tagCounts?.selected || 0) > 0;

        return (
          <Card
            key={video.id}
            className={`overflow-hidden ${
              isGood ? "ring-2 ring-emerald-500 ring-offset-1" : ""
            }`}
          >
            <CardContent className="p-0">
              <div className="relative aspect-video bg-black">
                <video
                  src={video.video_url}
                  controls
                  className="w-full h-full"
                  playsInline
                  preload="metadata"
                />
                {isGood && (
                  <div className="absolute top-2 left-2 bg-emerald-500 text-white px-2 py-1 rounded text-lg">
                    <span>💎</span>
                  </div>
                )}
              </div>
              <div className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {video.user_avatar && (
                      <Image
                        src={video.user_avatar}
                        alt={video.username}
                        width={24}
                        height={24}
                        className="w-6 h-6 rounded-full"
                      />
                    )}
                    <span className="text-sm font-medium truncate">
                      {video.username}
                    </span>
                  </div>
                  {video.model === "uploaded" ? (
                    <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-900 text-blue-900 dark:text-blue-100 px-2 py-1 rounded text-xs shrink-0">
                      📤 Uploaded
                    </span>
                  ) : (
                    modelInfo && (
                      <span className="text-xs bg-secondary px-2 py-1 rounded shrink-0">
                        {modelInfo.badge} {modelInfo.name}
                      </span>
                    )
                  )}
                </div>

                {/* Video Tags and Delete Button */}
                <div className="flex items-center justify-between gap-2">
                  <VideoTagToggle
                    videoId={video.id}
                    currentTag={video.tag}
                    tagCounts={video.tagCounts}
                    userVotedTags={video.userVotedTags}
                    onTagUpdate={(newTag, tagCounts, userVotedTags) => {
                      setLocalVideos((prev) =>
                        prev.map((v) =>
                          v.id === video.id
                            ? { ...v, tag: newTag, tagCounts, userVotedTags }
                            : v
                        )
                      );
                      // Ask parent to refresh workspace so scene ordering reflects new votes
                      onTagChange?.();
                    }}
                  />
                  <button
                    onClick={() => handleDeleteVideo(video.id)}
                    disabled={deletingVideoId === video.id}
                    className="p-2 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                    title="Remove from workspace"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="max-h-[4.5rem] overflow-y-auto">
                  <p className="text-sm text-muted-foreground select-text whitespace-pre-wrap">
                    {video.prompt}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {new Date(video.created_at).toLocaleDateString()}
                </p>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
