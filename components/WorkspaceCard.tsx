"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Workspace } from "@/lib/services/types";
import { Pencil, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface WorkspaceCardProps {
  workspace: Workspace;
  onEdit?: (workspace: Workspace) => void;
  onDelete?: (workspace: Workspace) => void;
  isDeleting?: boolean;
}

export function WorkspaceCard({
  workspace,
  onEdit,
  onDelete,
  isDeleting,
}: WorkspaceCardProps) {
  const handleEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onEdit?.(workspace);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onDelete?.(workspace);
  };

  return (
    <Link href={`/workspaces/${workspace.id}`}>
      <Card className="shadow-lg hover:shadow-xl transition-shadow cursor-pointer h-[320px] flex flex-col relative group">
        <CardHeader className="flex-shrink-0">
          {workspace.thumbnail_key ? (
            <div className="w-full h-32 bg-muted rounded-md mb-2 overflow-hidden">
              <Image
                src={`/api/video/${encodeURIComponent(
                  workspace.thumbnail_key
                )}`}
                alt={workspace.name}
                width={300}
                height={128}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="w-full h-32 bg-muted rounded-md mb-2 flex items-center justify-center">
              <span className="text-4xl">{workspace.emoji || "🎬"}</span>
            </div>
          )}
          <CardTitle className="line-clamp-2">{workspace.name}</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col justify-between">
          <div>
            {workspace.description && (
              <p className="text-sm text-muted-foreground line-clamp-3 mb-2">
                {workspace.description}
              </p>
            )}
          </div>
          <div className="text-xs text-muted-foreground pt-2">
            {workspace.video_count || 0} video
            {workspace.video_count !== 1 ? "s" : ""}
          </div>
        </CardContent>

        {/* Action buttons - shown on hover */}
        {(onEdit || onDelete) && (
          <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200 z-10">
            {onEdit && (
              <Button
                size="sm"
                variant="secondary"
                onClick={handleEdit}
                title="Edit workspace"
                className="h-7 w-7 p-0 shadow-md bg-white/95 hover:bg-white backdrop-blur-sm"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}
            {onDelete && (
              <Button
                size="sm"
                variant="secondary"
                onClick={handleDelete}
                disabled={isDeleting}
                title="Delete workspace"
                className="h-7 w-7 p-0 shadow-md bg-white/95 hover:bg-white hover:text-destructive backdrop-blur-sm transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </Card>
    </Link>
  );
}
