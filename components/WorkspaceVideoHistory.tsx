"use client";

import { Card, CardContent } from "@/components/ui/card";
import { getModelInfo, VideoRecord } from "@/lib/services/types";

interface WorkspaceVideoHistoryProps {
  videos: VideoRecord[];
}

export function WorkspaceVideoHistory({ videos }: WorkspaceVideoHistoryProps) {
  // Deduplicate videos by ID (safety measure)
  const uniqueVideos = videos.filter(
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

        return (
          <Card key={video.id} className="overflow-hidden">
            <CardContent className="p-0">
              <div className="relative aspect-video bg-black">
                <video
                  src={video.video_url}
                  controls
                  className="w-full h-full"
                  playsInline
                />
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {video.user_avatar && (
                      <img
                        src={video.user_avatar}
                        alt={video.username}
                        className="w-6 h-6 rounded-full"
                      />
                    )}
                    <span className="text-sm font-medium truncate">
                      {video.username}
                    </span>
                  </div>
                  {modelInfo && (
                    <span className="text-xs bg-secondary px-2 py-1 rounded shrink-0">
                      {modelInfo.badge} {modelInfo.name}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {video.prompt}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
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
