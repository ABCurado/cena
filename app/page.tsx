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
import { useEffect, useMemo, useState } from "react";

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [selectedModel, setSelectedModel] = useState<VideoModel>("vidu-q3");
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

  // Compute prompt length and model limit
  const promptLimit = useMemo(() => {
    const config = AVAILABLE_MODELS.find((m) => m.id === selectedModel);
    const maxLength = config?.maxPromptLength;
    return {
      length: prompt.trim().length,
      maxLength,
      isOver: maxLength != null && prompt.trim().length > maxLength,
    };
  }, [prompt, selectedModel]);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast({
        title: "Error",
        description: "Please enter a video prompt",
        variant: "destructive",
      });
      return;
    }

    if (promptLimit.isOver) {
      toast({
        title: "Prompt too long",
        description: `${promptLimit.length} / ${promptLimit.maxLength} characters. Please shorten your prompt.`,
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
        const errorData = (await response.json()) as { error?: string };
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
    <main className="min-h-screen bg-background bg-noise">
      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Main Card */}
          <Card className="shadow-warm-lg">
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
                        // Reset audio based on model capabilities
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
                              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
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
                      variant="outline"
                      size="sm"
                      onClick={handleFeelingLucky}
                      disabled={isGeneratingPrompt || isSubmitting}
                      className="h-8 text-xs border-dashed hover:border-primary hover:text-primary"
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
                    className={`min-h-[120px] resize-none ${
                      promptLimit.isOver ? "border-destructive focus-visible:ring-destructive" : ""
                    }`}
                    disabled={isSubmitting}
                  />
                  <div className="flex items-center justify-between">
                    {promptLimit.isOver && (
                      <p className="text-xs text-destructive">
                        Prompt exceeds {promptLimit.maxLength} character limit for this model
                      </p>
                    )}
                    {promptLimit.maxLength != null && (
                      <span
                        className={`text-xs tabular-nums ml-auto ${
                          promptLimit.isOver
                            ? "text-destructive font-medium"
                            : promptLimit.length > promptLimit.maxLength * 0.9
                              ? "text-yellow-600 dark:text-yellow-400"
                              : "text-muted-foreground"
                        }`}
                      >
                        {promptLimit.length} / {promptLimit.maxLength}
                      </span>
                    )}
                  </div>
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
                <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
                  <p className="text-sm text-muted-foreground">
                    Sign in to start creating videos
                  </p>
                </div>
              </SignedOut>

              <SignedIn>
                <Button
                  onClick={handleGenerate}
                  disabled={isSubmitting || promptLimit.isOver}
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
