"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Workspace } from "@/lib/services/types";
import Image from "next/image";
import Link from "next/link";

interface WorkspaceCardProps {
  workspace: Workspace;
}

export function WorkspaceCard({ workspace }: WorkspaceCardProps) {
  return (
    <Link href={`/workspaces/${workspace.id}`}>
      <Card className="hover:shadow-lg transition-shadow cursor-pointer">
        <CardHeader>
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
              <span className="text-4xl">🎬</span>
            </div>
          )}
          <CardTitle>{workspace.name}</CardTitle>
        </CardHeader>
        <CardContent>
          {workspace.description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
              {workspace.description}
            </p>
          )}
          <div className="text-xs text-muted-foreground">
            {workspace.video_count || 0} video
            {workspace.video_count !== 1 ? "s" : ""}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
