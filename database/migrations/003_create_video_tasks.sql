-- Video generation tasks table
-- Tracks async video generation with status polling support

CREATE TABLE IF NOT EXISTS video_tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  prompt TEXT NOT NULL,
  model TEXT NOT NULL,
  resolution TEXT NOT NULL,
  duration INTEGER NOT NULL,
  status TEXT NOT NULL, -- 'pending', 'processing', 'completed', 'failed'
  error_message TEXT,
  video_url TEXT,
  r2_key TEXT,
  workspace_id INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  completed_at INTEGER
);

-- Index for user + status queries (for concurrent limit checks and active task fetching)
CREATE INDEX IF NOT EXISTS idx_video_tasks_user_status ON video_tasks(user_id, status);

-- Index for created_at queries (for ordering)
CREATE INDEX IF NOT EXISTS idx_video_tasks_created ON video_tasks(created_at DESC);

