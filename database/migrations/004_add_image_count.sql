-- Add image_count column to track image-to-video generations
-- This allows UI to show which videos used reference images

ALTER TABLE video_tasks ADD COLUMN image_count INTEGER DEFAULT 0;


