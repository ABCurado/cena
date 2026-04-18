"use client";

import { Card, CardContent } from "@/components/ui/card";
import { VideoTagToggle } from "@/components/VideoTagToggle";
import { getModelConfig, VideoModel, VideoRecord, VideoTag } from "@/lib/services/types";
import { Play, Trash2 } from "lucide-react";
import Image from "next/image";
import { useCallback, useRef, useState } from "react";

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
  const modelInfo = getModelConfig(video.model as VideoModel);
  const isGood = (video.tagCounts?.selected || 0) > 0;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  const defaultFormatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString();
  };

  const displayDate = formatDate ? formatDate(video.created_at) : defaultFormatDate(video.created_at);

  const handlePlayClick = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play();
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  }, []);

  const handleVideoEnd = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
    // Preview on hover - start playing silently
    const vid = videoRef.current;
    if (vid && vid.paused && !isPlaying) {
      vid.muted = true;
      vid.play().catch(() => {});
    }
  }, [isPlaying]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    // Stop preview on mouse leave if not explicitly playing
    const vid = videoRef.current;
    if (vid && !isPlaying) {
      vid.pause();
      vid.currentTime = 0;
      vid.muted = false;
    }
  }, [isPlaying]);

  return (
    <Card
      className={`overflow-hidden transition-all duration-200 hover:shadow-warm-lg hover:-translate-y-0.5 ${
        isGood ? "ring-2 ring-emerald-500 ring-offset-1" : ""
      }`}
    >
      <CardContent className="p-0">
        {/* Video with hover preview */}
        <div
          className="relative aspect-video bg-black cursor-pointer group/video"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onClick={handlePlayClick}
        >
          <video
            ref={videoRef}
            src={video.video_url}
            className="w-full h-full object-contain"
            playsInline
            preload="metadata"
            onEnded={handleVideoEnd}
            onPause={() => setIsPlaying(false)}
          >
            Your browser does not support the video tag.
          </video>

          {/* Play button overlay - show when not playing */}
          {!isPlaying && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/10 opacity-0 group-hover/video:opacity-100 transition-opacity">
              <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center shadow-warm-lg">
                <Play className="h-5 w-5 text-foreground ml-0.5" />
              </div>
            </div>
          )}

          {/* Controls overlay when playing */}
          {isPlaying && (
            <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover/video:opacity-100 transition-opacity">
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const vid = videoRef.current;
                    if (vid) vid.muted = !vid.muted;
                  }}
                  className="text-white/80 hover:text-white text-xs"
                >
                  {videoRef.current?.muted ? "🔇" : "🔊"}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const vid = videoRef.current;
                    if (vid) {
                      if (vid.requestFullscreen) vid.requestFullscreen();
                    }
                  }}
                  className="text-white/80 hover:text-white text-xs"
                >
                  ⛶
                </button>
              </div>
            </div>
          )}

          {isGood && (
            <div className="absolute top-2 left-2 bg-emerald-500 text-white px-2 py-1 rounded text-lg">
              <span>💎</span>
            </div>
          )}

          {/* Model badge on video */}
          <div className="absolute top-2 right-2">
            {video.model === "uploaded" ? (
              <span className="inline-flex items-center gap-1 bg-black/60 backdrop-blur-sm text-white px-2 py-0.5 rounded text-xs">
                📤 Uploaded
              </span>
            ) : (
              modelInfo && (
                <span className="text-xs bg-black/60 backdrop-blur-sm text-white px-2 py-0.5 rounded">
                  {modelInfo.badge} {modelInfo.name}
                </span>
              )
            )}
          </div>
        </div>

        {/* Compact metadata */}
        <div className="p-3 space-y-2">
          {/* User info row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              {video.user_avatar ? (
                <Image
                  src={video.user_avatar}
                  alt={video.username}
                  width={20}
                  height={20}
                  className="w-5 h-5 rounded-full"
                />
              ) : (
                <div className="w-5 h-5 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-[10px] font-medium">
                  {video.username[0]?.toUpperCase() || "?"}
                </div>
              )}
              <span className="text-sm font-medium truncate">
                {video.username}
              </span>
              <span className="text-xs text-muted-foreground">
                {displayDate}
              </span>
            </div>
          </div>

          {/* Tags and actions row */}
          <div className="flex items-center justify-between gap-2">
            <VideoTagToggle
              videoId={video.id}
              currentTag={video.tag}
              tagCounts={video.tagCounts}
              userVotedTags={video.userVotedTags}
              onTagUpdate={onTagUpdate}
            />
            <div className="flex items-center gap-1">
              {showDeleteButton && onDelete && (
                <button
                  onClick={onDelete}
                  disabled={isDeleting}
                  className="p-1.5 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50 opacity-0 group-hover:opacity-100"
                  title={deleteTitle}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Prompt - expandable on click */}
          <div
            className="cursor-pointer"
            onClick={() => setShowPrompt(!showPrompt)}
          >
            <p className={`text-xs text-muted-foreground select-text whitespace-pre-wrap ${showPrompt ? "" : "line-clamp-2"}`}>
              {video.prompt}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

