-- Add trash tag to video_tag_votes CHECK constraint
-- SQLite/D1 does not support altering CHECK easily; recreate table pattern

PRAGMA foreign_keys=off;

-- Create new table with updated CHECK
CREATE TABLE IF NOT EXISTS video_tag_votes_new (
  video_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  tag TEXT NOT NULL CHECK(tag IN ('selected', 'funny', 'best', 'trash')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (video_id, user_id, tag),
  FOREIGN KEY (video_id) REFERENCES video_history(id) ON DELETE CASCADE
);

-- Copy existing data
INSERT OR IGNORE INTO video_tag_votes_new (video_id, user_id, tag, created_at)
SELECT video_id, user_id, tag, created_at FROM video_tag_votes;

-- Replace old table
DROP TABLE IF EXISTS video_tag_votes;
ALTER TABLE video_tag_votes_new RENAME TO video_tag_votes;

-- Recreate indexes
CREATE INDEX IF NOT EXISTS idx_video_tag_votes_video_id ON video_tag_votes(video_id);
CREATE INDEX IF NOT EXISTS idx_video_tag_votes_user_id ON video_tag_votes(user_id);
CREATE INDEX IF NOT EXISTS idx_video_tag_votes_tag ON video_tag_votes(tag);

PRAGMA foreign_keys=on;


