-- Fix has_audio for historical videos from Sora and Wan models
-- These models generate audio but weren't tagged in the initial migration

UPDATE video_history 
SET has_audio = 1 
WHERE model IN ('sora-2', 'sora-2-pro-720p', 'wan-2.5')
  AND has_audio = 0;

