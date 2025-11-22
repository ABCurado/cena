-- Check unfinished video tasks in local database
-- Shows count of tasks with status 'pending' or 'processing'

SELECT 
  status,
  COUNT(*) as count,
  MIN(created_at) as oldest_task_timestamp,
  MAX(created_at) as newest_task_timestamp
FROM video_tasks
WHERE status IN ('pending', 'processing')
GROUP BY status;




