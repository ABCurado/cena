/**
 * Custom hook for managing pending video generation tasks
 * Handles polling, status updates, and completion notifications
 */

import { useToast } from "@/hooks/use-toast";
import { VideoTask } from "@/lib/services/types";
import { useCallback, useEffect, useRef, useState } from "react";

interface UsePendingVideosOptions {
  taskIds: string[];
  onTaskComplete?: (task: VideoTask) => void;
}

interface UsePendingVideosReturn {
  tasks: VideoTask[];
  completedIds: string[];
  failedIds: string[];
  isPolling: boolean;
  refreshTasks: () => Promise<void>;
}

export function usePendingVideos(
  options: UsePendingVideosOptions
): UsePendingVideosReturn {
  const { taskIds, onTaskComplete } = options;
  const { toast } = useToast();

  const [tasks, setTasks] = useState<VideoTask[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const [isPolling, setIsPolling] = useState(false);

  // Track which tasks we've already notified about
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const fetchTaskStatus = useCallback(
    async (taskId: string): Promise<VideoTask | null> => {
      try {
        const response = await fetch(`/api/video-status/${taskId}`);
        if (!response.ok) {
          if (response.status === 404) {
            console.warn(`Task ${taskId} not found`);
            return null;
          }
          throw new Error(
            `Failed to fetch task status: ${response.statusText}`
          );
        }

        const data = (await response.json()) as {
          success: boolean;
          task: VideoTask;
        };
        console.log(`[Polling] Task ${taskId} data:`, data.task);
        return data.task;
      } catch (error) {
        console.error(`Error fetching task ${taskId}:`, error);
        return null;
      }
    },
    []
  );

  const refreshTasks = useCallback(async () => {
    if (taskIds.length === 0) {
      setTasks([]);
      return;
    }

    setIsPolling(true);

    try {
      // Fetch all task statuses in parallel
      const taskPromises = taskIds.map(fetchTaskStatus);
      const fetchedTasks = await Promise.all(taskPromises);

      // Filter out null results (failed fetches)
      const validTasks = fetchedTasks.filter(
        (task): task is VideoTask => task !== null
      );

      // Update tasks while preserving object references for unchanged tasks
      setTasks((prevTasks) => {
        const newTasks = validTasks.map((newTask) => {
          const existingTask = prevTasks.find((t) => t.id === newTask.id);
          // If task hasn't changed meaningfully, keep the old reference
          if (
            existingTask &&
            existingTask.status === newTask.status &&
            existingTask.video_url === newTask.video_url &&
            existingTask.error_message === newTask.error_message
          ) {
            return existingTask;
          }
          return newTask;
        });
        return newTasks;
      });

      // Check for completed tasks
      for (const task of validTasks) {
        const alreadyNotified = notifiedIdsRef.current.has(task.id);

        if (task.status === "completed" && !alreadyNotified) {
          // Mark as completed
          setCompletedIds((prev) =>
            prev.includes(task.id) ? prev : [...prev, task.id]
          );

          // Show toast notification
          toast({
            title: "Video ready! 🎉",
            description: `"${task.prompt.slice(0, 60)}${
              task.prompt.length > 60 ? "..." : ""
            }"`,
            duration: 5000,
          });

          // Mark as notified
          notifiedIdsRef.current.add(task.id);

          // Call callback if provided
          if (onTaskComplete) {
            onTaskComplete(task);
          }
        } else if (task.status === "failed" && !alreadyNotified) {
          // Mark as failed
          setFailedIds((prev) =>
            prev.includes(task.id) ? prev : [...prev, task.id]
          );

          // Show error toast
          toast({
            title: "Video generation failed",
            description: task.error_message || "An unknown error occurred",
            variant: "destructive",
            duration: 7000,
          });

          // Mark as notified
          notifiedIdsRef.current.add(task.id);
        }
      }
    } catch (error) {
      console.error("Error refreshing tasks:", error);
    } finally {
      setIsPolling(false);
    }
  }, [taskIds, fetchTaskStatus, toast, onTaskComplete]);

  // Initial fetch when task IDs change
  useEffect(() => {
    refreshTasks();
  }, [taskIds.join(",")]); // Use join to avoid infinite loops

  // Polling interval
  useEffect(() => {
    if (taskIds.length === 0) {
      return;
    }

    // Poll every 3 seconds
    const interval = setInterval(() => {
      refreshTasks();
    }, 3000);

    return () => {
      clearInterval(interval);
    };
  }, [taskIds.join(","), refreshTasks]);

  return {
    tasks,
    completedIds,
    failedIds,
    isPolling,
    refreshTasks,
  };
}
