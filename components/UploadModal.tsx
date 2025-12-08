"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { detectVideoAudio } from "@/lib/utils/detectVideoAudio";
import { useState, useEffect, useMemo } from "react";

export type FileType = "video" | "image" | "audio";

interface UploadEndpoints {
  /** Direct upload endpoint for small files */
  direct: string;
  /** Multipart endpoints for large files */
  multipart?: {
    initiate: string;
    part: string;
    complete: string;
  };
}

/** Configuration for a single upload type */
export interface UploadTypeConfig {
  endpoints: UploadEndpoints;
  /** Optional custom label for this type in dropdown (defaults to capitalized type name) */
  label?: string;
}

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Supported file types with their endpoints. Pass a single type for simple mode, or multiple for dropdown selection. */
  types: Partial<Record<FileType, UploadTypeConfig>>;
  /** Called after successful upload */
  onUploadSuccess: () => void;
  /** Optional title override */
  title?: string;
  /** Optional description override */
  description?: string;
  /** Whether to show the name field (default: true) */
  showNameField?: boolean;
  /** Optional info box content */
  infoBox?: {
    icon: string;
    title: string;
    text: string;
    color: "blue" | "amber";
  };
}

export function UploadModal({
  isOpen,
  onClose,
  types,
  onUploadSuccess,
  title,
  description,
  showNameField = true,
  infoBox,
}: UploadModalProps) {
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [nameValue, setNameValue] = useState("");
  const [descriptionValue, setDescriptionValue] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [detectedAudio, setDetectedAudio] = useState<boolean | null>(null);
  const [detectingAudio, setDetectingAudio] = useState(false);

  // Get available types from the types prop
  const availableTypes = useMemo(() => {
    return Object.keys(types) as FileType[];
  }, [types]);

  // Selected file type (for when multiple types are available)
  const [selectedType, setSelectedType] = useState<FileType | null>(null);

  // Initialize selectedType when modal opens or types change
  useEffect(() => {
    if (availableTypes.length > 0 && !selectedType) {
      setSelectedType(availableTypes[0]);
    }
  }, [availableTypes, selectedType]);

  // Current active file type
  const fileType = selectedType || availableTypes[0];

  // Get endpoints for current file type
  const currentConfig = fileType ? types[fileType] : undefined;
  const endpoints = currentConfig?.endpoints;

  // Multipart upload constants
  const MULTIPART_THRESHOLD = 75 * 1024 * 1024; // 75MB
  const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB chunks

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSelectedFile(null);
      setNameValue("");
      setDescriptionValue("");
      setUploadProgress(0);
      setUploading(false);
      setSelectedType(null);
      setDetectedAudio(null);
      setDetectingAudio(false);
    }
  }, [isOpen]);

  // File type constraints
  const acceptTypes =
    fileType === "video"
      ? "video/mp4,video/webm,video/quicktime"
      : fileType === "image"
      ? "image/png,image/jpeg,image/webp,image/gif"
      : "audio/mpeg,audio/wav,audio/mp4,audio/aac,audio/webm,audio/ogg";

  const validMimeTypes =
    fileType === "video"
      ? ["video/mp4", "video/webm", "video/quicktime"]
      : fileType === "image"
      ? ["image/png", "image/jpeg", "image/webp", "image/gif"]
      : ["audio/mpeg", "audio/wav", "audio/mp4", "audio/aac", "audio/webm", "audio/ogg"];

  const getTypeLabel = (type: FileType) => {
    const config = types[type];
    if (config?.label) return config.label;
    return type === "video" ? "Video" : type === "image" ? "Image" : "Audio";
  };

  const typeLabel = fileType ? getTypeLabel(fileType) : "File";

  const formatInfo =
    fileType === "video"
      ? "Supported formats: MP4, WebM, MOV"
      : fileType === "image"
      ? "Supported formats: PNG, JPEG, WebP, GIF"
      : "Supported formats: MP3, WAV, AAC, WebM, OGG";

  // Check if file should use multipart upload
  const shouldUseMultipart = (file: File) => {
    return fileType === "video" && file.size > MULTIPART_THRESHOLD && endpoints?.multipart;
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!validMimeTypes.includes(file.type)) {
      toast({
        title: "Error",
        description: `Invalid file type. ${formatInfo}`,
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    setDetectedAudio(null);

    // Detect audio for video files
    if (fileType === "video") {
      setDetectingAudio(true);
      try {
        const hasAudio = await detectVideoAudio(file);
        setDetectedAudio(hasAudio);
      } catch (error) {
        console.warn("Audio detection failed:", error);
        setDetectedAudio(false);
      } finally {
        setDetectingAudio(false);
      }
    }
  };

  // Clear selected file when type changes
  const handleTypeChange = (newType: FileType) => {
    setSelectedType(newType);
    setSelectedFile(null);
    setDetectedAudio(null);
    setDetectingAudio(false);
  };

  // Multipart upload for large files
  const uploadMultipart = async (file: File) => {
    if (!endpoints?.multipart) {
      throw new Error("Multipart endpoints not configured");
    }

    // Step 1: Initiate multipart upload
    setUploadProgress(5);
    const initiateResponse = await fetch(endpoints.multipart.initiate, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        fileSize: file.size,
        contentType: file.type,
        assetType: fileType,
      }),
    });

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

      const partResponse = await fetch(endpoints.multipart.part, {
        method: "POST",
        body: chunkFormData,
      });

      const partData = (await partResponse.json()) as {
        success: boolean;
        data?: { partNumber: number; etag: string };
        error?: string;
      };

      if (!partData.success || !partData.data) {
        throw new Error(partData.error || `Failed to upload part ${partNumber}`);
      }

      uploadedParts.push(partData.data);
      // Progress: 5% for initiate, 85% for parts, 10% for complete
      setUploadProgress(5 + Math.round(((i + 1) / totalChunks) * 85));
    }

    // Step 3: Complete multipart upload
    const completeResponse = await fetch(endpoints.multipart.complete, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uploadId,
        r2Key,
        parts: uploadedParts,
        assetType: fileType,
        name: nameValue || undefined,
        description: descriptionValue || "Uploaded file",
        contentType: file.type,
        hasAudio: detectedAudio === true,
      }),
    });

    const completeData = (await completeResponse.json()) as {
      success: boolean;
      error?: string;
    };

    if (!completeData.success) {
      throw new Error(completeData.error || "Failed to complete upload");
    }

    setUploadProgress(100);
  };

  // Direct upload for small files
  const uploadDirect = async (file: File) => {
    if (!endpoints?.direct) {
      throw new Error("Direct endpoint not configured");
    }

    setUploadProgress(10);

    const formData = new FormData();
    // Use generic field names that work for both video and asset endpoints
    formData.append("file", file);
    formData.append("video", file); // For backwards compatibility with video endpoint
    formData.append("type", fileType || "video");
    if (nameValue) formData.append("name", nameValue);
    formData.append("description", descriptionValue || "Uploaded file");
    // Include audio detection result for videos
    if (fileType === "video") {
      formData.append("hasAudio", detectedAudio === true ? "1" : "0");
    }

    setUploadProgress(30);

    const response = await fetch(endpoints.direct, {
      method: "POST",
      body: formData,
    });

    setUploadProgress(90);

    const data = (await response.json()) as {
      success: boolean;
      error?: string;
    };

    if (!data.success) {
      throw new Error(data.error || "Upload failed");
    }

    setUploadProgress(100);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast({
        title: "Error",
        description: `Please select a ${fileType || "file"}`,
        variant: "destructive",
      });
      return;
    }

    if (!endpoints) {
      toast({
        title: "Error",
        description: "Upload endpoints not configured",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      if (shouldUseMultipart(selectedFile)) {
        await uploadMultipart(selectedFile);
      } else {
        await uploadDirect(selectedFile);
      }

      toast({
        title: "Success",
        description: `${typeLabel} uploaded successfully!`,
      });

      // Short delay to show 100% progress
      await new Promise((resolve) => setTimeout(resolve, 300));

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
      setUploading(false);
    }
  };

  const handleClose = () => {
    if (uploading) return; // Prevent closing during upload
    onClose();
  };

  if (!isOpen) return null;

  const hasMultipleTypes = availableTypes.length > 1;
  const modalTitle = title || `Upload ${typeLabel}`;
  const modalDescription = description || `Select a ${fileType || "file"} to upload.`;
  const isLargeVideo = selectedFile && shouldUseMultipart(selectedFile);

  const infoBoxColorClasses = infoBox
    ? infoBox.color === "blue"
      ? "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-100"
      : "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100"
    : "";

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-50" onClick={handleClose} />

      {/* Modal */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-lg">
        <div className="bg-background border rounded-lg shadow-lg p-6 mx-4">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold">{modalTitle}</h2>
            <button
              onClick={handleClose}
              disabled={uploading}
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

          <p className="text-sm text-muted-foreground mb-6">{modalDescription}</p>

          {/* Type Selector (only shown when multiple types are available) */}
          {hasMultipleTypes && (
            <div className="mb-4">
              <label className="text-sm font-medium mb-2 block">
                File Type
              </label>
              <select
                value={fileType || ""}
                onChange={(e) => handleTypeChange(e.target.value as FileType)}
                disabled={uploading}
                className="w-full h-10 px-3 border rounded-md bg-background disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {availableTypes.map((type) => (
                  <option key={type} value={type}>
                    {getTypeLabel(type)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* File Input */}
          <div className="mb-4">
            <label className="text-sm font-medium mb-2 block">
              Select {typeLabel} File
            </label>
            <input
              type="file"
              accept={acceptTypes}
              onChange={handleFileSelect}
              disabled={uploading}
              className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            {selectedFile && (
              <div className="mt-2 p-3 bg-secondary/20 rounded">
                <p className="text-sm font-medium">{selectedFile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} MB •{" "}
                  {selectedFile.type}
                  {isLargeVideo && (
                    <span className="ml-2 text-blue-600 dark:text-blue-400">
                      (Large file - will use chunked upload)
                    </span>
                  )}
                </p>
                {/* Audio detection indicator for videos */}
                {fileType === "video" && (
                  <p className="text-xs mt-1">
                    {detectingAudio ? (
                      <span className="text-muted-foreground">🔍 Detecting audio...</span>
                    ) : detectedAudio === true ? (
                      <span className="text-emerald-600 dark:text-emerald-400">🔊 Audio detected</span>
                    ) : detectedAudio === false ? (
                      <span className="text-muted-foreground">🔇 No audio detected</span>
                    ) : null}
                  </p>
                )}
              </div>
            )}
            {uploading && uploadProgress > 0 && (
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

          {/* Name Input */}
          {showNameField && (
            <div className="mb-4">
              <label htmlFor="uploadName" className="text-sm font-medium mb-2 block">
                Name (optional)
              </label>
              <Input
                id="uploadName"
                placeholder={`Name this ${fileType || "file"}...`}
                value={nameValue}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNameValue(e.target.value)}
                disabled={uploading}
              />
            </div>
          )}

          {/* Description Input */}
          <div className="mb-6">
            <label htmlFor="uploadDescription" className="text-sm font-medium mb-2 block">
              Description (optional)
            </label>
            <Input
              id="uploadDescription"
              placeholder={`Describe this ${fileType || "file"}...`}
              value={descriptionValue}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDescriptionValue(e.target.value)}
              disabled={uploading}
            />
          </div>

          {/* Info Box (optional) */}
          {infoBox && (
            <div className={`mb-6 p-3 border rounded text-sm ${infoBoxColorClasses}`}>
              <p>
                <strong>{infoBox.icon} {infoBox.title}</strong> {infoBox.text}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              onClick={handleClose}
              variant="outline"
              disabled={uploading}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
              className="flex-1"
            >
              {uploading ? "Uploading..." : `Upload ${typeLabel}`}
            </Button>
          </div>

          {/* Format Info */}
          <p className="text-xs text-muted-foreground text-center mt-4">
            {formatInfo}
          </p>
        </div>
      </div>
    </>
  );
}
