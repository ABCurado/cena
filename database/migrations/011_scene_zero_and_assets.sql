-- Migration 011: Scene 0 (special intro assets) and scene_assets table

-- 1) Add special flags to scenes
-- Note: SQLite doesn't support IF NOT EXISTS for ALTER TABLE ADD COLUMN
-- If columns already exist, this migration will need to be adjusted

-- Add is_special column (0 = regular scene, 1 = special scene like Scene 0)
ALTER TABLE scenes ADD COLUMN is_special INTEGER NOT NULL DEFAULT 0;

-- Add special_kind column (e.g., 'scene-0' for intro assets scene)
ALTER TABLE scenes ADD COLUMN special_kind TEXT;

-- Create index for special scenes
CREATE INDEX IF NOT EXISTS idx_scenes_special ON scenes(is_special, special_kind);

-- 2) Create scene_assets table (stores video/image/audio for a scene with ordering)
CREATE TABLE IF NOT EXISTS scene_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scene_id INTEGER NOT NULL,
  type TEXT NOT NULL,                 -- 'video' | 'image' | 'audio'
  name TEXT,
  description TEXT,
  r2_key TEXT NOT NULL,
  url TEXT NOT NULL,
  mime_type TEXT,
  duration_ms INTEGER,                -- for audio/video if known
  width INTEGER,                      -- for images/videos if known
  height INTEGER,
  role TEXT,                          -- optional semantic role: 'default-intro', 'bgm', etc.
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (scene_id) REFERENCES scenes(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_scene_assets_scene ON scene_assets(scene_id, order_index);
CREATE INDEX IF NOT EXISTS idx_scene_assets_type ON scene_assets(type);

-- 3) Data backfill: Create Scene 0 for each workspace that doesn't have it yet
-- Insert Scene 0 per workspace if no special 'scene-0' exists
INSERT INTO scenes (workspace_id, name, description, order_index, created_at, updated_at, is_special, special_kind)
SELECT w.id, 'Scene 0', 'Intro assets (video/image/audio)', 0, w.created_at, w.updated_at, 1, 'scene-0'
FROM workspaces w
WHERE NOT EXISTS (
  SELECT 1 FROM scenes s
  WHERE s.workspace_id = w.id AND s.is_special = 1 AND s.special_kind = 'scene-0'
);

-- Bump order_index of existing non-special scenes in workspaces where Scene 0 was created
UPDATE scenes
SET order_index = order_index + 1
WHERE is_special = 0
  AND workspace_id IN (
    SELECT w.id FROM workspaces w
    WHERE EXISTS (
      SELECT 1 FROM scenes s0
      WHERE s0.workspace_id = w.id AND s0.is_special = 1 AND s0.special_kind = 'scene-0'
    )
  );


