"use client";

import { ImageLibrary } from "@/components/ImageLibrary";
import { PromptTemplateList } from "@/components/PromptTemplateList";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { WorkspaceVideoHistory } from "@/components/WorkspaceVideoHistory";
import { useToast } from "@/hooks/use-toast";
import {
  AVAILABLE_MODELS,
  PromptTemplate,
  VideoModel,
  WorkspaceWithDetails,
} from "@/lib/services/types";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

export default function WorkspaceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = parseInt(params.id as string);
  const { toast } = useToast();

  const [workspace, setWorkspace] = useState<WorkspaceWithDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);

  // Form state
  const [templatePrompt, setTemplatePrompt] = useState(""); // Editable prompt from templates
  const [customPrompt, setCustomPrompt] = useState(""); // User's custom prompt
  const [selectedModel, setSelectedModel] = useState<VideoModel>("vidu-q1");
  const [selectedImages, setSelectedImages] = useState<number[]>([]);
  const [selectedTemplates, setSelectedTemplates] = useState<PromptTemplate[]>(
    []
  );

  const fetchWorkspace = useCallback(async () => {
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}`);
      const data = (await response.json()) as {
        success: boolean;
        data?: WorkspaceWithDetails;
        error?: string;
      };

      if (data.success && data.data) {
        setWorkspace(data.data);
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
  }, [workspaceId, toast]);

  useEffect(() => {
    fetchWorkspace();
  }, [fetchWorkspace]);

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
    if (selectedImages.includes(imageId)) {
      setSelectedImages(selectedImages.filter((id) => id !== imageId));
    } else {
      setSelectedImages([...selectedImages, imageId]);
    }
  };

  const handleGenerateVideo = async () => {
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

    setIsGenerating(true);
    setProgress(0);

    // Simulate progress
    const progressInterval = setInterval(() => {
      setProgress((prev) => Math.min(prev + 1, 90));
    }, 1000);

    try {
      const modelConfig = AVAILABLE_MODELS.find((m) => m.id === selectedModel);

      const response = await fetch("/api/generate-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: fullPrompt,
          model: selectedModel,
          resolution: modelConfig?.resolution,
          duration: modelConfig?.duration,
          workspace_id: workspaceId,
          image_ids: selectedImages.length > 0 ? selectedImages : undefined,
        }),
      });

      clearInterval(progressInterval);
      setProgress(100);

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to generate video");
      }

      toast({
        title: "Success",
        description: "Video generated successfully!",
      });

      // Clear form
      setTemplatePrompt("");
      setCustomPrompt("");
      setSelectedTemplates([]);
      setSelectedImages([]);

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
        <p className="text-center text-muted-foreground">
          Loading workspace...
        </p>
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

  return (
    <div className="container mx-auto py-8 px-4">
      {/* Header */}
      <div className="mb-8">
        <Button
          variant="ghost"
          onClick={() => router.push("/workspaces")}
          className="mb-4"
        >
          ← Back to Workspaces
        </Button>
        <h1 className="text-4xl font-bold mb-2">{workspace.name}</h1>
        {workspace.description && (
          <p className="text-muted-foreground">{workspace.description}</p>
        )}
      </div>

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
            />
          </Card>
        </div>

        {/* Right Content - 2 columns on lg+ */}
        <div className="lg:col-span-2 space-y-8">
          {/* Video Generation Form */}
          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-6">Generate Video</h2>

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
                className="bg-secondary/20"
              />
            </div>

            {/* Custom Prompt */}
            <div className="mb-4">
              <label
                htmlFor="customPrompt"
                className="text-sm font-medium mb-2 block"
              >
                Your Custom Prompt
              </label>
              <Textarea
                id="customPrompt"
                placeholder="Add your own details..."
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                rows={3}
                disabled={isGenerating}
              />
            </div>

            {/* Model Selection */}
            <div className="mb-4">
              <label htmlFor="model" className="text-sm font-medium mb-2 block">
                AI Model
              </label>
              <Select
                value={selectedModel}
                onValueChange={(value) => setSelectedModel(value as VideoModel)}
                disabled={isGenerating}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_MODELS.map((model) => (
                    <SelectItem key={model.id} value={model.id}>
                      {model.badge} {model.name} - ${model.price}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {modelConfig && (
                <p className="text-xs text-muted-foreground mt-2">
                  {modelConfig.description} • {modelConfig.resolution} •{" "}
                  {modelConfig.duration}s
                </p>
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
                  <p className="text-xs text-purple-700 dark:text-purple-300">
                    {selectedImages.length}{" "}
                    {selectedImages.length === 1 ? "image" : "images"} selected
                    as first frame
                  </p>
                </div>
              </div>
            )}

            {/* Generate Button */}
            <Button
              onClick={handleGenerateVideo}
              disabled={isGenerating || (!templatePrompt && !customPrompt)}
              className="w-full"
              size="lg"
            >
              {isGenerating ? "Generating..." : "Generate Video"}
            </Button>
          </Card>

          {/* Recent Videos */}
          <div>
            <h2 className="text-2xl font-bold mb-6">Recent Videos</h2>
            <WorkspaceVideoHistory videos={workspace.videos} />
          </div>
        </div>
      </div>
    </div>
  );
}
