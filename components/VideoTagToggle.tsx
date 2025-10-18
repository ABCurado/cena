"use client";

import { VideoTag } from "@/lib/services/types";
import { useState } from "react";

interface VideoTagToggleProps {
  videoId: number;
  currentTag: VideoTag;
  onTagUpdate?: (newTag: VideoTag) => void;
}

const TAG_OPTIONS = [
  {
    value: "selected" as const,
    emoji: "⭐",
    label: "Selected",
    color:
      "bg-purple-100 hover:bg-purple-200 text-purple-700 border-purple-300",
  },
  {
    value: "funny" as const,
    emoji: "🔥",
    label: "Funny",
    color:
      "bg-orange-100 hover:bg-orange-200 text-orange-700 border-orange-300",
  },
  {
    value: "best" as const,
    emoji: "🏆",
    label: "Best",
    color: "bg-amber-100 hover:bg-amber-200 text-amber-700 border-amber-300",
  },
] as const;

export function VideoTagToggle({
  videoId,
  currentTag,
  onTagUpdate,
}: VideoTagToggleProps) {
  const [tag, setTag] = useState<VideoTag>(currentTag);
  const [isLoading, setIsLoading] = useState(false);

  const handleToggle = async (clickedTag: "selected" | "funny" | "best") => {
    // Toggle logic: clicking same tag removes it, clicking different tag sets it
    const newTag = tag === clickedTag ? null : clickedTag;

    setIsLoading(true);

    try {
      const response = await fetch(`/api/video/${videoId}/tag`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag: newTag }),
      });

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (data.success) {
        setTag(newTag);
        onTagUpdate?.(newTag);
      } else {
        throw new Error(data.error || "Failed to update tag");
      }
    } catch (error) {
      console.error("Error updating tag:", error);
      // Revert on error (optimistic UI rollback)
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex gap-1">
      {TAG_OPTIONS.map((option) => {
        const isActive = tag === option.value;

        return (
          <button
            key={option.value}
            onClick={() => handleToggle(option.value)}
            disabled={isLoading}
            className={`
              px-2 py-1 rounded text-base font-medium border transition-all
              ${
                isActive
                  ? option.color + " ring-2 ring-offset-1 ring-current"
                  : "bg-secondary/50 hover:bg-secondary text-muted-foreground border-secondary"
              }
              ${isLoading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
            `}
            title={`${isActive ? "Remove" : "Mark as"} ${option.label}`}
          >
            <span>{option.emoji}</span>
          </button>
        );
      })}
    </div>
  );
}
