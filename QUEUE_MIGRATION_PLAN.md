# Migration to Cloudflare Queues for Reliable Video Processing

## Problem Analysis

**Current Implementation (BROKEN):**

```
User Request → Worker → waitUntil(process 10min task)
                      ↓ (Worker dies after 30s)
                      ❌ Task never completes
```

**Root Cause:**

- `waitUntil()` only extends Worker lifetime to ~30 seconds
- Video generation takes 1-10 minutes
- Worker terminates, killing the background task
- No retry mechanism, tasks get stuck

## Correct Architecture: Cloudflare Queues

```
┌─────────────┐      ┌──────────┐      ┌─────────────────┐
│   User      │─────→│  Worker  │─────→│  Queue Message  │
│  Request    │      │   (API)  │      │   (Task Info)   │
└─────────────┘      └──────────┘      └─────────────────┘
                           ↓                      ↓
                     Returns taskId          Enqueued
                      immediately                ↓
                                          ┌─────────────┐
                                          │   Consumer  │
                                          │   Worker    │←─┐
                                          └─────────────┘  │
                                                ↓          │
                                    ┌──────────────────┐  │
                                    │  Process Video   │  │
                                    │  (Poll Runware)  │  │ Retry
                                    │  Upload to R2    │  │ on
                                    │  Update D1       │  │ Failure
                                    └──────────────────┘  │
                                                ↓         │
                                          Success or ─────┘
                                          Retry (auto)
```

## Implementation Steps

### 1. Update wrangler.jsonc - Add Queue Binding

```jsonc
{
  "main": ".open-next/worker.js",
  "name": "cena",
  "queues": {
    "producers": [
      {
        "binding": "VIDEO_QUEUE",
        "queue": "cena-video-generation"
      }
    ],
    "consumers": [
      {
        "queue": "cena-video-generation",
        "max_batch_size": 1,
        "max_batch_timeout": 30,
        "max_retries": 3,
        "dead_letter_queue": "cena-video-failed"
      }
    ]
  }
  // ... existing r2_buckets, d1_databases, etc.
}
```

### 2. Create the Queues

```bash
# Create main processing queue
npx wrangler queues create cena-video-generation

# Create dead letter queue for failed tasks
npx wrangler queues create cena-video-failed
```

### 3. Update Generate Video API (Producer)

**File**: `app/api/generate-video/route.ts`

**Changes:**

- Remove `ctx.waitUntil()` call
- Send message to queue instead
- Queue will handle the processing

```typescript
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    const user = await currentUser();
    const body = await request.json();
    const { prompt, model, resolution, duration, workspace_id } =
      requestSchema.parse(body);

    const { env } = getCloudflareContext();
    const db = env.DB;
    const videoQueue = env.VIDEO_QUEUE; // Queue binding

    // Check concurrent limit (same as before)
    const activeCount = await checkConcurrentLimit(db, userId);
    if (activeCount >= 5) {
      return NextResponse.json(
        { error: "Max 5 concurrent videos" },
        { status: 429 }
      );
    }

    // Create task record
    const taskId = crypto.randomUUID();
    const now = Date.now();
    await db
      .prepare(`INSERT INTO video_tasks (...) VALUES (...)`)
      .bind(
        taskId,
        userId,
        prompt,
        model,
        resolution,
        duration,
        "pending",
        workspace_id,
        now,
        now
      )
      .run();

    // Send to queue instead of waitUntil
    await videoQueue.send({
      taskId,
      userId,
      username: user.username || user.firstName || "Anonymous",
      userAvatar: user.imageUrl,
      prompt,
      model,
      resolution,
      duration,
      workspaceId: workspace_id,
    });

    // Return immediately
    return NextResponse.json({
      success: true,
      taskId,
      status: "pending",
      message: "Video generation queued",
    });
  } catch (error) {
    // Error handling
  }
}
```

### 4. Create Queue Consumer Worker

**File**: `workers/video-processor.ts` (new file)

This is a **separate Worker** that consumes queue messages:

```typescript
import { generateRunwareVideo } from "@/lib/services/runware";
import { uploadVideoToR2 } from "@/lib/services/r2";

interface Env {
  DB: D1Database;
  R2_BUCKET: R2Bucket;
  VIDEO_QUEUE: Queue;
  RUNWARE_API_KEY: string;
}

interface VideoTaskMessage {
  taskId: string;
  userId: string;
  username: string;
  userAvatar: string;
  prompt: string;
  model: string;
  resolution: string;
  duration: number;
  workspaceId?: number;
}

export default {
  async queue(batch: MessageBatch<VideoTaskMessage>, env: Env): Promise<void> {
    for (const message of batch.messages) {
      try {
        await processVideoTask(message.body, env);
        message.ack(); // Acknowledge successful processing
      } catch (error) {
        console.error(`Failed to process task ${message.body.taskId}:`, error);
        message.retry(); // Retry on failure (up to max_retries)
      }
    }
  },
};

async function processVideoTask(
  task: VideoTaskMessage,
  env: Env
): Promise<void> {
  const {
    taskId,
    userId,
    username,
    userAvatar,
    prompt,
    model,
    resolution,
    duration,
    workspaceId,
  } = task;

  console.log(`[Queue Consumer] Processing task ${taskId}`);

  try {
    // Update status to 'processing'
    await env.DB.prepare(
      `UPDATE video_tasks SET status = "processing", updated_at = ? WHERE id = ?`
    )
      .bind(Date.now(), taskId)
      .run();

    // Generate video (this can take 10 minutes - that's OK in queue consumer)
    const result = await generateRunwareVideo({
      prompt,
      model,
      resolution,
      duration,
      r2Bucket: env.R2_BUCKET,
    });

    // Update task as completed
    await env.DB.prepare(
      `UPDATE video_tasks 
       SET status = "completed", video_url = ?, r2_key = ?, completed_at = ?, updated_at = ? 
       WHERE id = ?`
    )
      .bind(result.videoUrl, result.r2Key, Date.now(), Date.now(), taskId)
      .run();

    // Save to video_history
    await env.DB.prepare(
      `INSERT INTO video_history (user_id, username, user_avatar, prompt, video_url, r2_key, model, workspace_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        userId,
        username,
        userAvatar,
        prompt,
        result.videoUrl,
        result.r2Key,
        model,
        workspaceId || null,
        Date.now()
      )
      .run();

    console.log(`[Queue Consumer] ✅ Task ${taskId} completed successfully`);
  } catch (error) {
    console.error(`[Queue Consumer] ❌ Task ${taskId} failed:`, error);

    // Update task as failed
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    await env.DB.prepare(
      `UPDATE video_tasks SET status = "failed", error_message = ?, updated_at = ? WHERE id = ?`
    )
      .bind(errorMessage, Date.now(), taskId)
      .run();

    throw error; // Re-throw to trigger retry mechanism
  }
}
```

### 5. Update wrangler.jsonc for Consumer Worker

```jsonc
{
  "main": ".open-next/worker.js",
  "name": "cena",

  // Separate worker for queue consumer
  "workers": [
    {
      "name": "cena-video-processor",
      "script": "workers/video-processor.js",
      "bindings": [
        {
          "type": "d1",
          "name": "DB",
          "id": "b19e016c-4807-450e-81e1-14c2a7078e3c"
        },
        {
          "type": "r2_bucket",
          "name": "R2_BUCKET",
          "bucket_name": "cena-videos"
        }
      ]
    }
  ],

  "queues": {
    "producers": [
      {
        "binding": "VIDEO_QUEUE",
        "queue": "cena-video-generation"
      }
    ],
    "consumers": [
      {
        "queue": "cena-video-generation",
        "script": "cena-video-processor",
        "max_batch_size": 1,
        "max_batch_timeout": 30,
        "max_retries": 3,
        "dead_letter_queue": "cena-video-failed"
      }
    ]
  }
}
```

## Benefits of Queue-Based Architecture

### ✅ Reliability

- **No timeout issues** - Queue consumers can run for 15+ minutes
- **Automatic retries** - Failed tasks retry up to 3 times
- **Dead letter queue** - Failed tasks go to DLQ for debugging
- **Guaranteed processing** - Queue ensures messages aren't lost

### ✅ Scalability

- **Auto-scaling** - Cloudflare spawns multiple consumers as needed
- **Batching** - Process multiple videos in parallel
- **Rate limiting** - Control processing rate with queue settings

### ✅ Monitoring

- **Queue metrics** - See queue depth, processing rate, failures
- **Dead letter queue** - Inspect failed tasks
- **Logs** - Consumer Worker logs for debugging

### ✅ Cost Efficiency

- **Only pay when processing** - Consumers only run when there are messages
- **No idle Workers** - No need for scheduled Workers polling DB

## Migration Steps

### Step 1: Create Queues

```bash
npx wrangler queues create cena-video-generation
npx wrangler queues create cena-video-failed
```

### Step 2: Update Code

- Modify `app/api/generate-video/route.ts` to send to queue
- Delete `lib/services/video-processor.ts` (no longer needed)
- Create `workers/video-processor.ts` as queue consumer

### Step 3: Update wrangler.jsonc

- Add queue bindings
- Configure consumer worker

### Step 4: Deploy

```bash
pnpm run deploy
```

### Step 5: Monitor

```bash
# Check queue stats
npx wrangler queues list

# View messages in queue
npx wrangler queues consumer <queue-name>
```

## Comparison

| Feature                 | waitUntil() (Current) | Queues (Correct) |
| ----------------------- | --------------------- | ---------------- |
| Max execution time      | 30 seconds ❌         | 15+ minutes ✅   |
| Retry on failure        | No ❌                 | Yes (3x) ✅      |
| Survives Worker restart | No ❌                 | Yes ✅           |
| Guaranteed delivery     | No ❌                 | Yes ✅           |
| Monitoring              | Limited ❌            | Full metrics ✅  |
| Dead letter queue       | No ❌                 | Yes ✅           |
| Cost                    | Same                  | Same             |

## Alternative: Scheduled Worker (Simpler but Less Elegant)

If you don't want to use Queues, you can use a **Scheduled Worker** that polls the database:

```typescript
// Add to wrangler.jsonc
{
  "triggers": {
    "crons": ["* * * * *"] // Every minute
  }
}

// Add to worker
export default {
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    // Fetch all pending tasks
    const tasks = await env.DB.prepare(
      'SELECT * FROM video_tasks WHERE status = "pending" LIMIT 10'
    ).all();

    // Process each task
    for (const task of tasks.results) {
      ctx.waitUntil(processVideoTask(task, env));
    }
  }
}
```

**Pros:** Simpler, no queue setup
**Cons:** Less reliable, polling-based, can miss tasks, no automatic retries

## Recommendation

**Use Cloudflare Queues** - it's the right tool for this use case and solves all the reliability issues.

The current `waitUntil()` implementation will fail in production for any video that takes >30 seconds to generate.
