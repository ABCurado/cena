"use client";

import { ImageLibrary } from "@/components/ImageLibrary";
import { PromptTemplateList } from "@/components/PromptTemplateList";
import { SceneSelector } from "@/components/SceneSelector";
import { SceneZeroAssets } from "@/components/SceneZeroAssets";
import { SortMode, SortToggle } from "@/components/SortToggle";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
import { UploadModal, FileType, UploadTypeConfig } from "@/components/UploadModal";
import { WorkspaceVideoHistory } from "@/components/WorkspaceVideoHistory";
import { useToast } from "@/hooks/use-toast";
import {
  AVAILABLE_MODELS,
  ImagePurpose,
  PromptTemplate,
  supportsFrameImages,
  supportsAudioGeneration,
  supportsStyleReferences,
  hasNativeAudio,
  VideoModel,
  WorkspaceWithDetails,
  getDefaultResolution,
} from "@/lib/services/types";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

export default function WorkspaceDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const workspaceId = Number(params?.id ?? NaN);
  const { toast } = useToast();

  const [workspace, setWorkspace] = useState<WorkspaceWithDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentSceneId, setCurrentSceneId] = useState<number | null>(null);

  // Form state
  const [templatePrompt, setTemplatePrompt] = useState(""); // Editable prompt from templates
  const [customPrompt, setCustomPrompt] = useState(""); // User's custom prompt
  const [selectedModel, setSelectedModel] = useState<VideoModel>("vidu-q3");
  const [selectedResolution, setSelectedResolution] = useState<string>("1080p");
  const [selectedDuration, setSelectedDuration] = useState<number>(8);
  const [generateAudio, setGenerateAudio] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [generationCount, setGenerationCount] = useState<number>(1);
  const [imagePurposes, setImagePurposes] = useState<Map<number, ImagePurpose>>(
    new Map()
  );
  const [selectedTemplates, setSelectedTemplates] = useState<PromptTemplate[]>(
    []
  );

  // Video upload modal state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  // Video sort mode
  const [videoSortMode, setVideoSortMode] = useState<SortMode>("emoji");

  // Derive selectedImages from imagePurposes for backwards compatibility
  const selectedImages = Array.from(imagePurposes.keys());

  const fetchWorkspace = useCallback(async () => {
    try {
      // Build URL with optional scene filter and sort mode
      const params = new URLSearchParams();
      if (currentSceneId) params.set("sceneId", currentSceneId.toString());
      params.set("sortBy", videoSortMode);
      
      const url = `/api/workspaces/${workspaceId}?${params.toString()}`;

      const response = await fetch(url);
      const data = (await response.json()) as {
        success: boolean;
        data?: WorkspaceWithDetails;
        error?: string;
      };

      if (data.success && data.data) {
        setWorkspace(data.data);

        // Auto-select first scene if none selected and scenes exist
        if (
          !currentSceneId &&
          data.data.scenes &&
          data.data.scenes.length > 0
        ) {
          setCurrentSceneId(data.data.scenes[0].id);
        }
      } else {
        throw new Error(data.error || "Failed to load workspace");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load workspace",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId, currentSceneId, videoSortMode, toast]);

  useEffect(() => {
    fetchWorkspace();
  }, [fetchWorkspace]);

  // Upload types configuration for the video modal
  const videoUploadTypes = useMemo<Partial<Record<FileType, UploadTypeConfig>> | null>(
    () =>
      currentSceneId
        ? {
            video: {
              endpoints: {
                direct: `/api/workspaces/${workspaceId}/scenes/${currentSceneId}/videos/upload`,
                multipart: {
                  initiate: `/api/workspaces/${workspaceId}/scenes/${currentSceneId}/videos/upload/initiate`,
                  part: `/api/workspaces/${workspaceId}/scenes/${currentSceneId}/videos/upload/part`,
                  complete: `/api/workspaces/${workspaceId}/scenes/${currentSceneId}/videos/upload/complete`,
                },
              },
            },
          }
        : null,
    [workspaceId, currentSceneId]
  );

  // Compute combined prompt length and model limit
  const promptLimit = useMemo(() => {
    const combined = [templatePrompt, customPrompt].filter(Boolean).join("\n").trim();
    const config = AVAILABLE_MODELS.find((m) => m.id === selectedModel);
    const maxLength = config?.maxPromptLength;
    return {
      length: combined.length,
      maxLength,
      isOver: maxLength != null && combined.length > maxLength,
    };
  }, [templatePrompt, customPrompt, selectedModel]);

  const handleTemplateSelect = (template: PromptTemplate) => {
    // Add template to selected list if not already selected
    if (!selectedTemplates.find((t) => t.id === template.id)) {
      setSelectedTemplates([...selectedTemplates, template]);
      // Append template text to template prompt with double newlines
      setTemplatePrompt((prev) =>
        prev ? `${prev}\n\n${template.text}` : template.text
      );
    }
  };

  const handleRemoveTemplate = (templateId: number) => {
    const template = selectedTemplates.find((t) => t.id === templateId);
    if (template) {
      setSelectedTemplates(
        selectedTemplates.filter((t) => t.id !== templateId)
      );
      // Remove template text from template prompt (including surrounding newlines)
      setTemplatePrompt((prev) =>
        prev.replace(template.text, "").replace(/\n+/g, "\n").trim()
      );
    }
  };

  const handleImageSelect = (imageId: number) => {
    setImagePurposes((prev) => {
      const newMap = new Map(prev);
      if (newMap.has(imageId)) {
        // Deselect image
        newMap.delete(imageId);
      } else {
        // Select image with default purpose (first-frame for Veo 3.1, otherwise first-frame)
        newMap.set(imageId, "first-frame");
      }
      return newMap;
    });
  };

  const handleImagePurposeChange = (imageId: number, purpose: ImagePurpose) => {
    setImagePurposes((prev) => {
      const newMap = new Map(prev);
      newMap.set(imageId, purpose);
      return newMap;
    });
  };

  const handleGenerateVideo = async () => {
    // Validate scene is selected
    if (!currentSceneId) {
      toast({
        title: "Error",
        description: "Please select a scene first",
        variant: "destructive",
      });
      return;
    }

    // Combine template and custom prompts with newlines
    const fullPrompt = [templatePrompt, customPrompt]
      .filter(Boolean)
      .join("\n")
      .trim();

    if (!fullPrompt) {
      toast({
        title: "Error",
        description:
          "Prompt is required (add templates or write a custom prompt)",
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

    // Validate image constraints based on model capabilities
    if (imagePurposes.size > 0) {
      const purposes = Array.from(imagePurposes.values());
      const firstFrameCount = purposes.filter(
        (p) => p === "first-frame"
      ).length;
      const lastFrameCount = purposes.filter((p) => p === "last-frame").length;
      const assetCount = purposes.filter((p) => p === "reference-asset").length;
      const styleCount = purposes.filter((p) => p === "reference-style").length;

      // Check frame image constraints (for models that support frame images)
      if (supportsFrameImages(selectedModel)) {
        if (firstFrameCount > 1) {
          toast({
            title: "Error",
            description: "Maximum 1 first frame image supported",
            variant: "destructive",
          });
          return;
        }

        if (lastFrameCount > 1) {
          toast({
            title: "Error",
            description: "Maximum 1 last frame image supported",
            variant: "destructive",
          });
          return;
        }
      }

      // Check reference image constraints
      if (assetCount > 3) {
        toast({
          title: "Error",
          description: "Maximum 3 asset reference images supported",
          variant: "destructive",
        });
        return;
      }

      if (styleCount > 0 && !supportsStyleReferences(selectedModel)) {
        toast({
          title: "Error",
          description: "This model does not support style reference images",
          variant: "destructive",
        });
        return;
      }

      if (styleCount > 1) {
        toast({
          title: "Error",
          description: "Maximum 1 style reference image supported",
          variant: "destructive",
        });
        return;
      }

      // Cannot mix asset and style references
      if (assetCount > 0 && styleCount > 0) {
        toast({
          title: "Error",
          description: "Cannot mix asset and style reference images",
          variant: "destructive",
        });
        return;
      }

      // Cannot mix frame images with reference images
      const hasFrameImages = firstFrameCount > 0 || lastFrameCount > 0;
      const hasReferenceImages = assetCount > 0 || styleCount > 0;
      if (hasFrameImages && hasReferenceImages) {
        toast({
          title: "Error",
          description: "Cannot mix frame images with reference images",
          variant: "destructive",
        });
        return;
      }
    }

    setIsGenerating(true);
    setProgress(0);

    // Simulate progress
    const progressInterval = setInterval(() => {
      setProgress((prev) => Math.min(prev + 1, 90));
    }, 1000);

    try {
      // Build image_inputs array from imagePurposes
      const image_inputs =
        imagePurposes.size > 0
          ? Array.from(imagePurposes.entries()).map(([imageId, purpose]) => ({
              imageId,
              purpose,
            }))
          : undefined;

      const response = await fetch("/api/generate-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: fullPrompt,
          model: selectedModel,
          resolution: selectedResolution,
          duration: selectedDuration,
          generate_audio: generateAudio,
          workspace_id: workspaceId,
          scene_id: currentSceneId,
          image_inputs,
          count: generationCount,
        }),
      });

      clearInterval(progressInterval);
      setProgress(100);

      const data = (await response.json()) as {
        success: boolean;
        taskIds?: string[];
        taskId?: string; // Backward compatibility
        count?: number;
        requestedCount?: number;
        partialSuccess?: boolean;
        message?: string;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to generate video");
      }

      const actualCount = data.count || (data.taskIds?.length || (data.taskId ? 1 : 0));
      const requestedCount = data.requestedCount || generationCount;

      // Show appropriate toast message
      if (data.partialSuccess) {
        toast({
          title: `${actualCount} of ${requestedCount} videos queued! 🎬`,
          description: data.message || `Created ${actualCount} generation(s) due to concurrent limit.`,
          duration: 5000,
        });
      } else {
        toast({
          title: actualCount > 1 ? `${actualCount} videos queued! 🎬` : "Success",
          description:
            actualCount > 1
              ? `Your ${actualCount} videos are being generated.`
              : "Your video is being generated. You can continue creating more videos.",
        });
      }

      // Refresh workspace to show new video
      await fetchWorkspace();
    } catch (error) {
      clearInterval(progressInterval);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to generate video",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
      setProgress(0);
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto py-8 px-4">
        {/* Skeleton header */}
        <div className="mb-8 animate-pulse">
          <div className="h-8 w-32 bg-muted rounded mb-4" />
          <div className="h-10 w-80 bg-muted rounded mb-2" />
          <div className="h-5 w-64 bg-muted rounded" />
        </div>

        {/* Skeleton scene tabs */}
        <div className="flex gap-2 mb-8 pb-3 border-b">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-9 w-24 bg-muted rounded-lg animate-pulse" />
          ))}
        </div>

        {/* Skeleton two-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-6">
            <div className="h-64 bg-muted rounded-lg animate-pulse" />
            <div className="h-48 bg-muted rounded-lg animate-pulse" />
          </div>
          <div className="lg:col-span-2 space-y-8">
            <div className="h-80 bg-muted rounded-lg animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="aspect-video bg-muted rounded-lg animate-pulse" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="container mx-auto py-8 px-4">
        <p className="text-center text-muted-foreground">Workspace not found</p>
        <div className="text-center mt-4">
          <Button onClick={() => router.push("/workspaces")}>
            Back to Workspaces
          </Button>
        </div>
      </div>
    );
  }

  const modelConfig = AVAILABLE_MODELS.find((m) => m.id === selectedModel);
  const currentScene = workspace.scenes.find((s) => s.id === currentSceneId);

  return (
    <div className="container mx-auto py-8 px-4">
      {/* Header */}
      <div className="mb-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/workspaces")}
          className="mb-3 -ml-2 text-muted-foreground"
        >
          ← Back to Workspaces
        </Button>
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-1">{workspace.name}</h1>
        {workspace.description && (
          <p className="text-sm text-muted-foreground">{workspace.description}</p>
        )}
      </div>

      {/* Scene Selector */}
      <SceneSelector
        workspaceId={workspaceId}
        scenes={workspace.scenes}
        currentSceneId={currentSceneId}
        onSceneSelect={(sceneId) => setCurrentSceneId(sceneId)}
        onScenesChange={fetchWorkspace}
      />

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Sidebar - 1 column on lg+ */}
        <div className="lg:col-span-1 space-y-6">
          <Card className="p-6">
            <PromptTemplateList
              workspaceId={workspaceId}
              templates={workspace.templates}
              onTemplateSelect={handleTemplateSelect}
              onTemplatesChange={fetchWorkspace}
            />
          </Card>

          <Card className="p-6">
            <ImageLibrary
              workspaceId={workspaceId}
              images={workspace.images}
              selectedImages={selectedImages}
              onImageSelect={handleImageSelect}
              onImagesChange={fetchWorkspace}
              selectedModel={selectedModel}
              imagePurposes={imagePurposes}
              onImagePurposeChange={handleImagePurposeChange}
            />
          </Card>
        </div>

        {/* Right Content - 2 columns on lg+ */}
        <div className="lg:col-span-2 space-y-8">
          {/* Scene 0 assets manager */}
          {currentScene && (currentScene as any).is_special === 1 ? (
            <Card className="p-6 border-dashed border-2">
              <div className="mb-6">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <span className="text-lg">📦</span> Assets (Scene 0)
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Upload intro video, branding images, or background audio.
                  Generation is disabled in Scene 0.
                </p>
              </div>
              <SceneZeroAssets
                workspaceId={workspaceId}
                sceneId={currentScene.id}
              />
            </Card>
          ) : (
            <>
              {/* Video Generation Form */}
              <Card className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold">Generate Video</h2>
                  {currentScene && (
                    <span className="text-sm text-muted-foreground">
                      📽️ Generating for: <strong>{currentScene.name}</strong>
                    </span>
                  )}
                </div>

                {/* Selected Templates */}
                {selectedTemplates.length > 0 && (
                  <div className="mb-4">
                    <label className="text-sm font-medium mb-2 block">
                      Active Templates
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {selectedTemplates.map((template) => (
                        <span
                          key={template.id}
                          className="inline-flex items-center gap-1 bg-secondary text-secondary-foreground px-3 py-1 rounded-full text-sm"
                        >
                          {template.name}
                          <button
                            onClick={() => handleRemoveTemplate(template.id)}
                            className="hover:text-destructive"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Template Prompt (from selected templates) */}
                <div className="mb-4">
                  <label
                    htmlFor="templatePrompt"
                    className="text-sm font-medium mb-2 block"
                  >
                    Prompt from Templates
                  </label>
                  <Textarea
                    id="templatePrompt"
                    placeholder="Select templates from the left sidebar..."
                    value={templatePrompt}
                    onChange={(e) => setTemplatePrompt(e.target.value)}
                    rows={4}
                    disabled={isGenerating}
                    className="bg-secondary/20 resize-none overflow-y-auto"
                  />
                </div>

                {/* Custom Prompt */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="customPrompt"
                      className="text-sm font-medium"
                    >
                      Your Custom Prompt
                    </label>
                    {promptLimit.maxLength != null && (
                      <span
                        className={`text-xs tabular-nums ${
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
                  <Textarea
                    id="customPrompt"
                    placeholder="Add your own details..."
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    rows={3}
                    disabled={isGenerating}
                    className={`resize-none overflow-y-auto ${
                      promptLimit.isOver ? "border-destructive focus-visible:ring-destructive" : ""
                    }`}
                  />
                  {promptLimit.isOver && (
                    <p className="text-xs text-destructive mt-1">
                      Prompt exceeds {promptLimit.maxLength} character limit for this model
                    </p>
                  )}
                </div>

                {/* Model Selection and Generation Count */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                  <div className="sm:col-span-2 space-y-2">
                    <label
                      htmlFor="model"
                      className="text-sm font-medium block"
                    >
                      AI Model
                    </label>
                    <Select
                      value={selectedModel}
                      onValueChange={(value) => {
                        const newModel = value as VideoModel;
                        setSelectedModel(newModel);
                        const config = AVAILABLE_MODELS.find((m) => m.id === newModel);
                        if (config) {
                          setSelectedDuration(config.duration);
                          setSelectedResolution(getDefaultResolution(config));
                          setGenerateAudio(hasNativeAudio(newModel));
                        }
                      }}
                      disabled={isGenerating}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectLabel>Preferred Models</SelectLabel>
                          {AVAILABLE_MODELS.filter((m) => m.preferred).map(
                            (model) => (
                              <SelectItem key={model.id} value={model.id}>
                                {model.badge} {model.name}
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
                                {model.badge} {model.name}
                              </SelectItem>
                            )
                          )}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    {modelConfig && (
                      <p className="text-xs text-muted-foreground">
                        {modelConfig.description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="generationCount"
                      className="text-sm font-medium block"
                    >
                      Generations
                    </label>
                    <Select
                      value={generationCount.toString()}
                      onValueChange={(value) =>
                        setGenerationCount(parseInt(value))
                      }
                      disabled={isGenerating}
                    >
                      <SelectTrigger id="generationCount" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 5].map((count) => (
                          <SelectItem key={count} value={count.toString()}>
                            {count}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Multiple variations
                    </p>
                  </div>
                </div>

                {/* Audio Toggle - compact checkbox for models that support audio */}
                {supportsAudioGeneration(selectedModel) && (
                  <div className="flex items-center gap-2 mb-4">
                    <input
                      type="checkbox"
                      id="generateAudioMain"
                      checked={generateAudio}
                      onChange={(e) => setGenerateAudio(e.target.checked)}
                      disabled={isGenerating || hasNativeAudio(selectedModel)}
                      className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                    />
                    <label htmlFor="generateAudioMain" className="text-sm cursor-pointer select-none">
                      🔊 {hasNativeAudio(selectedModel) ? "Audio (always on)" : "Generate with audio"}
                    </label>
                  </div>
                )}

                {/* Advanced Options Collapsible Section */}
                <div className="space-y-2 mb-4">
                  <button
                    type="button"
                    onClick={() => setShowAdvanced(!showAdvanced)}
                    className="flex items-center gap-2 text-sm font-medium hover:text-primary transition-colors"
                    disabled={isGenerating}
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
                          <label htmlFor="resolution" className="text-sm font-medium">
                            Resolution
                          </label>
                          <Select
                            value={selectedResolution}
                            onValueChange={setSelectedResolution}
                            disabled={
                              isGenerating ||
                              (modelConfig?.resolutionOptions.length ?? 0) <= 1
                            }
                          >
                            <SelectTrigger id="resolution">
                              <SelectValue placeholder="Select resolution" />
                            </SelectTrigger>
                            <SelectContent>
                              {modelConfig?.resolutionOptions.map((res) => (
                                <SelectItem key={res} value={res}>
                                  {res}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <label htmlFor="duration" className="text-sm font-medium">
                            Duration
                          </label>
                          <Select
                            value={selectedDuration.toString()}
                            onValueChange={(value) =>
                              setSelectedDuration(parseInt(value))
                            }
                            disabled={
                              isGenerating ||
                              (modelConfig?.durationOptions.length ?? 0) <= 1
                            }
                          >
                            <SelectTrigger id="duration">
                              <SelectValue placeholder="Select duration" />
                            </SelectTrigger>
                            <SelectContent>
                              {modelConfig?.durationOptions.map((dur) => (
                                <SelectItem key={dur} value={dur.toString()}>
                                  {dur}s
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Progress */}
                {isGenerating && (
                  <div className="mb-4">
                    <Progress value={progress} className="mb-2" />
                    <p className="text-sm text-muted-foreground text-center">
                      Generating video... {progress}%
                    </p>
                  </div>
                )}

                {/* Selected Images Indicator */}
                {selectedImages.length > 0 && (
                  <div className="flex items-center gap-2 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
                    <span className="text-2xl">🖼️</span>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-purple-900 dark:text-purple-100">
                        Image-to-Video Generation
                      </p>
                      {supportsFrameImages(selectedModel) ? (
                        <div className="text-xs text-purple-700 dark:text-purple-300">
                          {Array.from(imagePurposes.values()).filter(
                            (p) => p === "first-frame"
                          ).length > 0 &&
                            `${
                              Array.from(imagePurposes.values()).filter(
                                (p) => p === "first-frame"
                              ).length
                            } first frame`}
                          {Array.from(imagePurposes.values()).filter(
                            (p) => p === "last-frame"
                          ).length > 0 &&
                            `, ${
                              Array.from(imagePurposes.values()).filter(
                                (p) => p === "last-frame"
                              ).length
                            } last frame`}
                          {Array.from(imagePurposes.values()).filter(
                            (p) => p === "reference-asset"
                          ).length > 0 &&
                            `, ${
                              Array.from(imagePurposes.values()).filter(
                                (p) => p === "reference-asset"
                              ).length
                            } asset ref${
                              Array.from(imagePurposes.values()).filter(
                                (p) => p === "reference-asset"
                              ).length > 1
                                ? "s"
                                : ""
                            }`}
                          {Array.from(imagePurposes.values()).filter(
                            (p) => p === "reference-style"
                          ).length > 0 &&
                            `, ${
                              Array.from(imagePurposes.values()).filter(
                                (p) => p === "reference-style"
                              ).length
                            } style ref`}
                        </div>
                      ) : (
                        <p className="text-xs text-purple-700 dark:text-purple-300">
                          {selectedImages.length}{" "}
                          {selectedImages.length === 1 ? "image" : "images"}{" "}
                          selected as first frame
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Generate Button */}
                <Button
                  onClick={handleGenerateVideo}
                  disabled={
                    isGenerating ||
                    (!templatePrompt && !customPrompt) ||
                    !currentSceneId ||
                    promptLimit.isOver
                  }
                  className="w-full"
                  size="lg"
                >
                  {isGenerating ? "Generating..." : "Generate Video"}
                </Button>
              </Card>

              {/* Videos */}
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                  <h2 className="text-2xl font-bold">Videos</h2>
                  <div className="flex items-center gap-3">
                    <SortToggle value={videoSortMode} onChange={setVideoSortMode} />
                    <Button
                      onClick={() => setIsUploadModalOpen(true)}
                      variant="outline"
                      disabled={!currentSceneId}
                      className="flex items-center gap-2"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="17 8 12 3 7 8"></polyline>
                        <line x1="12" y1="3" x2="12" y2="15"></line>
                      </svg>
                      Upload Video
                    </Button>
                  </div>
                </div>
                <WorkspaceVideoHistory
                  videos={workspace.videos}
                  workspaceId={workspaceId}
                  onTagChange={fetchWorkspace}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Video Upload Modal */}
      {videoUploadTypes && (
        <UploadModal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          types={videoUploadTypes}
          onUploadSuccess={fetchWorkspace}
          description="Upload videos generated elsewhere to this scene. Files are private to your workspace."
          showNameField={false}
          infoBox={{
            icon: "ℹ️",
            title: "Note:",
            text: "Uploaded videos remain private to your workspace and won't appear on the public homepage feed.",
            color: "blue",
          }}
        />
      )}
    </div>
  );
}
