-- Migration: Update video_history.scene_id FK to ON DELETE SET NULL
-- D1/SQLite requires table rebuild to change foreign keys
-- Note: D1 doesn't support BEGIN TRANSACTION in SQL, but operations are atomic

PRAGMA foreign_keys=off;

-- Create new table with desired FK behavior
CREATE TABLE IF NOT EXISTS video_history_new (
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

-- Copy data from old table
INSERT INTO video_history_new (
  id,
  user_id,
  username,
  user_avatar,
  prompt,
  video_url,
  r2_key,
  model,
  workspace_id,
  scene_id,
  tag,
  created_at
)
SELECT 
  id,
  user_id,
  username,
  user_avatar,
  prompt,
  video_url,
  r2_key,
  model,
  workspace_id,
  scene_id,
  tag,
  created_at
FROM video_history;

-- Drop old indexes
DROP INDEX IF EXISTS idx_created_at;
DROP INDEX IF EXISTS idx_user_id;
DROP INDEX IF EXISTS idx_model;
DROP INDEX IF EXISTS idx_video_tag;
DROP INDEX IF EXISTS idx_video_history_workspace;
DROP INDEX IF EXISTS idx_video_history_scene;

-- Replace old table
DROP TABLE video_history;
ALTER TABLE video_history_new RENAME TO video_history;

-- Recreate indexes
CREATE INDEX IF NOT EXISTS idx_created_at ON video_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_id ON video_history(user_id);
CREATE INDEX IF NOT EXISTS idx_model ON video_history(model);
CREATE INDEX IF NOT EXISTS idx_video_tag ON video_history(tag);
CREATE INDEX IF NOT EXISTS idx_video_history_workspace ON video_history(workspace_id);
CREATE INDEX IF NOT EXISTS idx_video_history_scene ON video_history(scene_id);

PRAGMA foreign_keys=on;


