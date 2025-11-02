# Cron Jobs Documentation

This document describes the scheduled cron jobs running in the Cena application.

## Stuck Video Cleanup Cron

### Overview

A scheduled job that runs every 15 minutes to check for videos that have been stuck in "processing" status for more than 10 minutes and marks them as failed.

### Configuration

**Worker**: `cena-video-processor`  
**Schedule**: `*/15 * * * *` (Every 15 minutes)  
**Handler**: `scheduled` event in `workers/video-processor.ts`

### What It Does

1. **Queries for stuck videos:**

   ```sql
   SELECT * FROM video_tasks
   WHERE status = "processing"
   AND created_at < (now - 10 minutes)
   ```

2. **Updates each stuck video:**

   ```sql
   UPDATE video_tasks
   SET status = "failed",
       error_message = "Video generation timed out after X minutes",
       updated_at = now
   WHERE id = ?
   ```

3. **Logs results:**
   - Number of stuck videos found
   - Each video being marked as failed
   - Success/failure of the operation

### Why This Is Needed

Video generation should typically complete within 1-10 minutes depending on the model. If a video is still "processing" after 10 minutes, it likely means:

- The Runware API encountered an error but didn't fail properly
- The queue consumer crashed mid-processing
- A network timeout occurred
- The R2 upload got stuck

This cron job acts as a safety net to:

- ✅ Prevent videos from being stuck in limbo forever
- ✅ Free up user's concurrent video slots
- ✅ Provide clear feedback that generation failed
- ✅ Allow users to retry the generation

### Monitoring

#### View Cron Logs

```bash
# Real-time logs
npx wrangler tail cena-video-processor

# Look for lines starting with [Cron]
```

#### Expected Log Output

**When no stuck videos are found:**

```
[Cron] 🕐 Running stuck video check...
[Cron] Checking for videos processing longer than 10 minutes...
[Cron] No stuck videos found
[Cron] ✅ Stuck video check completed
```

**When stuck videos are found:**

```
[Cron] 🕐 Running stuck video check...
[Cron] Checking for videos processing longer than 10 minutes...
[Cron] Found 2 stuck video(s)
[Cron] Marking task abc-123 as failed (processing for 12 minutes)
[Cron] ✅ Task abc-123 marked as failed
[Cron] Marking task def-456 as failed (processing for 15 minutes)
[Cron] ✅ Task def-456 marked as failed
[Cron] Successfully processed 2 stuck video(s)
[Cron] ✅ Stuck video check completed
```

### Testing the Cron Job

#### Manual Trigger (for testing)

```bash
# Trigger the cron manually via Cloudflare API
curl -X POST "https://api.cloudflare.com/client/v4/accounts/{account_id}/workers/scripts/cena-video-processor/schedules/test" \
  -H "Authorization: Bearer {api_token}"
```

Or use wrangler (if available in your version):

```bash
npx wrangler triggers deploy --cron "*/15 * * * *" --name cena-video-processor
```

#### Simulate a Stuck Video (for testing)

1. **Manually create a stuck task in D1:**

   ```bash
   npx wrangler d1 execute cena-history --command "
   INSERT INTO video_tasks (id, user_id, prompt, model, resolution, duration, status, created_at, updated_at)
   VALUES (
     'test-stuck-video',
     'test-user',
     'Test stuck video',
     'vidu-q2',
     '1080p',
     5,
     'processing',
     $(date -d '20 minutes ago' +%s%3N),  -- 20 minutes ago
     $(date +%s%3N)
   );
   "
   ```

2. **Wait up to 15 minutes** for the cron to run (or trigger manually)

3. **Verify the task was marked as failed:**

   ```bash
   npx wrangler d1 execute cena-history --command "
   SELECT status, error_message FROM video_tasks WHERE id = 'test-stuck-video';
   "
   ```

   Expected output:

   ```
   status: "failed"
   error_message: "Video generation timed out after 20 minutes"
   ```

### Configuration Details

**File**: `wrangler.consumer.jsonc`

```jsonc
{
  "name": "cena-video-processor",
  "triggers": {
    "crons": ["*/15 * * * *"]
  }
}
```

**Cron Expression**: `*/15 * * * *`

- `*/15` - Every 15 minutes
- `*` - Every hour
- `*` - Every day of month
- `*` - Every month
- `*` - Every day of week

### Customization

#### Change Frequency

To run every 10 minutes:

```jsonc
"crons": ["*/10 * * * *"]
```

To run every hour:

```jsonc
"crons": ["0 * * * *"]
```

To run every day at midnight:

```jsonc
"crons": ["0 0 * * *"]
```

#### Change Timeout Threshold

Edit `workers/video-processor.ts`:

```typescript
// Change from 10 minutes to 15 minutes
const fifteenMinutesAgo = now - 15 * 60 * 1000;
```

### Troubleshooting

#### Cron Not Running

1. **Check if cron is configured:**

   ```bash
   npx wrangler deploy --config wrangler.consumer.jsonc
   ```

   Look for: `schedule: */15 * * * *` in deployment output

2. **Check Cloudflare dashboard:**

   - Go to Workers & Pages → `cena-video-processor`
   - Click "Triggers" tab
   - Verify "Cron Triggers" section shows the schedule

3. **Check logs for errors:**
   ```bash
   npx wrangler tail cena-video-processor
   ```

#### Cron Running But Not Marking Videos

1. **Verify database connection:**

   - Check that `env.DB` binding is configured
   - Test D1 database access

2. **Check query logic:**

   - Verify timestamps are in correct format (milliseconds)
   - Check that `created_at` column exists in `video_tasks` table

3. **Test query manually:**
   ```bash
   npx wrangler d1 execute cena-history --command "
   SELECT id, status, created_at FROM video_tasks
   WHERE status = 'processing' AND created_at < $(date -d '10 minutes ago' +%s%3N);
   "
   ```

### Best Practices

1. **Monitor cron execution:**

   - Set up alerts for cron failures
   - Review logs weekly to check for patterns

2. **Adjust timeout based on usage:**

   - If videos regularly take 8-9 minutes, increase timeout to 12 minutes
   - If videos always complete in < 5 minutes, decrease to 8 minutes

3. **Consider notifications:**
   - Send notifications to admins when videos are marked as failed
   - Alert users via email if their video timed out

### Future Enhancements

Potential improvements to consider:

1. **Exponential timeouts:**

   - Different timeouts for different models
   - Longer timeout for HD videos

2. **Retry mechanism:**

   - Automatically retry timed-out videos once
   - Track retry attempts

3. **Metrics tracking:**

   - Count how many videos timeout per day
   - Identify problematic models

4. **Dead letter queue processing:**
   - Separate cron to check the dead letter queue
   - Attempt recovery or notification

### Related Files

- `workers/video-processor.ts` - Cron handler implementation
- `wrangler.consumer.jsonc` - Cron schedule configuration
- `database/migrations/003_create_video_tasks.sql` - Video tasks table schema

### References

- [Cloudflare Cron Triggers Documentation](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- [Cloudflare Workers Scheduled Events](https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/)
- [Cron Expression Reference](https://crontab.guru/)
