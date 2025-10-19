"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WorkspaceCard } from "@/components/WorkspaceCard";
import { useToast } from "@/hooks/use-toast";
import { Workspace } from "@/lib/services/types";
import { useCallback, useEffect, useState } from "react";

export default function WorkspacesPage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newWorkspace, setNewWorkspace] = useState({
    name: "",
    description: "",
  });
  const [editingWorkspace, setEditingWorkspace] = useState<Workspace | null>(
    null
  );
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    emoji: "",
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { toast } = useToast();

  const fetchWorkspaces = useCallback(async () => {
    try {
      const response = await fetch("/api/workspaces");
      const data = (await response.json()) as {
        success: boolean;
        data?: Workspace[];
        error?: string;
      };

      if (data.success && data.data) {
        setWorkspaces(data.data);
      } else {
        throw new Error(data.error || "Failed to fetch workspaces");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load workspaces",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  const handleCreateWorkspace = async () => {
    if (!newWorkspace.name) {
      toast({
        title: "Error",
        description: "Workspace name is required",
        variant: "destructive",
      });
      return;
    }

    setIsCreating(true);
    try {
      const response = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newWorkspace),
      });

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to create workspace");
      }

      toast({
        title: "Success",
        description: "Workspace created successfully",
      });

      setNewWorkspace({ name: "", description: "" });
      setShowCreateForm(false);
      fetchWorkspaces();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to create workspace",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleEditWorkspace = (workspace: Workspace) => {
    setEditingWorkspace(workspace);
    setEditForm({
      name: workspace.name,
      description: workspace.description || "",
      emoji: workspace.emoji || "🎬",
    });
  };

  const handleUpdateWorkspace = async () => {
    if (!editingWorkspace || !editForm.name.trim()) {
      toast({
        title: "Error",
        description: "Workspace name is required",
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);
    try {
      const response = await fetch(`/api/workspaces/${editingWorkspace.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name,
          description: editForm.description,
          emoji: editForm.emoji,
        }),
      });

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to update workspace");
      }

      toast({
        title: "Success",
        description: "Workspace updated successfully",
      });

      setEditingWorkspace(null);
      fetchWorkspaces();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to update workspace",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteWorkspace = async (workspace: Workspace) => {
    if (
      !confirm(
        `Are you sure you want to delete "${workspace.name}"? This will delete all templates, images, and video associations. This action cannot be undone.`
      )
    ) {
      return;
    }

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/workspaces/${workspace.id}`, {
        method: "DELETE",
      });

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
      };

      if (!data.success) {
        throw new Error(data.error || "Failed to delete workspace");
      }

      toast({
        title: "Success",
        description: "Workspace deleted successfully",
      });

      fetchWorkspaces();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to delete workspace",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancelEdit = () => {
    setEditingWorkspace(null);
    setEditForm({ name: "", description: "", emoji: "" });
  };

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-bold mb-2">Film Projects</h1>
          <p className="text-muted-foreground">
            Organize your videos into workspaces with consistent styles and
            characters
          </p>
        </div>
        {!showCreateForm && (
          <Button onClick={() => setShowCreateForm(true)}>
            + New Workspace
          </Button>
        )}
      </div>

      {showCreateForm && (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Create New Workspace</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Input
                placeholder="Workspace name"
                value={newWorkspace.name}
                onChange={(e) =>
                  setNewWorkspace({ ...newWorkspace, name: e.target.value })
                }
              />
            </div>
            <div>
              <Textarea
                placeholder="Description (optional)"
                value={newWorkspace.description}
                onChange={(e) =>
                  setNewWorkspace({
                    ...newWorkspace,
                    description: e.target.value,
                  })
                }
                rows={3}
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleCreateWorkspace} disabled={isCreating}>
                {isCreating ? "Creating..." : "Create Workspace"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowCreateForm(false);
                  setNewWorkspace({ name: "", description: "" });
                }}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {editingWorkspace && (
        <Card className="mb-8 border-2 border-primary">
          <CardHeader>
            <CardTitle>Edit Workspace</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-4 items-start">
              <div className="flex-shrink-0">
                <label className="text-sm font-medium mb-2 block">Emoji</label>
                <input
                  type="text"
                  value={editForm.emoji}
                  onChange={(e) =>
                    setEditForm({ ...editForm, emoji: e.target.value })
                  }
                  className="w-16 h-16 text-3xl text-center border rounded-md"
                  maxLength={2}
                />
              </div>
              <div className="flex-1 space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Workspace Name
                  </label>
                  <Input
                    placeholder="Workspace name"
                    value={editForm.name}
                    onChange={(e) =>
                      setEditForm({ ...editForm, name: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Description
                  </label>
                  <Textarea
                    placeholder="Description (optional)"
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm({ ...editForm, description: e.target.value })
                    }
                    rows={3}
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleUpdateWorkspace} disabled={isUpdating}>
                {isUpdating ? "Saving..." : "Save Changes"}
              </Button>
              <Button variant="outline" onClick={handleCancelEdit}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">Loading workspaces...</p>
        </div>
      ) : workspaces.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground mb-4">
            No workspaces yet. Create your first film project!
          </p>
          {!showCreateForm && (
            <Button onClick={() => setShowCreateForm(true)}>
              + Create Workspace
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {workspaces.map((workspace) => (
            <WorkspaceCard
              key={workspace.id}
              workspace={workspace}
              onEdit={handleEditWorkspace}
              onDelete={handleDeleteWorkspace}
              isDeleting={isDeleting}
            />
          ))}
        </div>
      )}
    </div>
  );
}
