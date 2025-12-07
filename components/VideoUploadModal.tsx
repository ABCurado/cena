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
  const [uploadProgress, setUploadProgress] = useState(0);

  // 75MB threshold - use multipart upload for larger files
  const MULTIPART_THRESHOLD = 75 * 1024 * 1024; // 75MB
  const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB chunks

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

    setSelectedVideoFile(file);
  };

  const uploadMultipart = async (file: File) => {
    // Step 1: Initiate multipart upload
    const initiateResponse = await fetch(
      `/api/workspaces/${workspaceId}/scenes/${sceneId}/videos/upload/initiate`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          fileSize: file.size,
          contentType: file.type,
        }),
      }
    );

    const initiateData = (await initiateResponse.json()) as {
      success: boolean;
      data?: { uploadId: string; key: string; r2Key: string };
      error?: string;
    };

    if (!initiateData.success || !initiateData.data) {
      throw new Error(initiateData.error || "Failed to initiate upload");
    }

    const { uploadId, r2Key } = initiateData.data;

    // Step 2: Upload chunks
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    const uploadedParts: Array<{ partNumber: number; etag: string }> = [];

    for (let i = 0; i < totalChunks; i++) {
      const start = i * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);
      const partNumber = i + 1;

      const chunkFormData = new FormData();
      chunkFormData.append("chunk", chunk);
      chunkFormData.append("uploadId", uploadId);
      chunkFormData.append("r2Key", r2Key);
      chunkFormData.append("partNumber", partNumber.toString());

      const partResponse = await fetch(
        `/api/workspaces/${workspaceId}/scenes/${sceneId}/videos/upload/part`,
        {
          method: "POST",
          body: chunkFormData,
        }
      );

      const partData = (await partResponse.json()) as {
        success: boolean;
        data?: { partNumber: number; etag: string };
        error?: string;
      };

      if (!partData.success || !partData.data) {
        throw new Error(partData.error || `Failed to upload part ${partNumber}`);
      }

      uploadedParts.push(partData.data);
      setUploadProgress(Math.round(((i + 1) / totalChunks) * 90)); // 90% for upload, 10% for completion
    }

    // Step 3: Complete multipart upload
    const completeResponse = await fetch(
      `/api/workspaces/${workspaceId}/scenes/${sceneId}/videos/upload/complete`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uploadId,
          r2Key,
          parts: uploadedParts,
          description: uploadDescription || "Uploaded video",
        }),
      }
    );

    const completeData = (await completeResponse.json()) as {
      success: boolean;
      error?: string;
    };

    if (!completeData.success) {
      throw new Error(completeData.error || "Failed to complete upload");
    }

    setUploadProgress(100);
  };

  const uploadDirect = async (file: File) => {
    const formData = new FormData();
    formData.append("video", file);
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
    setUploadProgress(0);

    try {
      // Use multipart upload for files larger than threshold
      if (selectedVideoFile.size > MULTIPART_THRESHOLD) {
        await uploadMultipart(selectedVideoFile);
      } else {
        await uploadDirect(selectedVideoFile);
        setUploadProgress(100);
      }

      toast({ title: "Success", description: "Video uploaded successfully!" });

      // Clear form and close modal
      setSelectedVideoFile(null);
      setUploadDescription("");
      setUploadProgress(0);
      onUploadSuccess();
      onClose();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Upload failed",
        variant: "destructive",
      });
      setUploadProgress(0);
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
                  {selectedVideoFile.size > MULTIPART_THRESHOLD && (
                    <span className="ml-2 text-blue-600 dark:text-blue-400">
                      (Large file - will use chunked upload)
                    </span>
                  )}
                </p>
              </div>
            )}
            {uploadingVideo && uploadProgress > 0 && (
              <div className="mt-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>Uploading...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full bg-secondary rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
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
            Supported formats: MP4, WebM, MOV
          </p>
        </div>
      </div>
    </>
  );
}
