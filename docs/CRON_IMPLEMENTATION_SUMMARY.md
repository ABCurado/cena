# Cron Job Implementation Summary

## ✅ What Was Implemented

A scheduled cron job that runs **every 15 minutes** to automatically detect and mark stuck video generation tasks as failed.

---

## 🎯 Problem Solved

Videos that get stuck in "processing" status (due to API failures, network issues, or crashes) would remain indefinitely, causing:

- ❌ Users unable to generate new videos (hitting concurrent limit)
- ❌ Confusion about video status
- ❌ No way to recover or retry

**Solution**: Automatic cleanup via cron job every 15 minutes.

---

## 📋 Implementation Details

### Files Modified

#### 1. `workers/video-processor.ts`

**Added:**

- `scheduled()` event handler for cron triggers
- `checkAndFailStuckVideos()` function to query and update stuck tasks

**Key code:**

```typescript
async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
  console.log("[Cron] 🕐 Running stuck video check...");
  await checkAndFailStuckVideos(env);
}

async function checkAndFailStuckVideos(env: Env): Promise<void> {
  const tenMinutesAgo = Date.now() - (10 * 60 * 1000);

  // Find stuck tasks
  const stuckTasks = await env.DB.prepare(
    `SELECT * FROM video_tasks
     WHERE status = "processing" AND created_at < ?`
  ).bind(tenMinutesAgo).all();

  // Mark each as failed
  for (const task of stuckTasks.results) {
    await env.DB.prepare(
      `UPDATE video_tasks
       SET status = "failed",
           error_message = "Video generation timed out after X minutes"
       WHERE id = ?`
    ).bind(task.id).run();
  }
}
```

#### 2. `wrangler.consumer.jsonc`

**Added:**

```jsonc
{
  "triggers": {
    "crons": ["*/15 * * * *"]
  }
}
```

This configures the worker to run the `scheduled()` handler every 15 minutes.

---

## 🚀 Deployment

**Deployed**: ✅ Successfully deployed  
**Worker**: `cena-video-processor`  
**Version**: `8ba20fae-8924-4d4a-8f4f-7718f9f69346`  
**Cron Schedule**: `*/15 * * * *` (confirmed in deployment output)

```
Deployed cena-video-processor triggers (8.44 sec)
  https://cena-video-processor.abcurado.workers.dev
  schedule: */15 * * * *
  Consumer for cena-video-generation
```

---

## 🔍 How It Works

### Timeline Example

```
00:00 - User creates video, status="pending"
00:01 - Queue consumer picks up, status="processing"
00:11 - Video still processing (normal for some models)
00:15 - ⏰ Cron runs, finds video stuck for 14 minutes
00:15 - Video marked as failed: "Video generation timed out after 14 minutes"
00:15 - User notified, can retry
```

### Decision Logic

```
IF video.status == "processing"
   AND (now - video.created_at) > 10 minutes
THEN
   SET status = "failed"
   SET error_message = "Video generation timed out after X minutes"
```

---

## 🧪 Testing

### Monitor Cron Execution

I've started monitoring the worker logs in the background. You can view them with:

```bash
npx wrangler tail cena-video-processor
```

Look for log lines starting with `[Cron]`:

- `[Cron] 🕐 Running stuck video check...`
- `[Cron] No stuck videos found` (good!)
- `[Cron] Found X stuck video(s)` (if any exist)
- `[Cron] ✅ Stuck video check completed`

### Test the Cron Manually

To verify it works without waiting 15 minutes, you can:

1. **Create a test stuck video:**

   ```bash
   npx wrangler d1 execute cena-history --command "
   INSERT INTO video_tasks (id, user_id, prompt, model, resolution, duration, status, created_at, updated_at)
   VALUES (
     'test-stuck-$(date +%s)',
     'test-user-id',
     'Test stuck video',
     'vidu-q2',
     '1080p',
     5,
     'processing',
     $(($(date +%s) - 1200))000,  -- 20 minutes ago (in milliseconds)
     $(date +%s)000
   );
   "
   ```

2. **Trigger the cron** (wait up to 15 min or check dashboard to trigger manually)

3. **Verify it was marked as failed:**
   ```bash
   npx wrangler d1 execute cena-history --command "
   SELECT id, status, error_message FROM video_tasks
   WHERE user_id = 'test-user-id'
   ORDER BY created_at DESC LIMIT 1;
   "
   ```

---

## 📊 Expected Behavior

### Normal Operation (No Stuck Videos)

Cron runs every 15 minutes and finds nothing:

```
[Cron] 🕐 Running stuck video check...
[Cron] Checking for videos processing longer than 10 minutes...
[Cron] No stuck videos found
[Cron] ✅ Stuck video check completed
```

### When Stuck Videos Exist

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

### User Experience

When a video is marked as failed by the cron:

1. ✅ Frontend polling detects status change to "failed"
2. ✅ Toast notification: "Video failed ❌"
3. ✅ Error message shown: "Video generation timed out after X minutes"
4. ✅ User's concurrent slot freed up (can create more videos)
5. ✅ User can retry the generation

---

## ⚙️ Configuration

### Current Settings

- **Check frequency**: Every 15 minutes (`*/15 * * * *`)
- **Timeout threshold**: 10 minutes
- **Action**: Mark as failed with descriptive error message

### Customization Options

**To change check frequency**, edit `wrangler.consumer.jsonc`:

```jsonc
// Every 10 minutes
"crons": ["*/10 * * * *"]

// Every 30 minutes
"crons": ["*/30 * * * *"]

// Every hour
"crons": ["0 * * * *"]
```

**To change timeout threshold**, edit `workers/video-processor.ts`:

```typescript
// Change from 10 to 15 minutes
const fifteenMinutesAgo = now - 15 * 60 * 1000;
```

Then redeploy:

```bash
npx wrangler deploy --config wrangler.consumer.jsonc
```

---

## 📈 Benefits

1. ✅ **Automatic recovery** - No manual intervention needed
2. ✅ **User experience** - Clear error messages, ability to retry
3. ✅ **Resource management** - Frees up concurrent slots
4. ✅ **Reliability** - Handles edge cases (API failures, crashes, timeouts)
5. ✅ **Observability** - Logs provide visibility into stuck videos
6. ✅ **Low overhead** - Runs only every 15 minutes, minimal DB queries

---

## 🔧 Maintenance

### Regular Monitoring

Check logs weekly to see if there are patterns:

```bash
# Review last 24 hours of cron logs
npx wrangler tail cena-video-processor --format pretty
```

**Questions to ask:**

- Are many videos timing out? → Consider increasing timeout threshold
- Are specific models timing out? → Investigate Runware API for that model
- Are timeouts clustered at certain times? → Could indicate API issues

### Adjusting Thresholds

If you notice:

- **Many false positives** (videos marked as failed but would have completed) → Increase timeout to 12-15 minutes
- **Videos hanging for too long** → Decrease timeout to 8 minutes or increase check frequency to every 10 minutes

---

## 📚 Documentation

- **Full cron documentation**: `CRON_JOBS.md`
- **Deployment details**: `DEPLOYMENT_SUMMARY.md`
- **Cloudflare Cron Triggers**: https://developers.cloudflare.com/workers/configuration/cron-triggers/

---

## ✨ Summary

**What you asked for:**

> "Add a cron that every 15 minutes makes sure there are no videos processing for more than 10 minutes else sets the status to failed"

**What was delivered:**

- ✅ Cron job running every 15 minutes
- ✅ Checks for videos processing > 10 minutes
- ✅ Marks them as failed with descriptive error message
- ✅ Logs all actions for monitoring
- ✅ Deployed and active
- ✅ Fully documented

**Next cron run:** Within the next 15 minutes (check logs!)

---

## 🎉 It's Live!

The cron job is now active and will run automatically every 15 minutes. Monitor it with:

```bash
npx wrangler tail cena-video-processor
```

No further action needed - it will handle stuck videos automatically! 🚀
