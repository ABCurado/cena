-- Migration: Add video tags
-- Adds a tag column to video_history table for categorizing videos
--
-- IMPORTANT: The tag column is already defined in 000_schema.sql (for new databases).
-- This migration is kept for:
-- 1. Ensuring the index exists (idempotent with IF NOT EXISTS)
-- 2. Historical migration tracking
-- 3. Backward compatibility with databases created before 000_schema.sql existed
--
-- Note: If you get a "duplicate column" error, it means the column already exists
-- from 000_schema.sql. The column is already present, so this migration can be
-- safely marked as applied manually if needed.

-- Only create the index (idempotent - safe to run multiple times)
-- The column creation is handled by 000_schema.sql for new databases,
-- or should already exist from previous runs of this migration
CREATE INDEX IF NOT EXISTS idx_video_tag ON video_history(tag);

