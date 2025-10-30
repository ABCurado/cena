-- Video Generation History Schema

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
