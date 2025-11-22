-- Drop the old video_votes table
DROP TABLE IF EXISTS video_votes;

-- Create video tag votes table for per-user tag voting
-- Each user can vote for multiple tags on the same video
CREATE TABLE IF NOT EXISTS video_tag_votes (
  video_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  tag TEXT NOT NULL CHECK(tag IN ('selected', 'funny', 'best')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (video_id, user_id, tag),
  FOREIGN KEY (video_id) REFERENCES video_history(id) ON DELETE CASCADE
);

-- Index for efficient vote count queries by video
CREATE INDEX IF NOT EXISTS idx_video_tag_votes_video_id ON video_tag_votes(video_id);

-- Index for user vote lookups
CREATE INDEX IF NOT EXISTS idx_video_tag_votes_user_id ON video_tag_votes(user_id);

-- Index for tag-based queries
CREATE INDEX IF NOT EXISTS idx_video_tag_votes_tag ON video_tag_votes(tag);













