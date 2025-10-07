-- Migration: Add model column to track which AI model generated each video
-- Date: 2025-10-07

-- Add model column with default value 'unknown' for existing records
ALTER TABLE video_history ADD COLUMN model TEXT NOT NULL DEFAULT 'unknown';

-- Create index for model-based queries (useful for filtering by model in the future)
CREATE INDEX IF NOT EXISTS idx_model ON video_history(model);

