"use client";

import { VideoTag } from "@/lib/services/types";
import { useState } from "react";

interface VideoTagToggleProps {
  videoId: number;
  currentTag: VideoTag;
  tagCounts: {
    selected: number;
    funny: number;
    best: number;
    trash: number;
  };
  userVotedTags: string[];
  onTagUpdate?: (
    newTag: VideoTag,
    tagCounts: { selected: number; funny: number; best: number; trash: number },
    userVotedTags: string[]
  ) => void;
}

const TAG_OPTIONS = [
  {
    value: "selected" as const,
    emoji: "💎",
    label: "Good",
    color:
      "bg-emerald-100 hover:bg-emerald-200 text-emerald-700 border-emerald-300 dark:bg-emerald-900/30 dark:hover:bg-emerald-900/40 dark:text-emerald-400 dark:border-emerald-800",
  },
  {
    value: "funny" as const,
    emoji: "👀",
    label: "Interesting",
    color:
      "bg-blue-100 hover:bg-blue-200 text-blue-700 border-blue-300 dark:bg-blue-900/30 dark:hover:bg-blue-900/40 dark:text-blue-400 dark:border-blue-800",
  },
  {
    value: "best" as const,
    emoji: "😂",
    label: "Fun",
    color:
      "bg-amber-100 hover:bg-amber-200 text-amber-700 border-amber-300 dark:bg-amber-900/30 dark:hover:bg-amber-900/40 dark:text-amber-400 dark:border-amber-800",
  },
  {
    value: "trash" as const,
    emoji: "🗑️",
    label: "Trash",
    color:
      "bg-muted hover:bg-muted/80 text-muted-foreground border-border dark:bg-muted/30 dark:hover:bg-muted/50 dark:text-muted-foreground dark:border-border",
  },
] as const;

export function VideoTagToggle({
  videoId,
  currentTag,
  tagCounts,
  userVotedTags,
  onTagUpdate,
}: VideoTagToggleProps) {
  const [counts, setCounts] = useState(tagCounts);
  const [votedTags, setVotedTags] = useState<string[]>(userVotedTags);
  const [isLoading, setIsLoading] = useState(false);

  const handleToggle = async (
    clickedTag: "selected" | "funny" | "best" | "trash"
  ) => {
    // Optimistic update
    const wasVoted = votedTags.includes(clickedTag);
    const newVotedTags = wasVoted
      ? votedTags.filter((t) => t !== clickedTag)
      : [...votedTags, clickedTag];
    const newCounts = {
      ...counts,
      [clickedTag]: wasVoted ? counts[clickedTag] - 1 : counts[clickedTag] + 1,
    };

    setVotedTags(newVotedTags);
    setCounts(newCounts);
    onTagUpdate?.(currentTag, newCounts, newVotedTags);

    setIsLoading(true);

    try {
      const response = await fetch(`/api/video/${videoId}/tag`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag: clickedTag }),
      });

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
        data?: {
          tag: string;
          userVoted: boolean;
          tagCounts: {
            selected: number;
            funny: number;
            best: number;
            trash: number;
          };
          userVotedTags: string[];
        };
      };

      if (data.success && data.data) {
        // Update with server response (in case of race conditions)
        setCounts(data.data.tagCounts);
        setVotedTags(data.data.userVotedTags);
        onTagUpdate?.(currentTag, data.data.tagCounts, data.data.userVotedTags);
      } else {
        throw new Error(data.error || "Failed to toggle tag vote");
      }
    } catch (error) {
      console.error("Error toggling tag vote:", error);
      // Rollback on error
      setVotedTags(votedTags);
      setCounts(counts);
      onTagUpdate?.(currentTag, counts, votedTags);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex gap-1">
      {TAG_OPTIONS.map((option) => {
        const isVoted = votedTags.includes(option.value);
        const count = counts[option.value];

        return (
          <button
            key={option.value}
            onClick={() => handleToggle(option.value)}
            disabled={isLoading}
            className={`
              flex items-center gap-1 px-2 py-1 rounded text-base font-medium border transition-all
              ${
                isVoted
                  ? option.color + " ring-2 ring-offset-1 ring-current"
                  : "bg-secondary/50 hover:bg-secondary text-muted-foreground border-secondary"
              }
              ${isLoading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
              hover:scale-105 active:scale-95
            `}
            title={`${isVoted ? "Remove vote for" : "Vote for"} ${option.label}`}
          >
            <span>{option.emoji}</span>
            {count > 0 && (
              <span className="text-xs font-semibold tabular-nums">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
