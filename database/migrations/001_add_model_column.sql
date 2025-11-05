-- Migration: Add model column to track which AI model generated each video
-- Date: 2025-10-07
-- 
-- IMPORTANT: This migration is now mostly redundant because:
-- 1. The model column is included in 000_schema.sql (for new databases)
-- 2. Existing databases should already have this column from when this migration first ran
--
-- However, we keep this migration for:
-- 1. Ensuring the index exists (idempotent with IF NOT EXISTS)
-- 2. Historical migration tracking
--
-- Note: If you get a "duplicate column" error, it means the column already exists
-- from 000_schema.sql or a previous run. The column is already present, so this
-- migration can be safely marked as applied manually if needed.

-- Only create the index (idempotent - safe to run multiple times)
-- The column creation is handled by 000_schema.sql for new databases,
-- or should already exist from previous runs of this migration
CREATE INDEX IF NOT EXISTS idx_model ON video_history(model);

