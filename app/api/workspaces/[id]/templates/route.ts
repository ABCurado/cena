import {
  createPromptTemplate,
  getLatestTemplates,
} from "@/lib/services/workspaces";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createTemplateSchema = z.object({
  name: z.string().min(1).max(100),
  text: z.string().min(1).max(2000),
  category: z.enum(["camera", "character", "background", "other"]).optional(),
});

// Note: Edge runtime removed due to OpenNext limitation with nested dynamic routes

/**
 * GET /api/workspaces/[id]/templates
 * List all templates for a workspace (latest versions)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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

    const { id } = await params;
    const workspaceId = parseInt(id);
    if (isNaN(workspaceId)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace ID" },
        { status: 400 }
      );
    }

    const templates = await getLatestTemplates(db, workspaceId);

    return NextResponse.json({
      success: true,
      data: templates,
    });
  } catch (error) {
    console.error("Error in GET /api/workspaces/[id]/templates:", error);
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
 * POST /api/workspaces/[id]/templates
 * Create a new template
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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

    const { id } = await params;
    const workspaceId = parseInt(id);
    if (isNaN(workspaceId)) {
      return NextResponse.json(
        { success: false, error: "Invalid workspace ID" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const data = createTemplateSchema.parse(body);

    const template = await createPromptTemplate(db, workspaceId, data);

    return NextResponse.json({
      success: true,
      data: template,
    });
  } catch (error) {
    console.error("Error in POST /api/workspaces/[id]/templates:", error);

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
