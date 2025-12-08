-- Add has_audio column to video_history table
-- This tracks whether a generated video includes audio

ALTER TABLE video_history ADD COLUMN has_audio INTEGER DEFAULT 0;

-- Set has_audio = 1 for videos from models that support/generate audio
-- These models either always generate audio or support audio generation:
-- - wan-2.5: Native audio, always generated
-- - google-veo-3.1: Supports audio generation
-- - google-veo-3.1-fast: Supports audio generation  
-- - ltx-2-fast: Supports audio generation
-- - ltx-2-pro: Supports audio generation
UPDATE video_history 
SET has_audio = 1 
WHERE model IN ('wan-2.5', 'google-veo-3.1', 'google-veo-3.1-fast', 'ltx-2-fast', 'ltx-2-pro');

