-- Video Generation History Schema
--
-- IMPORTANT: This is the BASE SCHEMA for new databases.
-- Before creating a migration that adds columns or indexes, CHECK THIS FILE FIRST!
--
-- Columns defined in video_history:
--   - id (PRIMARY KEY)
--   - user_id, username, user_avatar
--   - prompt, video_url, r2_key
--   - model (with default 'unknown')
--   - workspace_id (FK to workspaces, ON DELETE SET NULL)
--   - scene_id (FK to scenes, ON DELETE SET NULL)
--   - tag (CHECK constraint: 'selected', 'funny', 'best')
--   - created_at
--
-- Indexes defined:
--   - idx_created_at (on created_at DESC)
--   - idx_user_id (on user_id)
--   - idx_model (on model)
--   - idx_video_tag (on tag)
--   - idx_video_history_workspace (on workspace_id)
--   - idx_video_history_scene (on scene_id)
--
-- DO NOT add these columns/indexes in migrations - they already exist here!
-- See database/MIGRATION_GUIDE.md for more information.

CREATE TABLE IF NOT EXISTS video_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  user_avatar TEXT,
  prompt TEXT NOT NULL,
  video_url TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT 'unknown',
  workspace_id INTEGER REFERENCES workspaces(id) ON DELETE SET NULL,
  scene_id INTEGER REFERENCES scenes(id) ON DELETE SET NULL,
  tag TEXT CHECK(tag IN ('selected', 'funny', 'best')),
  created_at INTEGER NOT NULL,
  UNIQUE(r2_key)
);

-- Index for faster queries (newest first)
CREATE INDEX IF NOT EXISTS idx_created_at ON video_history(created_at DESC);

-- Index for user lookups (for future org features)
CREATE INDEX IF NOT EXISTS idx_user_id ON video_history(user_id);

-- Index for model-based queries
CREATE INDEX IF NOT EXISTS idx_model ON video_history(model);

-- Index for tag-based queries
CREATE INDEX IF NOT EXISTS idx_video_tag ON video_history(tag);

-- Index for workspace lookups
CREATE INDEX IF NOT EXISTS idx_video_history_workspace ON video_history(workspace_id);

-- Index for scene lookups
CREATE INDEX IF NOT EXISTS idx_video_history_scene ON video_history(scene_id);
