-- Centralized error log for video generation
-- Captures all errors from queue consumer, cron jobs, and API routes

CREATE TABLE IF NOT EXISTS generation_errors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT,                    -- Reference to video_tasks.id (nullable for system errors)
  user_id TEXT,                    -- Who triggered it (nullable for system/cron errors)
  error_type TEXT NOT NULL,        -- 'api_error', 'timeout', 'content_moderation', 'config_error', 'system_error', 'provider_error'
  error_message TEXT NOT NULL,     -- The actual error message
  model TEXT,                      -- Model that was used
  source TEXT NOT NULL,            -- Where it happened: 'queue_consumer', 'cron', 'requeue', 'api_route'
  created_at INTEGER NOT NULL
);

-- Index for querying errors by time
CREATE INDEX IF NOT EXISTS idx_generation_errors_created ON generation_errors(created_at DESC);

-- Index for querying errors by task
CREATE INDEX IF NOT EXISTS idx_generation_errors_task ON generation_errors(task_id);

-- Index for querying errors by type
CREATE INDEX IF NOT EXISTS idx_generation_errors_type ON generation_errors(error_type);
