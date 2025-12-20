"use client";

import { PendingVideos } from "@/components/PendingVideos";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { VideoHistory } from "@/components/VideoHistory";
import { usePendingVideos } from "@/hooks/use-pending-videos";
import { useToast } from "@/hooks/use-toast";
import {
  AVAILABLE_MODELS,
  VideoModel,
  getDefaultResolution,
  getModelConfig,
  hasNativeAudio,
  supportsAudioGeneration,
} from "@/lib/services/types";
import { SignedIn, SignedOut } from "@clerk/nextjs";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Sparkles,
  VideoIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [selectedModel, setSelectedModel] = useState<VideoModel>("vidu-q2");
  const [selectedResolution, setSelectedResolution] = useState<string>("1080p");
  const [selectedDuration, setSelectedDuration] = useState<number>(5);
  const [generateAudio, setGenerateAudio] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const [pendingTaskIds, setPendingTaskIds] = useState<string[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0); // For refreshing VideoHistory
  const { toast } = useToast();

  // Use pending videos hook for polling
  const { tasks, completedIds, failedIds } = usePendingVideos({
    taskIds: pendingTaskIds,
    onTaskComplete: () => {
      // Refresh video history when a task completes
      setRefreshTrigger((prev) => prev + 1);
    },
  });

  // Load active tasks on mount
  useEffect(() => {
    const loadActiveTasks = async () => {
      try {
        const response = await fetch("/api/user-tasks");
        if (response.ok) {
          const data = (await response.json()) as {
            success: boolean;
            tasks: Array<{ id: string }>;
          };
          const activeTaskIds = data.tasks.map((task) => task.id);
          setPendingTaskIds(activeTaskIds);
        }
      } catch (error) {
        console.error("Failed to load active tasks:", error);
      }
    };

    loadActiveTasks();
  }, []);

  // Remove completed/failed tasks from pending list
  useEffect(() => {
    if (completedIds.length > 0 || failedIds.length > 0) {
      setPendingTaskIds((prev) =>
        prev.filter(
          (id) => !completedIds.includes(id) && !failedIds.includes(id)
        )
      );
    }
  }, [completedIds, failedIds]);

  // Initialize duration, resolution, and audio from default model config on mount
  useEffect(() => {
    const config = getModelConfig(selectedModel);
    if (config) {
      setSelectedDuration(config.duration);
      setSelectedResolution(getDefaultResolution(config));
      // Set audio to false by default, or true if model has native audio
      setGenerateAudio(hasNativeAudio(selectedModel));
    }
  }, []); // Run only on mount

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast({
        title: "Error",
        description: "Please enter a video prompt",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      // Call video generation API with selected model, resolution, and duration
      const response = await fetch("/api/generate-video", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt,
          model: selectedModel,
          resolution: selectedResolution,
          duration: selectedDuration,
          generate_audio: generateAudio,
        }),
      });

      if (!response.ok) {
        const errorData = (await response.json()) as {
          error?: string;
          code?: string;
        };
        // Handle subscription required error
        if (errorData.code === "SUBSCRIPTION_REQUIRED") {
          toast({
            title: "Subscription Required",
            description: "Please subscribe to create videos",
            variant: "destructive",
          });
          // Redirect to pricing page
          window.location.href = "/pricing";
          return;
        }
        throw new Error(errorData.error || "Failed to start video generation");
      }

      const data = (await response.json()) as {
        success: boolean;
        taskId: string;
        status: string;
      };

      // Add task ID to pending list
      setPendingTaskIds((prev) => [...prev, data.taskId]);

      toast({
        title: "Video queued! 🎬",
        description:
          "Your video is being generated. You can continue creating more videos.",
        duration: 4000,
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to queue video",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFeelingLucky = async () => {
    setIsGeneratingPrompt(true);

    try {
      const response = await fetch("/api/generate-prompt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorData = (await response.json()) as { error?: string };
        throw new Error(errorData.error || "Failed to generate prompt");
      }

      const data = (await response.json()) as {
        success: boolean;
        prompt: string;
      };

      // Set the generated prompt
      setPrompt(data.prompt);

      toast({
        title: "Prompt generated! ✨",
        description: "Your AI-powered prompt is ready to use",
        duration: 3000,
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to generate prompt",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingPrompt(false);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto px-4 sm:px-6 py-8 sm:py-12 lg:py-16">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div className="text-center space-y-3 sm:space-y-4">
            <div className="flex items-center justify-center gap-2">
              <VideoIcon className="h-8 w-8 sm:h-10 sm:w-10 lg:h-12 lg:w-12 text-primary" />
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-slate-600 dark:from-slate-100 dark:to-slate-400">
                Cena
              </h1>
            </div>
            <p className="text-base sm:text-lg lg:text-xl text-muted-foreground">
              Create videos from text prompts using AI
            </p>
            <SignedOut>
              <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  Sign in to start creating videos
                </p>
              </div>
            </SignedOut>
          </div>

          {/* Main Card */}
          <Card className="shadow-xl">
            <CardHeader>
              <CardTitle>Generate Video</CardTitle>
              <CardDescription>
                Enter a text prompt to generate your video
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <SignedIn>
                <div className="space-y-2">
                  <label htmlFor="model" className="text-sm font-medium">
                    Model
                  </label>
                  <Select
                    value={selectedModel}
                    onValueChange={(value) => {
                      const newModel = value as VideoModel;
                      setSelectedModel(newModel);
                      const config = getModelConfig(newModel);
                      if (config) {
                        setSelectedDuration(config.duration);
                        setSelectedResolution(getDefaultResolution(config));
                        setGenerateAudio(hasNativeAudio(newModel));
                      }
                    }}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger id="model">
                      <SelectValue placeholder="Select a model" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Preferred Models</SelectLabel>
                        {AVAILABLE_MODELS.filter((m) => m.preferred).map(
                          (model) => (
                            <SelectItem key={model.id} value={model.id}>
                              <div className="flex items-center gap-2">
                                <span>{model.badge}</span>
                                <div>
                                  <span className="font-medium">
                                    {model.name}
                                  </span>
                                  <span className="text-xs text-muted-foreground ml-2">
                                    {model.resolution} • {model.duration}s
                                  </span>
                                </div>
                              </div>
                            </SelectItem>
                          )
                        )}
                      </SelectGroup>
                      <SelectSeparator />
                      <SelectGroup>
                        <SelectLabel>All Models</SelectLabel>
                        {AVAILABLE_MODELS.filter((m) => !m.preferred).map(
                          (model) => (
                            <SelectItem key={model.id} value={model.id}>
                              <div className="flex items-center gap-2">
                                <span>{model.badge}</span>
                                <div>
                                  <span className="font-medium">
                                    {model.name}
                                  </span>
                                  <span className="text-xs text-muted-foreground ml-2">
                                    {model.resolution} • {model.duration}s
                                  </span>
                                </div>
                              </div>
                            </SelectItem>
                          )
                        )}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                {/* Advanced Options Collapsible Section */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowAdvanced(!showAdvanced)}
                    className="flex items-center gap-2 text-sm font-medium hover:text-primary transition-colors"
                    disabled={isSubmitting}
                  >
                    {showAdvanced ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                    Advanced Options
                  </button>

                  {showAdvanced && (
                    <div className="space-y-4 pt-2 border-t">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label
                            htmlFor="resolution"
                            className="text-sm font-medium"
                          >
                            Resolution
                          </label>
                          <Select
                            value={selectedResolution}
                            onValueChange={setSelectedResolution}
                            disabled={
                              isSubmitting ||
                              (getModelConfig(selectedModel)?.resolutionOptions
                                .length ?? 0) <= 1
                            }
                          >
                            <SelectTrigger id="resolution">
                              <SelectValue placeholder="Select resolution" />
                            </SelectTrigger>
                            <SelectContent>
                              {getModelConfig(
                                selectedModel
                              )?.resolutionOptions.map((res) => (
                                <SelectItem key={res} value={res}>
                                  {res}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <label
                            htmlFor="duration"
                            className="text-sm font-medium"
                          >
                            Duration
                          </label>
                          <Select
                            value={selectedDuration.toString()}
                            onValueChange={(value) =>
                              setSelectedDuration(parseInt(value))
                            }
                            disabled={
                              isSubmitting ||
                              (getModelConfig(selectedModel)?.durationOptions
                                .length ?? 0) <= 1
                            }
                          >
                            <SelectTrigger id="duration">
                              <SelectValue placeholder="Select duration" />
                            </SelectTrigger>
                            <SelectContent>
                              {getModelConfig(
                                selectedModel
                              )?.durationOptions.map((dur) => (
                                <SelectItem key={dur} value={dur.toString()}>
                                  {dur}s
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* Audio Generation Toggle */}
                      {supportsAudioGeneration(selectedModel) && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              id="generateAudio"
                              checked={generateAudio}
                              onChange={(e) =>
                                setGenerateAudio(e.target.checked)
                              }
                              disabled={
                                isSubmitting || hasNativeAudio(selectedModel)
                              }
                              className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                            />
                            <label
                              htmlFor="generateAudio"
                              className="text-sm font-medium"
                            >
                              Generate Audio
                            </label>
                          </div>
                          {hasNativeAudio(selectedModel) && (
                            <p className="text-xs text-muted-foreground">
                              This model generates audio by default
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="prompt" className="text-sm font-medium">
                      Prompt
                    </label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleFeelingLucky}
                      disabled={isGeneratingPrompt || isSubmitting}
                      className="h-8 text-xs"
                    >
                      {isGeneratingPrompt ? (
                        <>
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-1 h-3 w-3" />
                          Feeling Lucky
                        </>
                      )}
                    </Button>
                  </div>
                  <Textarea
                    id="prompt"
                    placeholder="A cinematic cityscape at golden hour, with neon lights reflecting on wet streets..."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="min-h-[120px] resize-none"
                    disabled={isSubmitting}
                  />
                </div>
              </SignedIn>
              <SignedOut>
                <div className="space-y-2">
                  <label htmlFor="prompt" className="text-sm font-medium">
                    Prompt
                  </label>
                  <Textarea
                    id="prompt"
                    placeholder="Sign in to create videos..."
                    className="min-h-[120px] resize-none"
                    disabled={true}
                  />
                </div>
                <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                  <p className="text-sm text-amber-700 dark:text-amber-300">
                    Sign in to start creating videos
                  </p>
                </div>
              </SignedOut>

              <SignedIn>
                <Button
                  onClick={handleGenerate}
                  disabled={isSubmitting}
                  className="w-full h-12 text-base"
                  size="lg"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Queueing...
                    </>
                  ) : (
                    <>
                      <VideoIcon className="mr-2 h-5 w-5" />
                      Generate Video
                    </>
                  )}
                </Button>
              </SignedIn>
              <SignedOut>
                <Button
                  disabled={true}
                  className="w-full h-12 text-base"
                  size="lg"
                >
                  <VideoIcon className="mr-2 h-5 w-5" />
                  Sign in to Create
                </Button>
              </SignedOut>
            </CardContent>
          </Card>

          {/* Pending Videos */}
          <PendingVideos
            tasks={tasks}
            completedIds={completedIds}
            failedIds={failedIds}
          />

          {/* Video History */}
          <VideoHistory refreshTrigger={refreshTrigger} />
        </div>
      </div>
    </main>
  );
}
