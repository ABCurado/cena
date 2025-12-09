"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  ImagePurpose,
  supportsFrameImages,
  supportsStyleReferences,
  VideoModel,
  WorkspaceImage,
} from "@/lib/services/types";
import { Trash2 } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

interface ImageLibraryProps {
  workspaceId: number;
  images: WorkspaceImage[];
  selectedImages: number[];
  onImageSelect: (imageId: number) => void;
  onImagesChange: () => void;
  selectedModel?: VideoModel;
  imagePurposes?: Map<number, ImagePurpose>;
  onImagePurposeChange?: (imageId: number, purpose: ImagePurpose) => void;
}

export function ImageLibrary({
  workspaceId,
  images,
  selectedImages,
  onImageSelect,
  onImagesChange,
  selectedModel,
  imagePurposes,
  onImagePurposeChange,
}: ImageLibraryProps) {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const showPurposeControls =
    selectedModel &&
    supportsFrameImages(selectedModel) &&
    imagePurposes &&
    onImagePurposeChange;

  // Helper to get purpose label
  const getPurposeLabel = (purpose: ImagePurpose): string => {
    switch (purpose) {
      case "first-frame":
        return "First Frame";
      case "last-frame":
        return "Last Frame";
      case "reference-asset":
        return "Reference (Asset)";
      case "reference-style":
        return "Reference (Style)";
    }
  };

  // Helper to get purpose badge
  const getPurposeBadge = (purpose: ImagePurpose): string => {
    switch (purpose) {
      case "first-frame":
        return "🎬";
      case "last-frame":
        return "🎞️";
      case "reference-asset":
        return "🖼️";
      case "reference-style":
        return "🎨";
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);

    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("image", file);
        formData.append("name", file.name);

        const response = await fetch(`/api/workspaces/${workspaceId}/images`, {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          throw new Error(`Failed to upload ${file.name}`);
        }
      }

      toast({
        title: "Success",
        description: `Uploaded ${files.length} image${
          files.length > 1 ? "s" : ""
        }`,
      });

      onImagesChange();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to upload images",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDeleteImage = async (imageId: number) => {
    if (!confirm("Are you sure you want to delete this image?")) {
      return;
    }

    try {
      const response = await fetch(
        `/api/workspaces/${workspaceId}/images/${imageId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete image");
      }

      toast({
        title: "Success",
        description: "Image deleted successfully",
      });

      onImagesChange();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to delete image",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Images</h3>
        <Button
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
        >
          {isUploading ? "Uploading..." : "+ Upload"}
        </Button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        multiple
        onChange={handleFileSelect}
        className="hidden"
      />

      <div className="grid grid-cols-2 gap-2">
        {images.map((image) => {
          const isSelected = selectedImages.includes(image.id);
          const purpose = imagePurposes?.get(image.id);
          return (
            <Card
              key={image.id}
              className={`cursor-pointer transition-all ${
                isSelected ? "ring-2 ring-primary" : "hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
              onClick={() => onImageSelect(image.id)}
            >
              <CardContent className="p-2 relative group">
                <div className="aspect-square bg-muted rounded overflow-hidden">
                  <Image
                    src={image.url}
                    alt={image.name}
                    width={200}
                    height={200}
                    className="w-full h-full object-cover"
                  />
                  {/* Purpose badge for selected images with Veo 3.1 */}
                  {showPurposeControls && isSelected && purpose && (
                    <div className="absolute top-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
                      {getPurposeBadge(purpose)}{" "}
                      {getPurposeLabel(purpose).split(" ")[0]}
                    </div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteImage(image.id);
                  }}
                  className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-all h-6 w-6 p-0 text-muted-foreground hover:bg-none hover:text-destructive"
                  title="Delete image"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
                <div className="text-xs truncate mt-1">{image.name}</div>
                {/* Purpose selector for Veo 3.1 */}
                {showPurposeControls && isSelected && (
                  <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                    <Select
                      value={purpose || "first-frame"}
                      onValueChange={(value) =>
                        onImagePurposeChange(image.id, value as ImagePurpose)
                      }
                    >
                      <SelectTrigger className="h-7 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="first-frame">
                          🎬 First Frame
                        </SelectItem>
                        <SelectItem value="last-frame">
                          🎞️ Last Frame
                        </SelectItem>
                        {/* Reference images - check model capabilities */}
                        {selectedModel && (
                          <>
                            <SelectItem value="reference-asset">
                              🖼️ Reference (Asset)
                            </SelectItem>
                            {supportsStyleReferences(selectedModel) && (
                              <SelectItem value="reference-style">
                                🎨 Reference (Style)
                              </SelectItem>
                            )}
                          </>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {images.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">
          No images yet. Upload character references to get started!
        </p>
      )}

      {selectedImages.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-muted-foreground">
            {selectedImages.length} image{selectedImages.length > 1 ? "s" : ""}{" "}
            selected
          </div>
          {showPurposeControls && selectedModel && (
            <div className="text-xs text-muted-foreground bg-blue-50 dark:bg-blue-900/20 p-2 rounded border border-blue-200 dark:border-blue-800">
              <div className="font-semibold mb-1">Image Constraints:</div>
              <ul className="list-disc list-inside space-y-0.5">
                <li>Frame images: Max 1 first + 1 last frame</li>
                <li>References: Max 3 assets{supportsStyleReferences(selectedModel) ? " OR 1 style" : ""}</li>
                <li>Cannot mix frame images with references</li>
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
