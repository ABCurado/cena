import { createWorkspace, getWorkspaces } from "@/lib/services/workspaces";
import { auth } from "@clerk/nextjs/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createWorkspaceSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
});

// Note: Edge runtime removed due to OpenNext limitation

/**
 * GET /api/workspaces
 * List all workspaces with video counts, filtered by active organization
 */
export async function GET(request: NextRequest) {
  try {
    const { orgId } = await auth();

    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const workspaces = await getWorkspaces(db, orgId || null);

    return NextResponse.json({
      success: true,
      data: workspaces,
    });
  } catch (error) {
    console.error("Error in GET /api/workspaces:", error);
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
 * POST /api/workspaces
 * Create a new workspace (requires active organization)
 */
export async function POST(request: NextRequest) {
  try {
    const { orgId } = await auth();

    if (!orgId) {
      return NextResponse.json(
        {
          success: false,
          error: "An active organization is required to create workspaces",
        },
        { status: 403 }
      );
    }

    const { env } = getCloudflareContext();
    const db = env.DB;

    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const body = await request.json();
    const data = createWorkspaceSchema.parse(body);

    const workspace = await createWorkspace(db, {
      ...data,
      organizationId: orgId,
    });

    return NextResponse.json({
      success: true,
      data: workspace,
    });
  } catch (error) {
    console.error("Error in POST /api/workspaces:", error);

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
