"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Workspace } from "@/lib/services/types";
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
      <Card className="hover:shadow-warm-xl transition-all duration-200 cursor-pointer h-[320px] flex flex-col relative group hover:-translate-y-1">
        <CardHeader className="flex-shrink-0 pb-3">
          {workspace.thumbnail_key ? (
            <div className="w-full h-36 bg-muted rounded-lg mb-3 overflow-hidden">
              <Image
                src={`/api/video/${encodeURIComponent(
                  workspace.thumbnail_key
                )}`}
                alt={workspace.name}
                width={300}
                height={144}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
          ) : (
            <div className="w-full h-36 bg-gradient-to-br from-secondary to-muted rounded-lg mb-3 flex items-center justify-center">
              <span className="text-5xl">{workspace.emoji || "🎬"}</span>
            </div>
          )}
          <CardTitle className="line-clamp-2 text-lg">{workspace.name}</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col justify-between pt-0">
          <div>
            {workspace.description && (
              <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                {workspace.description}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2">
            <span className="inline-flex items-center gap-1 bg-secondary px-2 py-0.5 rounded-full">
              🎥 {workspace.video_count || 0} video{workspace.video_count !== 1 ? "s" : ""}
            </span>
          </div>
        </CardContent>

        {/* Action buttons - shown on hover */}
        {(onEdit || onDelete) && (
          <div className="absolute top-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-all duration-200 z-10">
            {onEdit && (
              <Button
                size="sm"
                variant="secondary"
                onClick={handleEdit}
                className="h-7 px-2 text-xs shadow-md bg-white/95 hover:bg-white backdrop-blur-sm"
              >
                Edit
              </Button>
            )}
            {onDelete && (
              <Button
                size="sm"
                variant="destructive"
                onClick={handleDelete}
                disabled={isDeleting}
                className="h-7 px-2 text-xs shadow-md"
              >
                Delete
              </Button>
            )}
          </div>
        )}
      </Card>
    </Link>
  );
}
