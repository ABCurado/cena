"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

interface VideoUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId: number;
  sceneId: number | null;
  onUploadSuccess: () => void;
}

export function VideoUploadModal({
  isOpen,
  onClose,
  workspaceId,
  sceneId,
  onUploadSuccess,
}: VideoUploadModalProps) {
  const { toast } = useToast();
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [uploadDescription, setUploadDescription] = useState("");

  const handleVideoFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = ["video/mp4", "video/webm", "video/quicktime"];
    if (!validTypes.includes(file.type)) {
      toast({
        title: "Error",
        description: "Invalid file type. Please upload MP4, WebM, or MOV",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (100MB max)
    if (file.size > 100 * 1024 * 1024) {
      toast({
        title: "Error",
        description: "File too large (max 100MB)",
        variant: "destructive",
      });
      return;
    }

    setSelectedVideoFile(file);
  };

  const handleUploadVideo = async () => {
    if (!selectedVideoFile || !sceneId) {
      toast({
        title: "Error",
        description: "Please select a video and ensure a scene is selected",
        variant: "destructive",
      });
      return;
    }

    setUploadingVideo(true);

    try {
      const formData = new FormData();
      formData.append("video", selectedVideoFile);
      formData.append("description", uploadDescription || "Uploaded video");

      const response = await fetch(
        `/api/workspaces/${workspaceId}/scenes/${sceneId}/videos/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Upload failed");
      }

      toast({ title: "Success", description: "Video uploaded successfully!" });

      // Clear form and close modal
      setSelectedVideoFile(null);
      setUploadDescription("");
      onUploadSuccess();
      onClose();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Upload failed",
        variant: "destructive",
      });
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleClose = () => {
    if (uploadingVideo) return; // Prevent closing during upload
    setSelectedVideoFile(null);
    setUploadDescription("");
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-50" onClick={handleClose} />

      {/* Modal */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-lg">
        <div className="bg-background border rounded-lg shadow-lg p-6 mx-4">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold">Upload Video</h2>
            <button
              onClick={handleClose}
              disabled={uploadingVideo}
              className="text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <p className="text-sm text-muted-foreground mb-6">
            Upload videos generated elsewhere to this scene. Files are private
            to your workspace.
          </p>

          {/* File Input */}
          <div className="mb-4">
            <label className="text-sm font-medium mb-2 block">
              Select Video File
            </label>
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              onChange={handleVideoFileSelect}
              disabled={uploadingVideo}
              className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            {selectedVideoFile && (
              <div className="mt-2 p-3 bg-secondary/20 rounded">
                <p className="text-sm font-medium">{selectedVideoFile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(selectedVideoFile.size / 1024 / 1024).toFixed(2)} MB •{" "}
                  {selectedVideoFile.type}
                </p>
              </div>
            )}
          </div>

          {/* Description Input */}
          <div className="mb-6">
            <label
              htmlFor="uploadDescription"
              className="text-sm font-medium mb-2 block"
            >
              Description (optional)
            </label>
            <Input
              id="uploadDescription"
              placeholder="Describe this video..."
              value={uploadDescription}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setUploadDescription(e.target.value)
              }
              disabled={uploadingVideo}
            />
          </div>

          {/* Info Box */}
          <div className="mb-6 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded text-sm">
            <p className="text-blue-900 dark:text-blue-100">
              <strong>ℹ️ Note:</strong> Uploaded videos remain private to your
              workspace and won&apos;t appear on the public homepage feed.
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              onClick={handleClose}
              variant="outline"
              disabled={uploadingVideo}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleUploadVideo}
              disabled={!selectedVideoFile || uploadingVideo || !sceneId}
              className="flex-1"
            >
              {uploadingVideo ? "Uploading..." : "Upload Video"}
            </Button>
          </div>

          {/* Format Info */}
          <p className="text-xs text-muted-foreground text-center mt-4">
            Supported formats: MP4, WebM, MOV • Max size: 100MB
          </p>
        </div>
      </div>
    </>
  );
}
