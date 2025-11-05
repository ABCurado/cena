-- Scenes Feature Implementation
-- Migration 006: Create scenes table and add scene_id to video tables

-- Create scenes table (narrative chapters within workspaces)
CREATE TABLE IF NOT EXISTS scenes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_scenes_workspace ON scenes(workspace_id, order_index);

-- Note: scene_id column and idx_video_history_scene index are already
-- defined in 000_schema.sql for video_history table, so we don't add them here
-- to avoid duplicate column errors.

-- Add scene_id to video_tasks (nullable initially for backward compatibility)
-- Note: New tasks will always have scene_id, but existing tasks may not
ALTER TABLE video_tasks ADD COLUMN scene_id INTEGER REFERENCES scenes(id) ON DELETE CASCADE;

-- Create index for video_history (already exists in base schema, but idempotent)
CREATE INDEX IF NOT EXISTS idx_video_history_scene ON video_history(scene_id);
CREATE INDEX IF NOT EXISTS idx_video_tasks_scene ON video_tasks(scene_id);

-- Data Migration: Create default "Scene 1" for existing workspaces
-- This ensures all existing workspaces have at least one scene

-- For each existing workspace, create a "Scene 1"
INSERT INTO scenes (workspace_id, name, description, order_index, created_at, updated_at)
SELECT 
  id as workspace_id,
  'Scene 1' as name,
  NULL as description,
  0 as order_index,
  created_at,
  updated_at
FROM workspaces
WHERE NOT EXISTS (
  SELECT 1 FROM scenes WHERE scenes.workspace_id = workspaces.id
);

-- Update existing video_history records to link to their workspace's first scene
UPDATE video_history
SET scene_id = (
  SELECT MIN(id) 
  FROM scenes 
  WHERE scenes.workspace_id = video_history.workspace_id
)
WHERE scene_id IS NULL 
  AND workspace_id IS NOT NULL;

-- Update existing video_tasks records to link to their workspace's first scene
UPDATE video_tasks
SET scene_id = (
  SELECT MIN(id) 
  FROM scenes 
  WHERE scenes.workspace_id = video_tasks.workspace_id
)
WHERE scene_id IS NULL 
  AND workspace_id IS NOT NULL;

