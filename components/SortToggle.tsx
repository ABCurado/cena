"use client";

import { Button } from "@/components/ui/button";
import { ArrowUpDown, Clock, Sparkles } from "lucide-react";

export type SortMode = "time" | "emoji";

interface SortToggleProps {
  value: SortMode;
  onChange: (value: SortMode) => void;
  className?: string;
}

export function SortToggle({ value, onChange, className }: SortToggleProps) {
  return (
    <div className={`inline-flex items-center gap-2 ${className || ""}`}>
      <span className="text-xs text-muted-foreground flex items-center gap-1">
        <ArrowUpDown className="h-3 w-3" />
        <span className="hidden sm:inline">Sort:</span>
      </span>
      <div className="inline-flex items-center rounded-lg border p-1 bg-muted/50">
        <Button
          variant={value === "time" ? "secondary" : "ghost"}
          size="sm"
          onClick={() => onChange("time")}
          className="h-7 px-3 text-xs gap-1.5"
          title="Sort by most recent"
        >
          <Clock className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Recent</span>
        </Button>
        <Button
          variant={value === "emoji" ? "secondary" : "ghost"}
          size="sm"
          onClick={() => onChange("emoji")}
          className="h-7 px-3 text-xs gap-1.5"
          title="Sort by reactions"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Best</span>
        </Button>
      </div>
    </div>
  );
}

