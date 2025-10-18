"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getModelConfig, VideoTask } from "@/lib/services/types";
import { AlertCircle, Clock, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

interface PendingVideosProps {
  tasks: VideoTask[];
  completedIds: string[];
  failedIds: string[];
}

/**
 * Display videos currently being generated with real-time status
 */
export function PendingVideos({
  tasks,
  completedIds,
  failedIds,
}: PendingVideosProps) {
  // Filter out completed and failed tasks
  const activeTasks = tasks.filter(
    (task) =>
      task.status === "pending" ||
      (task.status === "processing" && !completedIds.includes(task.id))
  );

  if (activeTasks.length === 0) {
    return null;
  }

  return (
    <Card className="shadow-lg border-blue-200 dark:border-blue-800 bg-gradient-to-br from-blue-50 to-white dark:from-blue-950/30 dark:to-slate-900">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Generating Videos ({activeTasks.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {activeTasks.map((task) => (
          <PendingVideoCard key={task.id} task={task} />
        ))}
      </CardContent>
    </Card>
  );
}

interface PendingVideoCardProps {
  task: VideoTask;
}

function PendingVideoCard({ task }: PendingVideoCardProps) {
  // Log the full task object to see what data we're receiving
  console.log(`📦 [Task ${task.id}] Received task:`, {
    id: task.id,
    created_at: task.created_at,
    created_at_type: typeof task.created_at,
    status: task.status,
    prompt: task.prompt?.substring(0, 30),
  });

  // Use current time as state to force updates every second
  const [currentTime, setCurrentTime] = useState(Date.now());

  // Update current time every second
  useEffect(() => {
    console.log(
      `🔧 [Task ${task.id}] Mounting timer. Created at: ${task.created_at}`
    );

    const interval = setInterval(() => {
      const now = Date.now();
      console.log(`⏰ [Task ${task.id}] Timer tick at ${now}`);
      setCurrentTime(now);
    }, 1000);

    return () => {
      console.log(`🗑️ [Task ${task.id}] Unmounting timer`);
      clearInterval(interval);
    };
  }, [task.id, task.created_at]);

  // Calculate elapsed time based on current time
  const calculateElapsedTime = () => {
    if (!task.created_at || typeof task.created_at !== "number") {
      console.error(
        `❌ [Task ${task.id}] Invalid created_at:`,
        task.created_at
      );
      return 0;
    }
    const elapsed = Math.floor((currentTime - task.created_at) / 1000);
    return elapsed >= 0 ? elapsed : 0;
  };

  const elapsedTime = calculateElapsedTime();

  // Format elapsed time as MM:SS
  const formatTime = (seconds: number): string => {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return "0:00";
    }
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Get model info
  const modelConfig = getModelConfig(task.model as any);
  const modelName = modelConfig?.name || task.model;
  const modelBadge = modelConfig?.badge || "🎬";

  // Calculate fake progress (just for UX, not actual progress)
  // Assumes videos take ~2-5 minutes on average
  const fakeProgress = Math.min(
    90,
    Number.isFinite(elapsedTime) ? Math.floor((elapsedTime / 180) * 100) : 0
  );

  // Debug logging
  console.log(
    `📊 [Task ${
      task.id
    }] Rendering - CurrentTime: ${currentTime}, Elapsed: ${elapsedTime}s, Progress: ${fakeProgress}%, Display: ${formatTime(
      elapsedTime
    )}`
  );

  return (
    <div className="p-4 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-lg">{modelBadge}</span>
            <span className="text-sm font-medium text-muted-foreground">
              {modelName}
            </span>
            <span className="text-xs text-muted-foreground">
              • {task.resolution} • {task.duration}s
            </span>
            {task.image_count && task.image_count > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                🖼️ {task.image_count}{" "}
                {task.image_count === 1 ? "image" : "images"}
              </span>
            )}
          </div>
          <p className="text-sm font-medium line-clamp-2">{task.prompt}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
          <Clock className="h-3 w-3" />
          <span>{formatTime(elapsedTime)}</span>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            {task.status === "pending" ? "Queued..." : "Processing..."}
          </span>
          <span className="font-medium">{fakeProgress}%</span>
        </div>
        <Progress value={fakeProgress} className="h-1.5" />
      </div>

      {task.status === "failed" && (
        <div className="flex items-center gap-2 p-2 bg-red-50 dark:bg-red-950/30 rounded text-xs text-red-600 dark:text-red-400">
          <AlertCircle className="h-3 w-3 shrink-0" />
          <span>{task.error_message || "Generation failed"}</span>
        </div>
      )}
    </div>
  );
}
