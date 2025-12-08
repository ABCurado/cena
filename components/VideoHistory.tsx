"use client";

import { Card, CardContent } from "@/components/ui/card";
import { SortMode, SortToggle } from "@/components/SortToggle";
import { VideoTagToggle } from "@/components/VideoTagToggle";
import { useToast } from "@/hooks/use-toast";
import { getModelInfo, VideoModel, VideoTag } from "@/lib/services/types";
import { useUser } from "@clerk/nextjs";
import { Loader2, Trash2 } from "lucide-react";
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
  tagCounts: {
    selected: number;
    funny: number;
    best: number;
    trash: number;
  };
  userVotedTags: string[];
}

interface VideoHistoryProps {
  refreshTrigger?: number;
}

export function VideoHistory({ refreshTrigger }: VideoHistoryProps = {}) {
  const { user } = useUser();
  const { toast } = useToast();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const [deletingVideoId, setDeletingVideoId] = useState<number | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>("emoji");
  const observerTarget = useRef<HTMLDivElement>(null);
  const isSortingRef = useRef(false); // Track when sort mode is changing

  // Check if user is admin
  const isAdmin = user?.publicMetadata?.admin === true;

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;

    setLoading(true);
    try {
      // First load: 10 videos, subsequent loads: 30 videos
      const limit = offset === 0 ? 10 : 30;
      const response = await fetch(`/api/history?limit=${limit}&offset=${offset}&sortBy=${sortMode}`);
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
        setOffset((prev) => prev + (offset === 0 ? 10 : 30));
      }
    } catch (error) {
      console.error("Error loading history:", error);
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, offset, sortMode]);

  const refreshData = useCallback(async () => {
    if (loading) return;

    setLoading(true);
    // Reset pagination state
    setOffset(0);
    setHasMore(true);
    // Clear existing items
    setItems([]);
    
    try {
      // Load from the beginning
      const limit = 10;
      const response = await fetch(`/api/history?limit=${limit}&offset=0&sortBy=${sortMode}`);
      const data = (await response.json()) as {
        success: boolean;
        data: HistoryItem[];
        pagination: { limit: number; offset: number; hasMore: boolean };
      };

      if (data.success) {
        setItems(data.data);
        setHasMore(data.pagination.hasMore);
        setOffset(10);
      }
    } catch (error) {
      console.error("Error refreshing history:", error);
    } finally {
      setLoading(false);
    }
  }, [loading, sortMode]);

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        // Don't trigger during sort mode transitions
        if (isSortingRef.current) return;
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

  // Fetch total count on mount
  useEffect(() => {
    const fetchTotalCount = async () => {
      try {
        const response = await fetch("/api/history?count=true");
        const data = (await response.json()) as {
          success: boolean;
          count?: number;
        };
        if (data.success && typeof data.count === "number") {
          setTotalCount(data.count);
        }
      } catch (error) {
        console.error("Error fetching total count:", error);
      }
    };
    fetchTotalCount();
  }, []);

  // Load initial data
  useEffect(() => {
    loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh data when refreshTrigger changes (e.g., when a new video completes)
  useEffect(() => {
    if (refreshTrigger !== undefined && refreshTrigger > 0) {
      refreshData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger]);

  // Handle sort mode change - reset and reload directly
  const handleSortModeChange = useCallback(async (newMode: SortMode) => {
    if (newMode === sortMode || loading) return;
    
    // Block IntersectionObserver during sort transition
    isSortingRef.current = true;
    
    // Update sort mode state and mark as loading
    // DON'T clear items yet - this prevents layout shift that causes page reload
    setSortMode(newMode);
    setLoading(true);
    
    // Fetch directly with new sort mode (avoids closure issues)
    try {
      const response = await fetch(`/api/history?limit=10&offset=0&sortBy=${newMode}`);
      const data = (await response.json()) as {
        success: boolean;
        data: HistoryItem[];
        pagination: { limit: number; offset: number; hasMore: boolean };
      };

      if (data.success) {
        // Now replace items atomically - no layout shift
        setItems(data.data);
        setHasMore(data.pagination.hasMore);
        setOffset(10);
      }
    } catch (error) {
      console.error("Error loading history:", error);
    } finally {
      setLoading(false);
      // Re-enable IntersectionObserver after data is loaded
      isSortingRef.current = false;
    }
  }, [sortMode, loading]);

  // Re-sort data after tag change (without clearing items to avoid layout shift)
  const resortCurrentData = useCallback(async () => {
    if (loading) return;
    
    // Block IntersectionObserver during re-sort
    isSortingRef.current = true;
    setLoading(true);
    
    try {
      const response = await fetch(`/api/history?limit=10&offset=0&sortBy=${sortMode}`);
      const data = (await response.json()) as {
        success: boolean;
        data: HistoryItem[];
        pagination: { limit: number; offset: number; hasMore: boolean };
      };

      if (data.success) {
        // Replace items atomically - no layout shift
        setItems(data.data);
        setHasMore(data.pagination.hasMore);
        setOffset(10);
      }
    } catch (error) {
      console.error("Error re-sorting history:", error);
    } finally {
      setLoading(false);
      isSortingRef.current = false;
    }
  }, [loading, sortMode]);

  const handleDeleteVideo = async (videoId: number) => {
    if (
      !confirm(
        "Permanently delete this video? This action cannot be undone and will remove the video from all workspaces and storage."
      )
    ) {
      return;
    }

    setDeletingVideoId(videoId);
    try {
      const response = await fetch(`/api/videos/${videoId}`, {
        method: "DELETE",
      });

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to delete video");
      }

      // Remove video from local state
      setItems((prev) => prev.filter((v) => v.id !== videoId));

      toast({
        title: "Success",
        description: "Video deleted permanently",
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to delete video",
        variant: "destructive",
      });
    } finally {
      setDeletingVideoId(null);
    }
  };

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">
            Recent Generations
            {totalCount !== null && (
              <span className="text-lg font-normal text-muted-foreground ml-2">
                ({totalCount.toLocaleString()} videos)
              </span>
            )}
          </h2>
          {totalCount !== null && items.length > 0 && (
            <p className="text-sm text-muted-foreground mt-1">
              Showing {items.length} of {totalCount.toLocaleString()} videos
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <SortToggle value={sortMode} onChange={handleSortModeChange} />
          {totalCount === null && (
            <p className="text-sm text-muted-foreground">
              {items.length} video{items.length !== 1 ? "s" : ""}
            </p>
          )}
        </div>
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

                {/* Video Tags and Admin Delete */}
                <div className="flex items-center justify-between gap-2">
                  <VideoTagToggle
                    videoId={item.id}
                    currentTag={item.tag}
                    tagCounts={item.tagCounts}
                    userVotedTags={item.userVotedTags}
                    onTagUpdate={(newTag, tagCounts, userVotedTags) => {
                      // Update local state immediately
                      setItems((prev) =>
                        prev.map((i) =>
                          i.id === item.id
                            ? { ...i, tag: newTag, tagCounts, userVotedTags }
                            : i
                        )
                      );
                      // If in emoji sort mode, re-sort based on new tag counts
                      if (sortMode === "emoji") {
                        // Small delay to let the server persist the vote before refetching
                        setTimeout(() => {
                          resortCurrentData();
                        }, 300);
                      }
                    }}
                  />
                  {isAdmin && (
                    <button
                      onClick={() => handleDeleteVideo(item.id)}
                      disabled={deletingVideoId === item.id}
                      className="p-2 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                      title="Delete video permanently (Admin)"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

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
