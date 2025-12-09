"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { PromptTemplate } from "@/lib/services/types";
import { FileText, Image, Pencil, Trash2, User, Video } from "lucide-react";
import React, { useState } from "react";

interface PromptTemplateListProps {
  workspaceId: number;
  templates: PromptTemplate[];
  onTemplateSelect: (template: PromptTemplate) => void;
  onTemplatesChange: () => void;
}

export function PromptTemplateList({
  workspaceId,
  templates,
  onTemplateSelect,
  onTemplatesChange,
}: PromptTemplateListProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newTemplate, setNewTemplate] = useState({
    name: "",
    text: "",
    category: "",
  });
  const [editTemplate, setEditTemplate] = useState({
    name: "",
    text: "",
    category: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleCreateTemplate = async () => {
    if (!newTemplate.name || !newTemplate.text) {
      toast({
        title: "Error",
        description: "Name and text are required",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/templates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newTemplate),
      });

      if (!response.ok) {
        throw new Error("Failed to create template");
      }

      toast({
        title: "Success",
        description: "Template created successfully",
      });

      setNewTemplate({ name: "", text: "", category: "" });
      setIsAdding(false);
      onTemplatesChange();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to create template",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditTemplate = (template: PromptTemplate) => {
    setEditingId(template.id);
    setEditTemplate({
      name: template.name,
      text: template.text,
      category: template.category || "",
    });
  };

  const handleUpdateTemplate = async (templateId: number) => {
    if (!editTemplate.name || !editTemplate.text) {
      toast({
        title: "Error",
        description: "Name and text are required",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `/api/workspaces/${workspaceId}/templates/${templateId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editTemplate),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to update template");
      }

      toast({
        title: "Success",
        description: "Template updated successfully",
      });

      setEditingId(null);
      setEditTemplate({ name: "", text: "", category: "" });
      onTemplatesChange();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to update template",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTemplate = async (templateId: number) => {
    if (!confirm("Are you sure you want to delete this template?")) {
      return;
    }

    try {
      const response = await fetch(
        `/api/workspaces/${workspaceId}/templates/${templateId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete template");
      }

      toast({
        title: "Success",
        description: "Template deleted successfully",
      });

      onTemplatesChange();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to delete template",
        variant: "destructive",
      });
    }
  };

  // Group templates by category
  const categorizedTemplates = templates.reduce((acc, template) => {
    const category = template.category || "other";
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(template);
    return acc;
  }, {} as Record<string, PromptTemplate[]>);

  const categoryLabels: Record<string, { icon: React.ReactNode; label: string }> = {
    camera: { icon: <Video className="h-3.5 w-3.5" />, label: "Camera" },
    character: { icon: <User className="h-3.5 w-3.5" />, label: "Character" },
    background: { icon: <Image className="h-3.5 w-3.5" />, label: "Background" },
    other: { icon: <FileText className="h-3.5 w-3.5" />, label: "Other" },
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Prompt Templates</h3>
        {!isAdding && (
          <Button size="sm" onClick={() => setIsAdding(true)}>
            + Add
          </Button>
        )}
      </div>

      {isAdding && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">New Template</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              placeholder="Template name"
              value={newTemplate.name}
              onChange={(e) =>
                setNewTemplate({ ...newTemplate, name: e.target.value })
              }
            />
            <Textarea
              placeholder="Prompt text"
              value={newTemplate.text}
              onChange={(e) =>
                setNewTemplate({ ...newTemplate, text: e.target.value })
              }
              rows={3}
            />
            <Select
              value={newTemplate.category}
              onValueChange={(value) =>
                setNewTemplate({ ...newTemplate, category: value })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Category (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="camera">Camera</SelectItem>
                <SelectItem value="character">Character</SelectItem>
                <SelectItem value="background">Background</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Button
                onClick={handleCreateTemplate}
                disabled={isSubmitting}
                className="flex-1"
              >
                {isSubmitting ? "Creating..." : "Create"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsAdding(false);
                  setNewTemplate({ name: "", text: "", category: "" });
                }}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {Object.entries(categorizedTemplates).map(
          ([category, categoryTemplates]) => (
            <div key={category}>
              <h4 className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-1.5">
                {categoryLabels[category]?.icon}
                {categoryLabels[category]?.label || category}
              </h4>
              {categoryTemplates.map((template) => (
                <Card key={template.id} className="mb-2">
                  {editingId === template.id ? (
                    // Edit mode
                    <CardContent className="p-3 space-y-3">
                      <Input
                        placeholder="Template name"
                        value={editTemplate.name}
                        onChange={(e) =>
                          setEditTemplate({
                            ...editTemplate,
                            name: e.target.value,
                          })
                        }
                      />
                      <Textarea
                        placeholder="Prompt text"
                        value={editTemplate.text}
                        onChange={(e) =>
                          setEditTemplate({
                            ...editTemplate,
                            text: e.target.value,
                          })
                        }
                        rows={3}
                      />
                      <Select
                        value={editTemplate.category}
                        onValueChange={(value) =>
                          setEditTemplate({ ...editTemplate, category: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Category (optional)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="camera">Camera</SelectItem>
                          <SelectItem value="character">Character</SelectItem>
                          <SelectItem value="background">Background</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => handleUpdateTemplate(template.id)}
                          disabled={isSubmitting}
                          className="flex-1"
                          size="sm"
                        >
                          {isSubmitting ? "Saving..." : "Save"}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setEditingId(null);
                            setEditTemplate({
                              name: "",
                              text: "",
                              category: "",
                            });
                          }}
                          size="sm"
                        >
                          Cancel
                        </Button>
                      </div>
                    </CardContent>
                  ) : (
                    // View mode
                    <CardContent
                      className="p-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors group"
                      onClick={() => onTemplateSelect(template)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm">
                            {template.name}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {template.text}
                          </div>
                          {template.version > 1 && (
                            <div className="text-xs text-muted-foreground mt-1">
                              v{template.version}
                            </div>
                          )}
                        </div>
                        <div className="flex gap-1 ml-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditTemplate(template);
                            }}
                            className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 text-muted-foreground transition-colors"
                            title="Edit template"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTemplate(template.id);
                            }}
                            className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-colors"
                            title="Delete template"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )
        )}
      </div>

      {templates.length === 0 && !isAdding && (
        <p className="text-sm text-muted-foreground text-center py-4">
          No templates yet. Create one to get started!
        </p>
      )}
    </div>
  );
}
