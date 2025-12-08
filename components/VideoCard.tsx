"use client";

import { Card, CardContent } from "@/components/ui/card";
import { VideoTagToggle } from "@/components/VideoTagToggle";
import { getModelInfo, VideoModel, VideoRecord, VideoTag } from "@/lib/services/types";
import { Trash2 } from "lucide-react";
import Image from "next/image";

interface VideoCardProps {
  video: VideoRecord;
  onTagUpdate?: (newTag: VideoTag, tagCounts: VideoRecord["tagCounts"], userVotedTags: string[]) => void;
  onDelete?: () => void;
  isDeleting?: boolean;
  deleteTitle?: string;
  showDeleteButton?: boolean;
  formatDate?: (timestamp: number) => string;
}

export function VideoCard({
  video,
  onTagUpdate,
  onDelete,
  isDeleting = false,
  deleteTitle = "Delete video",
  showDeleteButton = true,
  formatDate,
}: VideoCardProps) {
  const modelInfo = getModelInfo(video.model as VideoModel);
  const isGood = (video.tagCounts?.selected || 0) > 0;

  const defaultFormatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString();
  };

  const displayDate = formatDate ? formatDate(video.created_at) : defaultFormatDate(video.created_at);

  return (
    <Card
      className={`overflow-hidden ${
        isGood ? "ring-2 ring-emerald-500 ring-offset-1" : ""
      }`}
    >
      <CardContent className="p-0">
        {/* Video */}
        <div className="relative aspect-video bg-black">
          <video
            src={video.video_url}
            controls
            className="w-full h-full object-contain"
            playsInline
            preload="metadata"
          >
            Your browser does not support the video tag.
          </video>
          {isGood && (
            <div className="absolute top-2 left-2 bg-emerald-500 text-white px-2 py-1 rounded text-lg">
              <span>💎</span>
            </div>
          )}
        </div>

        {/* User Info & Prompt */}
        <div className="p-4 space-y-2">
          {/* User & Model */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              {video.user_avatar ? (
                <Image
                  src={video.user_avatar}
                  alt={video.username}
                  width={24}
                  height={24}
                  className="w-6 h-6 rounded-full"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-xs font-medium">
                  {video.username[0]?.toUpperCase() || "?"}
                </div>
              )}
              <div className="min-w-0">
                <span className="text-sm font-medium truncate block">
                  {video.username}
                </span>
                <p className="text-xs text-muted-foreground">
                  {displayDate}
                </p>
              </div>
            </div>
            {/* Audio & Model badges */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span 
                className="text-xs bg-secondary px-1.5 py-1 rounded" 
                title={video.has_audio === 1 ? "Has audio" : "No audio"}
              >
                {video.has_audio === 1 ? "🔊" : "🔇"}
              </span>
              {video.model === "uploaded" ? (
                <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-900 text-blue-900 dark:text-blue-100 px-2 py-1 rounded text-xs">
                  📤 Uploaded
                </span>
              ) : (
                modelInfo && (
                  <span className="text-xs bg-secondary px-2 py-1 rounded">
                    {modelInfo.badge} {modelInfo.name}
                  </span>
                )
              )}
            </div>
          </div>

          {/* Video Tags and Delete Button */}
          <div className="flex items-center justify-between gap-2">
            <VideoTagToggle
              videoId={video.id}
              currentTag={video.tag}
              tagCounts={video.tagCounts}
              userVotedTags={video.userVotedTags}
              onTagUpdate={onTagUpdate}
            />
            {showDeleteButton && onDelete && (
              <button
                onClick={onDelete}
                disabled={isDeleting}
                className="p-2 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                title={deleteTitle}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Prompt */}
          <div className="max-h-[4.5rem] overflow-y-auto">
            <p className="text-sm text-muted-foreground select-text whitespace-pre-wrap">
              {video.prompt}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

