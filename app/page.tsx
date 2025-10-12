"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { VideoHistory } from "@/components/VideoHistory";
import { useToast } from "@/hooks/use-toast";
import {
  AVAILABLE_MODELS,
  VideoModel,
  getModelConfig,
} from "@/lib/services/types";
import { SignedIn, SignedOut } from "@clerk/nextjs";
import { Download, Loader2, UploadIcon, VideoIcon } from "lucide-react";
import { useState } from "react";

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [selectedModel, setSelectedModel] = useState<VideoModel>("vidu-q1");
  const [selectedResolution, setSelectedResolution] = useState<string>("1080p");
  const [selectedDuration, setSelectedDuration] = useState<number>(5);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [r2Key, setR2Key] = useState<string | null>(null);
  const { toast } = useToast();

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast({
        title: "Error",
        description: "Please enter a video prompt",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setProgress(0);
    setVideoUrl(null);
    setR2Key(null);

    try {
      // Simulate progress while generating
      const progressInterval = setInterval(() => {
        setProgress((prev) => Math.min(prev + 10, 90));
      }, 500);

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
        }),
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const errorData = (await response.json()) as { error?: string };
        throw new Error(errorData.error || "Failed to generate video");
      }

      const data = (await response.json()) as {
        success: boolean;
        data: { videoUrl: string; r2Key: string | null };
      };
      setProgress(100);
      setVideoUrl(data.data.videoUrl);
      setR2Key(data.data.r2Key);

      toast({
        title: "Success!",
        description: "Video generated and saved to Cloudflare R2",
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to generate video",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async () => {
    if (!videoUrl) return;

    try {
      const response = await fetch(videoUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `veo3-video-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Download started",
        description: "Your video is being downloaded",
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: "Could not download the video",
        variant: "destructive",
      });
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <div className="flex items-center justify-center gap-2">
              <VideoIcon className="h-12 w-12 text-primary" />
              <h1 className="text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-slate-600 dark:from-slate-100 dark:to-slate-400">
                Cena
              </h1>
            </div>
            <p className="text-xl text-muted-foreground">
              Generate stunning videos with AI and store them in Cloudflare R2
            </p>
            <SignedOut>
              <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  Sign in to start generating videos and save your creations!
                </p>
              </div>
            </SignedOut>
          </div>

          {/* Main Card */}
          <Card className="shadow-xl">
            <CardHeader>
              <CardTitle>Create Your Video</CardTitle>
              <CardDescription>
                Describe what you want to see and let AI bring it to life
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <SignedIn>
                <div className="space-y-2">
                  <label htmlFor="model" className="text-sm font-medium">
                    AI Model
                  </label>
                  <Select
                    value={selectedModel}
                    onValueChange={(value) => {
                      const newModel = value as VideoModel;
                      setSelectedModel(newModel);
                      const config = getModelConfig(newModel);
                      if (config) {
                        setSelectedResolution(config.resolution);
                        setSelectedDuration(config.duration);
                      }
                    }}
                    disabled={isGenerating}
                  >
                    <SelectTrigger id="model">
                      <SelectValue placeholder="Select a model" />
                    </SelectTrigger>
                    <SelectContent>
                      {AVAILABLE_MODELS.map((model) => (
                        <SelectItem key={model.id} value={model.id}>
                          <div className="flex items-center justify-between gap-3 w-full">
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
                            <span className="text-xs font-semibold text-green-600 dark:text-green-400">
                              ${model.price.toFixed(2)}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="resolution" className="text-sm font-medium">
                      Resolution
                    </label>
                    <Select
                      value={selectedResolution}
                      onValueChange={setSelectedResolution}
                      disabled={isGenerating}
                    >
                      <SelectTrigger id="resolution">
                        <SelectValue placeholder="Select resolution" />
                      </SelectTrigger>
                      <SelectContent>
                        {getModelConfig(selectedModel)?.resolutionOptions.map(
                          (res) => (
                            <SelectItem key={res} value={res}>
                              {res}
                            </SelectItem>
                          )
                        )}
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
                      disabled={isGenerating}
                    >
                      <SelectTrigger id="duration">
                        <SelectValue placeholder="Select duration" />
                      </SelectTrigger>
                      <SelectContent>
                        {getModelConfig(selectedModel)?.durationOptions.map(
                          (dur) => (
                            <SelectItem key={dur} value={dur.toString()}>
                              {dur}s
                            </SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-lg border">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">
                      Estimated Cost:
                    </span>
                    <span className="text-lg font-bold text-green-600 dark:text-green-400">
                      $
                      {getModelConfig(selectedModel)?.price.toFixed(2) ||
                        "0.00"}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <label htmlFor="prompt" className="text-sm font-medium">
                    Video Prompt
                  </label>
                  <Textarea
                    id="prompt"
                    placeholder="E.g., A serene sunset over a mountain landscape with birds flying..."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="min-h-[120px] resize-none"
                    disabled={isGenerating}
                  />
                </div>
              </SignedIn>
              <SignedOut>
                <div className="space-y-2">
                  <label htmlFor="prompt" className="text-sm font-medium">
                    Video Prompt
                  </label>
                  <Textarea
                    id="prompt"
                    placeholder="Sign in to start generating videos..."
                    className="min-h-[120px] resize-none"
                    disabled={true}
                  />
                </div>
                <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                  <p className="text-sm text-amber-700 dark:text-amber-300">
                    Please sign in to access the video generation feature.
                  </p>
                </div>
              </SignedOut>

              {isGenerating && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      Generating video...
                    </span>
                    <span className="font-medium">{progress}%</span>
                  </div>
                  <Progress value={progress} className="h-2" />
                </div>
              )}

              {videoUrl && (
                <div className="space-y-4">
                  {/* Video Player */}
                  <div className="rounded-lg overflow-hidden border bg-black">
                    <video
                      controls
                      className="w-full"
                      src={videoUrl}
                      preload="metadata"
                    >
                      Your browser does not support the video tag.
                    </video>
                  </div>

                  {/* Video Info */}
                  <div className="rounded-lg border bg-slate-50 dark:bg-slate-900 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-green-600 dark:text-green-400">
                      <UploadIcon className="h-4 w-4" />
                      Saved to Cloudflare R2
                    </div>
                    {r2Key && (
                      <p className="text-xs text-muted-foreground font-mono">
                        {r2Key}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <Button
                        onClick={handleDownload}
                        variant="outline"
                        size="sm"
                        className="flex-1"
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Download
                      </Button>
                      <Button
                        onClick={() => window.open(videoUrl, "_blank")}
                        variant="outline"
                        size="sm"
                        className="flex-1"
                      >
                        Open in New Tab
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <SignedIn>
                <Button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="w-full h-12 text-base"
                  size="lg"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Generating...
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
                  Sign in to Generate Video
                </Button>
              </SignedOut>
            </CardContent>
          </Card>

          {/* Video History */}
          <VideoHistory />
        </div>
      </div>
    </main>
  );
}
