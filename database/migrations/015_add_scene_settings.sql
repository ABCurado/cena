-- Migration 015: Add settings column to scenes table
-- Stores JSON settings for Scene 0 (e.g., max_video_file_size_mb, enable_max_file_size)

-- Add settings column (JSON stored as TEXT)
ALTER TABLE scenes ADD COLUMN settings TEXT;

-- Default settings for existing Scene 0 scenes
-- Note: SQLite doesn't support UPDATE with JSON functions in all versions,
-- so we set a default JSON object for Scene 0 scenes
UPDATE scenes 
SET settings = '{"max_video_file_size_mb": 100, "enable_max_file_size": false}'
WHERE is_special = 1 AND special_kind = 'scene-0';

