import {
  deletePromptTemplate,
  getTemplates,
  updatePromptTemplate,
} from "@/lib/services/workspaces";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const updateTemplateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  text: z.string().min(1).max(2000).optional(),
  category: z.enum(["camera", "character", "background", "other"]).optional(),
});

// Note: Edge runtime removed due to OpenNext limitation with nested dynamic routes

/**
 * GET /api/workspaces/[id]/templates/[templateId]
 * Get a template with its version history
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; templateId: string }> }
) {
  try {
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const { id, templateId: templateIdParam } = await params;
    const workspaceId = parseInt(id);
    const templateId = parseInt(templateIdParam);

    if (isNaN(workspaceId) || isNaN(templateId)) {
      return NextResponse.json(
        { success: false, error: "Invalid ID" },
        { status: 400 }
      );
    }

    // Get the template
    const template = await db
      .prepare("SELECT * FROM prompt_templates WHERE id = ?")
      .bind(templateId)
      .first();

    if (!template) {
      return NextResponse.json(
        { success: false, error: "Template not found" },
        { status: 404 }
      );
    }

    // Get all versions of this template (same name in workspace)
    const allTemplates = await getTemplates(db, workspaceId);
    const versions = allTemplates.filter(
      (t) => t.name === (template as any).name
    );

    return NextResponse.json({
      success: true,
      data: {
        template,
        versions,
      },
    });
  } catch (error) {
    console.error(
      "Error in GET /api/workspaces/[id]/templates/[templateId]:",
      error
    );
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[id]/templates/[templateId]
 * Update a template (creates new version)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; templateId: string }> }
) {
  try {
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const { templateId: templateIdParam } = await params;
    const templateId = parseInt(templateIdParam);
    if (isNaN(templateId)) {
      return NextResponse.json(
        { success: false, error: "Invalid template ID" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const data = updateTemplateSchema.parse(body);

    const template = await updatePromptTemplate(db, templateId, data);

    return NextResponse.json({
      success: true,
      data: template,
    });
  } catch (error) {
    console.error(
      "Error in PATCH /api/workspaces/[id]/templates/[templateId]:",
      error
    );

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request data",
          details: error.errors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/workspaces/[id]/templates/[templateId]
 * Delete a template
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; templateId: string }> }
) {
  try {
    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const { templateId: templateIdParam } = await params;
    const templateId = parseInt(templateIdParam);
    if (isNaN(templateId)) {
      return NextResponse.json(
        { success: false, error: "Invalid template ID" },
        { status: 400 }
      );
    }

    await deletePromptTemplate(db, templateId);

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error(
      "Error in DELETE /api/workspaces/[id]/templates/[templateId]:",
      error
    );
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
