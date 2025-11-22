-- Create video votes table for per-user voting
CREATE TABLE IF NOT EXISTS video_votes (
  video_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (video_id, user_id),
  FOREIGN KEY (video_id) REFERENCES video_history(id) ON DELETE CASCADE
);

-- Index for efficient vote count queries
CREATE INDEX IF NOT EXISTS idx_video_votes_video_id ON video_votes(video_id);

-- Index for user vote lookups
CREATE INDEX IF NOT EXISTS idx_video_votes_user_id ON video_votes(user_id);













