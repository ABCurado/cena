-- Clean up unfinished video tasks from local database
-- This deletes tasks with status 'pending' or 'processing'

-- Delete unfinished tasks
DELETE FROM video_tasks
WHERE status IN ('pending', 'processing');

