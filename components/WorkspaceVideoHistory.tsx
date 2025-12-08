"use client";

import { VideoCard } from "@/components/VideoCard";
import { useToast } from "@/hooks/use-toast";
import { VideoRecord } from "@/lib/services/types";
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
      {uniqueVideos.map((video) => (
        <VideoCard
          key={video.id}
          video={video}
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
          onDelete={() => handleDeleteVideo(video.id)}
          isDeleting={deletingVideoId === video.id}
          deleteTitle="Remove from workspace"
        />
      ))}
    </div>
  );
}
