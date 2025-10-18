"use client";

import { Card, CardContent } from "@/components/ui/card";
import { VideoTagToggle } from "@/components/VideoTagToggle";
import { getModelInfo, VideoRecord } from "@/lib/services/types";
import Image from "next/image";
import { useEffect, useState } from "react";

interface WorkspaceVideoHistoryProps {
  videos: VideoRecord[];
}

export function WorkspaceVideoHistory({ videos }: WorkspaceVideoHistoryProps) {
  // Use local state to handle tag updates
  const [localVideos, setLocalVideos] = useState(videos);

  // Sync local state with prop changes (when new videos are added)
  useEffect(() => {
    setLocalVideos(videos);
  }, [videos]);

  // Deduplicate videos by ID (safety measure)
  const uniqueVideos = localVideos.filter(
    (video, index, self) => self.findIndex((v) => v.id === video.id) === index
  );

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
        const isSelected = video.tag === "selected";

        return (
          <Card
            key={video.id}
            className={`overflow-hidden ${
              isSelected ? "ring-2 ring-purple-500" : ""
            }`}
          >
            <CardContent className="p-0">
              <div className="relative aspect-video bg-black">
                <video
                  src={video.video_url}
                  controls
                  className="w-full h-full"
                  playsInline
                />
                {isSelected && (
                  <div className="absolute top-2 left-2 bg-purple-500 text-white px-2 py-1 rounded text-lg">
                    <span>⭐</span>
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

                {/* Video Tags */}
                <VideoTagToggle
                  videoId={video.id}
                  currentTag={video.tag}
                  onTagUpdate={(newTag) => {
                    setLocalVideos((prev) =>
                      prev.map((v) =>
                        v.id === video.id ? { ...v, tag: newTag } : v
                      )
                    );
                  }}
                />

                <p className="text-sm text-muted-foreground line-clamp-3">
                  {video.prompt}
                </p>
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
