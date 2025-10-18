"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { WorkspaceImage } from "@/lib/services/types";
import Image from "next/image";
import { useRef, useState } from "react";

interface ImageLibraryProps {
  workspaceId: number;
  images: WorkspaceImage[];
  selectedImages: number[];
  onImageSelect: (imageId: number) => void;
  onImagesChange: () => void;
}

export function ImageLibrary({
  workspaceId,
  images,
  selectedImages,
  onImageSelect,
  onImagesChange,
}: ImageLibraryProps) {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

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
          return (
            <Card
              key={image.id}
              className={`cursor-pointer transition-all ${
                isSelected ? "ring-2 ring-primary" : ""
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
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteImage(image.id);
                  }}
                  className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0"
                >
                  🗑️
                </Button>
                <div className="text-xs truncate mt-1">{image.name}</div>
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
        <div className="text-xs text-muted-foreground">
          {selectedImages.length} image{selectedImages.length > 1 ? "s" : ""}{" "}
          selected
        </div>
      )}
    </div>
  );
}
