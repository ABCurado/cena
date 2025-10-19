"use client";

import { Card, CardContent } from "@/components/ui/card";
import { VideoTagToggle } from "@/components/VideoTagToggle";
import { getModelInfo, VideoModel, VideoTag } from "@/lib/services/types";
import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

interface HistoryItem {
  id: number;
  user_id: string;
  username: string;
  user_avatar: string | null;
  prompt: string;
  video_url: string;
  r2_key: string;
  model: VideoModel | "unknown";
  tag: VideoTag;
  created_at: number;
}

export function VideoHistory() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const observerTarget = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;

    setLoading(true);
    try {
      const response = await fetch(`/api/history?limit=30&offset=${offset}`);
      const data = (await response.json()) as {
        success: boolean;
        data: HistoryItem[];
        pagination: { limit: number; offset: number; hasMore: boolean };
      };

      if (data.success) {
        // Deduplicate by ID when appending new items
        setItems((prev) => {
          const combined = [...prev, ...data.data];
          return combined.filter(
            (item, index, self) =>
              self.findIndex((i) => i.id === item.id) === index
          );
        });
        setHasMore(data.pagination.hasMore);
        setOffset((prev) => prev + 30);
      }
    } catch (error) {
      console.error("Error loading history:", error);
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, offset]);

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          loadMore();
        }
      },
      { threshold: 0.1 }
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [hasMore, loading, loadMore]);

  // Load initial data
  useEffect(() => {
    loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Recent Generations</h2>
        <p className="text-sm text-muted-foreground">
          {items.length} video{items.length !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((item) => (
          <Card key={item.id} className="overflow-hidden">
            <CardContent className="p-0">
              {/* Video */}
              <div className="relative aspect-video bg-black">
                <video
                  controls
                  className="w-full h-full object-contain"
                  src={item.video_url}
                  preload="metadata"
                >
                  Your browser does not support the video tag.
                </video>
              </div>

              {/* User Info & Prompt */}
              <div className="p-4 space-y-3">
                {/* User & Model */}
                <div className="flex items-center gap-3">
                  {item.user_avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.user_avatar}
                      alt={item.username}
                      className="w-8 h-8 rounded-full"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-sm font-medium">
                      {item.username[0]?.toUpperCase() || "?"}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {item.username}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(item.created_at)}
                    </p>
                  </div>
                  {/* Model Badge */}
                  {item.model !== "unknown" &&
                    (() => {
                      const modelInfo = getModelInfo(item.model as VideoModel);
                      return modelInfo ? (
                        <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-primary/10 text-primary">
                          <span className="text-sm">{modelInfo.badge}</span>
                          <span className="text-xs font-medium">
                            {modelInfo.name}
                          </span>
                        </div>
                      ) : null;
                    })()}
                </div>

                {/* Video Tags */}
                <VideoTagToggle
                  videoId={item.id}
                  currentTag={item.tag}
                  onTagUpdate={(newTag) => {
                    setItems((prev) =>
                      prev.map((i) =>
                        i.id === item.id ? { ...i, tag: newTag } : i
                      )
                    );
                  }}
                />

                {/* Prompt */}
                <div className="max-h-[4.5rem] overflow-y-auto">
                  <p className="text-sm text-muted-foreground select-text whitespace-pre-wrap">
                    {item.prompt}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Loading indicator */}
      {loading && (
        <div className="flex justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}

      {/* Intersection observer target */}
      <div ref={observerTarget} className="h-4" />

      {/* No more items message */}
      {!hasMore && items.length > 0 && (
        <p className="text-center text-sm text-muted-foreground py-8">
          No more videos to load
        </p>
      )}

      {/* Empty state */}
      {!loading && items.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">
            No videos generated yet. Be the first to create one!
          </p>
        </div>
      )}
    </div>
  );
}
