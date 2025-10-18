-- Migration: Add video tags
-- Adds a tag column to video_history table for categorizing videos

-- Add tag column (nullable, must be one of: 'selected', 'funny', 'best')
ALTER TABLE video_history ADD COLUMN tag TEXT CHECK(tag IN ('selected', 'funny', 'best'));

-- Add index for efficient tag-based queries
CREATE INDEX IF NOT EXISTS idx_video_tag ON video_history(tag);

