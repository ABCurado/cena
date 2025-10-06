-- Video Generation History Schema

CREATE TABLE IF NOT EXISTS video_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  user_avatar TEXT,
  prompt TEXT NOT NULL,
  video_url TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(r2_key)
);

-- Index for faster queries (newest first)
CREATE INDEX IF NOT EXISTS idx_created_at ON video_history(created_at DESC);

-- Index for user lookups (for future org features)
CREATE INDEX IF NOT EXISTS idx_user_id ON video_history(user_id);
