/**
 * Workspace Service
 * Handles workspace CRUD operations
 */

import type {
  PromptTemplate,
  Scene,
  SceneAsset,
  SceneZeroSettings,
  VideoRecord,
  Workspace,
  WorkspaceImage,
  WorkspaceWithDetails,
} from "./types";
import { DEFAULT_SCENE_ZERO_SETTINGS } from "./types";

/**
 * Validate that a workspace belongs to the specified organization
 * Returns the workspace if valid, null otherwise
 */
export async function validateWorkspaceOrganization(
  db: D1Database,
  workspaceId: number,
  organizationId: string | null
): Promise<Workspace | null> {
  if (!organizationId) {
    return null; // Must have organization
  }

  const workspace = await db
    .prepare("SELECT * FROM workspaces WHERE id = ? AND organization_id = ?")
    .bind(workspaceId, organizationId)
    .first();

  return (workspace as unknown as Workspace) || null;
}

/**
 * Get all workspaces with video counts, filtered by organization
 */
export async function getWorkspaces(
  db: D1Database,
  organizationId: string | null
): Promise<Workspace[]> {
  try {
    let query;
    let params: any[];

    if (organizationId) {
      query = `
        SELECT 
          w.*,
          COUNT(DISTINCT vh.id) as video_count
        FROM workspaces w
        LEFT JOIN video_history vh ON vh.workspace_id = w.id
        WHERE w.organization_id = ?
        GROUP BY w.id
        ORDER BY w.created_at DESC
      `;
      params = [organizationId];
    } else {
      // If no organization, return empty array (user must have organization)
      return [];
    }

    const results = await db.prepare(query).bind(...params).all();

    return (results.results || []) as unknown as Workspace[];
  } catch (error) {
    console.error("Error fetching workspaces:", error);
    throw new Error("Failed to fetch workspaces");
  }
}

/**
 * Get a single workspace with all details
 */
export async function getWorkspace(
  db: D1Database,
  workspaceId: number,
  sceneId?: number,
  userId?: string | null,
  organizationId?: string | null
): Promise<WorkspaceWithDetails | null> {
  try {
    // Get workspace
    const workspaceResult = await db
      .prepare("SELECT * FROM workspaces WHERE id = ?")
      .bind(workspaceId)
      .first();

    if (!workspaceResult) {
      return null;
    }

    // Validate organization membership
    const workspaceRecord = workspaceResult as unknown as Workspace;
    if (organizationId && workspaceRecord.organization_id !== organizationId) {
      return null; // Workspace doesn't belong to active organization
    }

    // Get scenes ranked by aggregated tag votes (Scene 0 first)
    const scenesResult = await db
      .prepare(
        `
        WITH ranked_scenes AS (
          SELECT 
            s.*,
            COUNT(DISTINCT vh.id) AS video_count,
            COALESCE(SUM(CASE WHEN vtv.tag = 'selected' THEN 1 ELSE 0 END), 0) AS selected_count,
            COALESCE(SUM(CASE WHEN vtv.tag = 'funny' THEN 1 ELSE 0 END), 0) AS funny_count,
            COALESCE(SUM(CASE WHEN vtv.tag = 'best' THEN 1 ELSE 0 END), 0) AS best_count,
            COALESCE(SUM(CASE WHEN vtv.tag = 'trash' THEN 1 ELSE 0 END), 0) AS trash_count,
            CASE 
              WHEN COALESCE(SUM(CASE WHEN vtv.tag = 'selected' THEN 1 ELSE 0 END), 0) > 0 THEN 1  -- Diamond
              WHEN COALESCE(SUM(CASE WHEN vtv.tag = 'funny' THEN 1 ELSE 0 END), 0) > 0 THEN 2     -- Eyes
              WHEN COALESCE(SUM(CASE WHEN vtv.tag = 'best' THEN 1 ELSE 0 END), 0) > 0 THEN 3      -- Laugh
              WHEN COALESCE(SUM(CASE WHEN vtv.tag = 'trash' THEN 1 ELSE 0 END), 0) > 0 THEN 5     -- Trash
              ELSE 4                                                                                -- Nothing
            END AS rank
          FROM scenes s
          LEFT JOIN video_history vh ON vh.scene_id = s.id
          LEFT JOIN video_tag_votes vtv ON vtv.video_id = vh.id
          WHERE s.workspace_id = ?
          GROUP BY s.id
        )
        SELECT * FROM ranked_scenes
        ORDER BY 
          CASE WHEN is_special = 1 AND special_kind = 'scene-0' THEN 0 ELSE 1 END,
          order_index ASC,
          rank ASC,
          selected_count DESC,
          funny_count DESC,
          best_count DESC,
          trash_count ASC
      `
      )
      .bind(workspaceId)
      .all();

    // Get templates (workspace-level, available to all scenes)
    const templatesResult = await db
      .prepare(
        "SELECT * FROM prompt_templates WHERE workspace_id = ? ORDER BY created_at DESC"
      )
      .bind(workspaceId)
      .all();

    // Get images (workspace-level, available to all scenes)
    const imagesResult = await db
      .prepare(
        "SELECT * FROM workspace_images WHERE workspace_id = ? ORDER BY created_at DESC"
      )
      .bind(workspaceId)
      .all();

    // Get videos filtered by scene if sceneId is provided
    let videosResult;
    if (sceneId) {
      videosResult = await db
        .prepare(
          `SELECT DISTINCT vh.*
          FROM video_history vh
          WHERE vh.workspace_id = ? AND vh.scene_id = ?
          ORDER BY 
            CASE 
              WHEN EXISTS (SELECT 1 FROM video_tag_votes WHERE video_id = vh.id AND tag = 'selected') THEN 1  -- Diamond
              WHEN EXISTS (SELECT 1 FROM video_tag_votes WHERE video_id = vh.id AND tag = 'funny') THEN 2     -- Eyes
              WHEN EXISTS (SELECT 1 FROM video_tag_votes WHERE video_id = vh.id AND tag = 'best') THEN 3      -- Laugh
              WHEN EXISTS (SELECT 1 FROM video_tag_votes WHERE video_id = vh.id AND tag = 'trash') THEN 5     -- Trash
              ELSE 4                                                                                            -- Nothing
            END ASC,
            vh.created_at DESC`
        )
        .bind(workspaceId, sceneId)
        .all();
    } else {
      // No scene filter - get all videos
      videosResult = await db
        .prepare(
          `SELECT DISTINCT vh.*
          FROM video_history vh
          WHERE vh.workspace_id = ?
          ORDER BY 
            CASE 
              WHEN EXISTS (SELECT 1 FROM video_tag_votes WHERE video_id = vh.id AND tag = 'selected') THEN 1  -- Diamond
              WHEN EXISTS (SELECT 1 FROM video_tag_votes WHERE video_id = vh.id AND tag = 'funny') THEN 2     -- Eyes
              WHEN EXISTS (SELECT 1 FROM video_tag_votes WHERE video_id = vh.id AND tag = 'best') THEN 3      -- Laugh
              WHEN EXISTS (SELECT 1 FROM video_tag_votes WHERE video_id = vh.id AND tag = 'trash') THEN 5     -- Trash
              ELSE 4                                                                                            -- Nothing
            END ASC,
            vh.created_at DESC`
        )
        .bind(workspaceId)
        .all();
    }

    // For each video, get tag vote counts and user's votes
    const videosWithVotes = await Promise.all(
      (videosResult.results || []).map(async (video: any) => {
        // Get vote counts for each tag
        const voteCounts = await db
          .prepare(
            `SELECT tag, COUNT(*) as count 
             FROM video_tag_votes 
             WHERE video_id = ? 
             GROUP BY tag`
          )
          .bind(video.id)
          .all();

        const tagCounts: Record<string, number> = {
          selected: 0,
          funny: 0,
          best: 0,
          trash: 0,
        };
        (voteCounts.results || []).forEach((row: any) => {
          tagCounts[row.tag] = row.count;
        });

        // Get user's voted tags if authenticated
        let userVotedTags: string[] = [];
        if (userId) {
          const userVotes = await db
            .prepare(
              "SELECT tag FROM video_tag_votes WHERE video_id = ? AND user_id = ?"
            )
            .bind(video.id, userId)
            .all();
          userVotedTags = (userVotes.results || []).map((row: any) => row.tag);
        }

        return {
          ...video,
          tagCounts,
          userVotedTags,
        };
      })
    );

    const workspace: WorkspaceWithDetails = {
      ...(workspaceResult as unknown as Workspace),
      scenes: (scenesResult.results || []) as unknown as Scene[],
      templates: (templatesResult.results || []) as unknown as PromptTemplate[],
      images: (imagesResult.results || []) as unknown as WorkspaceImage[],
      videos: videosWithVotes as unknown as VideoRecord[],
    };

    return workspace;
  } catch (error) {
    console.error("Error fetching workspace:", error);

    // Log more details for debugging
    if (error instanceof Error) {
      console.error("Error name:", error.name);
      console.error("Error message:", error.message);
      console.error("Error stack:", error.stack);
    }

    // Re-throw with more context
    throw new Error(
      `Failed to fetch workspace: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

/**
 * Create a new workspace
 */
export async function createWorkspace(
  db: D1Database,
  data: { name: string; description?: string; organizationId: string }
): Promise<Workspace> {
  const now = Date.now();

  try {
    const result = await db
      .prepare(
        "INSERT INTO workspaces (name, description, organization_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
      )
      .bind(data.name, data.description || null, data.organizationId, now, now)
      .run();

    const workspaceId = result.meta.last_row_id as number;

    // Ensure special Scene 0 exists at index 0
    await ensureSceneZeroForWorkspace(db, workspaceId);

    // Auto-create first regular scene positioned after Scene 0
    await createScene(db, workspaceId, {
      name: "Scene 1",
      description: null,
    });

    // Fetch the created workspace
    const workspace = await db
      .prepare("SELECT * FROM workspaces WHERE id = ?")
      .bind(workspaceId)
      .first();

    return workspace as unknown as Workspace;
  } catch (error) {
    console.error("Error creating workspace:", error);
    throw new Error("Failed to create workspace");
  }
}

/**
 * Update a workspace
 */
export async function updateWorkspace(
  db: D1Database,
  workspaceId: number,
  data: {
    name?: string;
    description?: string;
    emoji?: string;
    thumbnail_key?: string;
  }
): Promise<Workspace> {
  const now = Date.now();

  try {
    // Build dynamic update query
    const updates: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      updates.push("name = ?");
      values.push(data.name);
    }
    if (data.description !== undefined) {
      updates.push("description = ?");
      values.push(data.description);
    }
    if (data.emoji !== undefined) {
      updates.push("emoji = ?");
      values.push(data.emoji);
    }
    if (data.thumbnail_key !== undefined) {
      updates.push("thumbnail_key = ?");
      values.push(data.thumbnail_key);
    }

    updates.push("updated_at = ?");
    values.push(now);
    values.push(workspaceId);

    await db
      .prepare(`UPDATE workspaces SET ${updates.join(", ")} WHERE id = ?`)
      .bind(...values)
      .run();

    // Fetch the updated workspace
    const workspace = await db
      .prepare("SELECT * FROM workspaces WHERE id = ?")
      .bind(workspaceId)
      .first();

    return workspace as unknown as Workspace;
  } catch (error) {
    console.error("Error updating workspace:", error);
    throw new Error("Failed to update workspace");
  }
}

/**
 * Delete a workspace (cascade deletes templates, images, and unlinks videos)
 */
export async function deleteWorkspace(
  db: D1Database,
  workspaceId: number
): Promise<void> {
  try {
    await db
      .prepare("DELETE FROM workspaces WHERE id = ?")
      .bind(workspaceId)
      .run();
  } catch (error) {
    console.error("Error deleting workspace:", error);
    throw new Error("Failed to delete workspace");
  }
}

/**
 * Create a prompt template
 */
export async function createPromptTemplate(
  db: D1Database,
  workspaceId: number,
  data: {
    name: string;
    text: string;
    category?: string;
  }
): Promise<PromptTemplate> {
  const now = Date.now();

  try {
    // Check if a template with the same name exists in this workspace
    const existingTemplate = await db
      .prepare(
        "SELECT MAX(version) as max_version FROM prompt_templates WHERE workspace_id = ? AND name = ?"
      )
      .bind(workspaceId, data.name)
      .first();

    const version = existingTemplate?.max_version
      ? (existingTemplate.max_version as number) + 1
      : 1;

    const result = await db
      .prepare(
        "INSERT INTO prompt_templates (workspace_id, name, text, category, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        workspaceId,
        data.name,
        data.text,
        data.category || null,
        version,
        now,
        now
      )
      .run();

    const templateId = result.meta.last_row_id;

    const template = await db
      .prepare("SELECT * FROM prompt_templates WHERE id = ?")
      .bind(templateId)
      .first();

    return template as unknown as PromptTemplate;
  } catch (error) {
    console.error("Error creating prompt template:", error);
    throw new Error("Failed to create prompt template");
  }
}

/**
 * Get templates for a workspace, optionally with version history
 */
export async function getTemplates(
  db: D1Database,
  workspaceId: number
): Promise<PromptTemplate[]> {
  try {
    const result = await db
      .prepare(
        "SELECT * FROM prompt_templates WHERE workspace_id = ? ORDER BY name, version DESC"
      )
      .bind(workspaceId)
      .all();

    return (result.results || []) as unknown as PromptTemplate[];
  } catch (error) {
    console.error("Error fetching templates:", error);
    throw new Error("Failed to fetch templates");
  }
}

/**
 * Get latest version of each template
 */
export async function getLatestTemplates(
  db: D1Database,
  workspaceId: number
): Promise<PromptTemplate[]> {
  try {
    const result = await db
      .prepare(
        `
        SELECT pt.*
        FROM prompt_templates pt
        INNER JOIN (
          SELECT name, MAX(version) as max_version
          FROM prompt_templates
          WHERE workspace_id = ?
          GROUP BY name
        ) latest ON pt.name = latest.name AND pt.version = latest.max_version
        WHERE pt.workspace_id = ?
        ORDER BY pt.created_at DESC
      `
      )
      .bind(workspaceId, workspaceId)
      .all();

    return (result.results || []) as unknown as PromptTemplate[];
  } catch (error) {
    console.error("Error fetching latest templates:", error);
    throw new Error("Failed to fetch latest templates");
  }
}

/**
 * Update a prompt template (creates new version)
 */
export async function updatePromptTemplate(
  db: D1Database,
  templateId: number,
  data: { name?: string; text?: string; category?: string }
): Promise<PromptTemplate> {
  const now = Date.now();

  try {
    // Get the current template
    const currentTemplate = await db
      .prepare("SELECT * FROM prompt_templates WHERE id = ?")
      .bind(templateId)
      .first();

    if (!currentTemplate) {
      throw new Error("Template not found");
    }

    const template = currentTemplate as unknown as PromptTemplate;

    // Check if name is changing - if so, check version of new name
    const newName = data.name !== undefined ? data.name : template.name;
    const existingTemplate = await db
      .prepare(
        "SELECT MAX(version) as max_version FROM prompt_templates WHERE workspace_id = ? AND name = ?"
      )
      .bind(template.workspace_id, newName)
      .first();

    const newVersion = existingTemplate?.max_version
      ? (existingTemplate.max_version as number) + 1
      : 1;

    // Create new version
    const result = await db
      .prepare(
        "INSERT INTO prompt_templates (workspace_id, name, text, category, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        template.workspace_id,
        newName,
        data.text !== undefined ? data.text : template.text,
        data.category !== undefined ? data.category : template.category,
        newVersion,
        now,
        now
      )
      .run();

    const newTemplateId = result.meta.last_row_id;

    const newTemplate = await db
      .prepare("SELECT * FROM prompt_templates WHERE id = ?")
      .bind(newTemplateId)
      .first();

    return newTemplate as unknown as PromptTemplate;
  } catch (error) {
    console.error("Error updating prompt template:", error);
    throw new Error("Failed to update prompt template");
  }
}

/**
 * Delete a prompt template
 */
export async function deletePromptTemplate(
  db: D1Database,
  templateId: number
): Promise<void> {
  try {
    await db
      .prepare("DELETE FROM prompt_templates WHERE id = ?")
      .bind(templateId)
      .run();
  } catch (error) {
    console.error("Error deleting prompt template:", error);
    throw new Error("Failed to delete prompt template");
  }
}

/**
 * Create a workspace image
 */
export async function createWorkspaceImage(
  db: D1Database,
  workspaceId: number,
  data: { name: string; r2_key: string; url: string }
): Promise<WorkspaceImage> {
  const now = Date.now();

  try {
    const result = await db
      .prepare(
        "INSERT INTO workspace_images (workspace_id, name, r2_key, url, created_at) VALUES (?, ?, ?, ?, ?)"
      )
      .bind(workspaceId, data.name, data.r2_key, data.url, now)
      .run();

    const imageId = result.meta.last_row_id;

    const image = await db
      .prepare("SELECT * FROM workspace_images WHERE id = ?")
      .bind(imageId)
      .first();

    return image as unknown as WorkspaceImage;
  } catch (error) {
    console.error("Error creating workspace image:", error);
    throw new Error("Failed to create workspace image");
  }
}

/**
 * Delete a workspace image
 */
export async function deleteWorkspaceImage(
  db: D1Database,
  imageId: number
): Promise<WorkspaceImage | null> {
  try {
    // Get image before deleting (to return r2_key for cleanup)
    const image = await db
      .prepare("SELECT * FROM workspace_images WHERE id = ?")
      .bind(imageId)
      .first();

    if (!image) {
      return null;
    }

    await db
      .prepare("DELETE FROM workspace_images WHERE id = ?")
      .bind(imageId)
      .run();

    return image as unknown as WorkspaceImage;
  } catch (error) {
    console.error("Error deleting workspace image:", error);
    throw new Error("Failed to delete workspace image");
  }
}

/**
 * Get all scenes for a workspace
 */
export async function getScenes(
  db: D1Database,
  workspaceId: number
): Promise<Scene[]> {
  try {
    const result = await db
      .prepare(
        `
        WITH ranked_scenes AS (
          SELECT 
            s.*,
            COUNT(DISTINCT vh.id) AS video_count,
            COALESCE(SUM(CASE WHEN vtv.tag = 'selected' THEN 1 ELSE 0 END), 0) AS selected_count,
            COALESCE(SUM(CASE WHEN vtv.tag = 'funny' THEN 1 ELSE 0 END), 0) AS funny_count,
            COALESCE(SUM(CASE WHEN vtv.tag = 'best' THEN 1 ELSE 0 END), 0) AS best_count,
            COALESCE(SUM(CASE WHEN vtv.tag = 'trash' THEN 1 ELSE 0 END), 0) AS trash_count,
            CASE 
              WHEN COALESCE(SUM(CASE WHEN vtv.tag = 'selected' THEN 1 ELSE 0 END), 0) > 0 THEN 1  -- Diamond
              WHEN COALESCE(SUM(CASE WHEN vtv.tag = 'funny' THEN 1 ELSE 0 END), 0) > 0 THEN 2     -- Eyes
              WHEN COALESCE(SUM(CASE WHEN vtv.tag = 'best' THEN 1 ELSE 0 END), 0) > 0 THEN 3      -- Laugh
              WHEN COALESCE(SUM(CASE WHEN vtv.tag = 'trash' THEN 1 ELSE 0 END), 0) > 0 THEN 5     -- Trash
              ELSE 4                                                                                -- Nothing
            END AS rank
          FROM scenes s
          LEFT JOIN video_history vh ON vh.scene_id = s.id
          LEFT JOIN video_tag_votes vtv ON vtv.video_id = vh.id
          WHERE s.workspace_id = ?
          GROUP BY s.id
        )
        SELECT * FROM ranked_scenes
        ORDER BY 
          CASE WHEN is_special = 1 AND special_kind = 'scene-0' THEN 0 ELSE 1 END,
          order_index ASC,
          rank ASC,
          selected_count DESC,
          funny_count DESC,
          best_count DESC,
          trash_count ASC
      `
      )
      .bind(workspaceId)
      .all();

    return (result.results || []) as unknown as Scene[];
  } catch (error) {
    console.error("Error fetching scenes:", error);
    throw new Error("Failed to fetch scenes");
  }
}

/**
 * Get single scene with video count
 */
export async function getScene(
  db: D1Database,
  sceneId: number
): Promise<Scene | null> {
  try {
    const result = await db
      .prepare(
        `
        SELECT 
          s.*,
          COUNT(DISTINCT vh.id) as video_count
        FROM scenes s
        LEFT JOIN video_history vh ON vh.scene_id = s.id
        WHERE s.id = ?
        GROUP BY s.id
      `
      )
      .bind(sceneId)
      .first();

    return result as unknown as Scene | null;
  } catch (error) {
    console.error("Error fetching scene:", error);
    throw new Error("Failed to fetch scene");
  }
}

/**
 * Create scene (with auto-incrementing order_index)
 */
export async function createScene(
  db: D1Database,
  workspaceId: number,
  data: { name: string; description?: string | null }
): Promise<Scene> {
  const now = Date.now();

  try {
    // Get the max order_index for this workspace
    const maxOrderResult = await db
      .prepare(
        "SELECT MAX(order_index) as max_order FROM scenes WHERE workspace_id = ?"
      )
      .bind(workspaceId)
      .first();

    const nextOrderIndex = maxOrderResult?.max_order
      ? (maxOrderResult.max_order as number) + 1
      : 0;

    const result = await db
      .prepare(
        "INSERT INTO scenes (workspace_id, name, description, order_index, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .bind(
        workspaceId,
        data.name,
        data.description || null,
        nextOrderIndex,
        now,
        now
      )
      .run();

    const sceneId = result.meta.last_row_id;

    const scene = await db
      .prepare("SELECT * FROM scenes WHERE id = ?")
      .bind(sceneId)
      .first();

    return scene as unknown as Scene;
  } catch (error) {
    console.error("Error creating scene:", error);
    throw new Error("Failed to create scene");
  }
}

/**
 * Update scene (name, description, settings)
 */
export async function updateScene(
  db: D1Database,
  sceneId: number,
  data: { name?: string; description?: string | null; settings?: SceneZeroSettings }
): Promise<Scene> {
  const now = Date.now();

  try {
    // Build dynamic update query
    const updates: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      updates.push("name = ?");
      values.push(data.name);
    }
    if (data.description !== undefined) {
      updates.push("description = ?");
      values.push(data.description);
    }
    if (data.settings !== undefined) {
      updates.push("settings = ?");
      values.push(JSON.stringify(data.settings));
    }

    updates.push("updated_at = ?");
    values.push(now);
    values.push(sceneId);

    await db
      .prepare(`UPDATE scenes SET ${updates.join(", ")} WHERE id = ?`)
      .bind(...values)
      .run();

    // Fetch the updated scene
    const scene = await db
      .prepare("SELECT * FROM scenes WHERE id = ?")
      .bind(sceneId)
      .first();

    return parseSceneWithSettings(scene as unknown as Scene);
  } catch (error) {
    console.error("Error updating scene:", error);
    throw new Error("Failed to update scene");
  }
}

/**
 * Parse a scene row and deserialize the settings JSON
 */
function parseSceneWithSettings(scene: Scene): Scene {
  if (!scene) return scene;
  
  if (scene.settings && typeof scene.settings === "string") {
    try {
      scene.settings = JSON.parse(scene.settings);
    } catch {
      scene.settings = null;
    }
  }
  
  return scene;
}

/**
 * Get Scene 0 settings for a workspace
 * Returns merged settings with defaults
 */
export async function getSceneZeroSettings(
  db: D1Database,
  workspaceId: number
): Promise<SceneZeroSettings> {
  try {
    const scene = await db
      .prepare(
        "SELECT settings FROM scenes WHERE workspace_id = ? AND is_special = 1 AND special_kind = 'scene-0'"
      )
      .bind(workspaceId)
      .first();

    if (!scene || !scene.settings) {
      return { ...DEFAULT_SCENE_ZERO_SETTINGS };
    }

    const settings = typeof scene.settings === "string" 
      ? JSON.parse(scene.settings) 
      : scene.settings;

    // Merge with defaults to ensure all fields exist
    return {
      ...DEFAULT_SCENE_ZERO_SETTINGS,
      ...settings,
    };
  } catch (error) {
    console.error("Error getting Scene 0 settings:", error);
    return { ...DEFAULT_SCENE_ZERO_SETTINGS };
  }
}

/**
 * Delete scene. Videos are preserved: their scene_id is set to NULL before deletion.
 */
export async function deleteScene(
  db: D1Database,
  sceneId: number
): Promise<void> {
  try {
    // Check if scene exists and is not special
    const scene = await db
      .prepare("SELECT workspace_id, is_special FROM scenes WHERE id = ?")
      .bind(sceneId)
      .first();

    if (!scene) {
      throw new Error("Scene not found");
    }

    if ((scene.is_special as number) === 1) {
      throw new Error("Cannot delete a special scene");
    }

    const sceneCount = await db
      .prepare("SELECT COUNT(*) as count FROM scenes WHERE workspace_id = ?")
      .bind(scene.workspace_id)
      .first();

    if ((sceneCount?.count as number) <= 1) {
      throw new Error("Cannot delete the last scene in a workspace");
    }

    // Unlink videos from this scene to preserve them
    await db
      .prepare("UPDATE video_history SET scene_id = NULL WHERE scene_id = ?")
      .bind(sceneId)
      .run();

    await db.prepare("DELETE FROM scenes WHERE id = ?").bind(sceneId).run();
  } catch (error) {
    console.error("Error deleting scene:", error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Failed to delete scene");
  }
}

/**
 * Reorder scenes (update order_index for multiple scenes)
 */
export async function reorderScenes(
  db: D1Database,
  workspaceId: number,
  sceneIds: number[]
): Promise<void> {
  try {
    // Enforce special Scene 0 at index 0
    const special = await db
      .prepare(
        "SELECT id FROM scenes WHERE workspace_id = ? AND is_special = 1 AND special_kind = 'scene-0'"
      )
      .bind(workspaceId)
      .first();

    const now = Date.now();

    let ordered = sceneIds.slice();
    if (special?.id) {
      // Remove special if present and re-insert at index 0
      ordered = ordered.filter((id) => id !== (special.id as number));
      ordered.unshift(special.id as number);
    }

    for (let i = 0; i < ordered.length; i++) {
      await db
        .prepare(
          "UPDATE scenes SET order_index = ?, updated_at = ? WHERE id = ? AND workspace_id = ?"
        )
        .bind(i, now, ordered[i], workspaceId)
        .run();
    }
  } catch (error) {
    console.error("Error reordering scenes:", error);
    throw new Error("Failed to reorder scenes");
  }
}

/**
 * Ensure a workspace has Scene 0 (special intro assets) at index 0
 */
export async function ensureSceneZeroForWorkspace(
  db: D1Database,
  workspaceId: number
): Promise<void> {
  const now = Date.now();
  const existing = await db
    .prepare(
      "SELECT id FROM scenes WHERE workspace_id = ? AND is_special = 1 AND special_kind = 'scene-0'"
    )
    .bind(workspaceId)
    .first();

  if (existing) return;

  // Insert special Scene 0 at index 0
  await db
    .prepare(
      "INSERT INTO scenes (workspace_id, name, description, order_index, created_at, updated_at, is_special, special_kind) VALUES (?, 'Scene 0', 'Intro assets (video/image/audio)', 0, ?, ?, 1, 'scene-0')"
    )
    .bind(workspaceId, now, now)
    .run();

  // Shift other scenes down by 1
  await db
    .prepare(
      "UPDATE scenes SET order_index = order_index + 1, updated_at = ? WHERE workspace_id = ? AND is_special = 0"
    )
    .bind(now, workspaceId)
    .run();
}

/**
 * Scene assets CRUD
 */
export async function getSceneAssets(
  db: D1Database,
  sceneId: number
): Promise<SceneAsset[]> {
  const result = await db
    .prepare(
      "SELECT * FROM scene_assets WHERE scene_id = ? ORDER BY order_index ASC, created_at ASC"
    )
    .bind(sceneId)
    .all();
  return (result.results || []) as unknown as SceneAsset[];
}

export async function createSceneAsset(
  db: D1Database,
  sceneId: number,
  data: {
    type: "video" | "image" | "audio";
    name?: string | null;
    description?: string | null;
    r2_key: string;
    url: string;
    mime_type?: string | null;
    duration_ms?: number | null;
    width?: number | null;
    height?: number | null;
    role?: string | null;
  }
): Promise<SceneAsset> {
  const now = Date.now();

  // Get next order_index
  const maxOrder = await db
    .prepare(
      "SELECT MAX(order_index) as max_order FROM scene_assets WHERE scene_id = ?"
    )
    .bind(sceneId)
    .first();
  const nextOrder = maxOrder?.max_order
    ? (maxOrder.max_order as number) + 1
    : 0;

  const result = await db
    .prepare(
      "INSERT INTO scene_assets (scene_id, type, name, description, r2_key, url, mime_type, duration_ms, width, height, role, order_index, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(
      sceneId,
      data.type,
      data.name || null,
      data.description || null,
      data.r2_key,
      data.url,
      data.mime_type || null,
      data.duration_ms || null,
      data.width || null,
      data.height || null,
      data.role || null,
      nextOrder,
      now,
      now
    )
    .run();

  const assetId = result.meta.last_row_id as number;
  const asset = await db
    .prepare("SELECT * FROM scene_assets WHERE id = ?")
    .bind(assetId)
    .first();
  return asset as unknown as SceneAsset;
}

export async function updateSceneAsset(
  db: D1Database,
  assetId: number,
  data: {
    name?: string | null;
    description?: string | null;
    role?: string | null;
    order_index?: number;
  }
): Promise<SceneAsset> {
  const now = Date.now();

  const updates: string[] = [];
  const values: any[] = [];
  if (data.name !== undefined) {
    updates.push("name = ?");
    values.push(data.name);
  }
  if (data.description !== undefined) {
    updates.push("description = ?");
    values.push(data.description);
  }
  if (data.role !== undefined) {
    updates.push("role = ?");
    values.push(data.role);
  }
  if (data.order_index !== undefined) {
    updates.push("order_index = ?");
    values.push(data.order_index);
  }
  updates.push("updated_at = ?");
  values.push(now);
  values.push(assetId);

  await db
    .prepare(`UPDATE scene_assets SET ${updates.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();

  const asset = await db
    .prepare("SELECT * FROM scene_assets WHERE id = ?")
    .bind(assetId)
    .first();
  return asset as unknown as SceneAsset;
}

export async function deleteSceneAsset(
  db: D1Database,
  assetId: number
): Promise<void> {
  await db.prepare("DELETE FROM scene_assets WHERE id = ?").bind(assetId).run();
}

export async function reorderSceneAssets(
  db: D1Database,
  sceneId: number,
  assetIds: number[]
): Promise<void> {
  const now = Date.now();
  for (let i = 0; i < assetIds.length; i++) {
    await db
      .prepare(
        "UPDATE scene_assets SET order_index = ?, updated_at = ? WHERE id = ? AND scene_id = ?"
      )
      .bind(i, now, assetIds[i], sceneId)
      .run();
  }
}
