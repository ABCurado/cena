# API Key Access Fix

## 🐛 The Problem

The consumer worker was failing with:

```
Error: RUNWARE_API_KEY environment variable is not set
```

Even though the secret was correctly set via `wrangler secret put RUNWARE_API_KEY`.

## 🔍 Root Cause

**The issue was in how the code accessed the API key.**

In the `lib/services/runware.ts` file, the code was using:

```typescript
const apiKey = process.env.RUNWARE_API_KEY;
```

**❌ This doesn't work in Cloudflare Workers!**

### Why It Failed

In Cloudflare Workers:

- Secrets and environment variables are NOT available via `process.env`
- They must be accessed via the `env` object passed to the worker
- Example: `env.RUNWARE_API_KEY`

The secret was correctly set and bound to the worker, but the service function couldn't access it because:

1. The service function (`generateRunwareVideo`) didn't receive the `env` object
2. It tried to read from `process.env` which is empty in Workers

## ✅ The Solution

### Changes Made

#### 1. Updated `VideoGenerateOptions` interface (`lib/services/types.ts`)

Added `apiKey` as an optional parameter:

```typescript
export interface VideoGenerateOptions {
  prompt: string;
  model: VideoModel;
  resolution?: string;
  duration?: number;
  r2Bucket?: R2Bucket;
  apiKey?: string; // ✅ NEW: Pass API key from Cloudflare Worker env
}
```

#### 2. Updated `generateRunwareVideo` function (`lib/services/runware.ts`)

Changed to accept and use the passed API key:

```typescript
export async function generateRunwareVideo(
  options: VideoGenerateOptions
): Promise<VideoGenerationResult> {
  const { prompt, model, resolution, duration, r2Bucket, apiKey } = options;

  // Support both passed apiKey and process.env for backwards compatibility
  const runwareApiKey = apiKey || process.env.RUNWARE_API_KEY;
  if (!runwareApiKey) {
    throw new Error(
      "RUNWARE_API_KEY is required (pass as option or set in environment)"
    );
  }

  // ... rest of the code uses runwareApiKey
}
```

#### 3. Updated queue consumer (`workers/video-processor.ts`)

Pass the API key from the worker's `env` object:

```typescript
const result = await generateRunwareVideo({
  prompt,
  model,
  resolution,
  duration,
  r2Bucket: env.R2_BUCKET,
  apiKey: env.RUNWARE_API_KEY, // ✅ Pass API key from Cloudflare Worker env
});
```

## 🚀 Deployment

Redeployed the consumer worker:

```bash
npx wrangler deploy --config wrangler.consumer.jsonc
```

**Version**: `02c91245-3769-4137-a875-dfdcc8136ea7`

## ✅ How It Works Now

### Flow:

1. **Secret is set**: `wrangler secret put RUNWARE_API_KEY`
2. **Worker receives env**: Cloudflare injects `env.RUNWARE_API_KEY` into the worker
3. **Queue consumer passes it**: `apiKey: env.RUNWARE_API_KEY`
4. **Service uses it**: `const runwareApiKey = apiKey || process.env.RUNWARE_API_KEY`
5. **API calls work**: `Authorization: Bearer ${runwareApiKey}`

### Backwards Compatibility

The code maintains backwards compatibility:

```typescript
const runwareApiKey = apiKey || process.env.RUNWARE_API_KEY;
```

This means:

- ✅ Cloudflare Workers: Pass `apiKey` in options
- ✅ Local development: Use `process.env.RUNWARE_API_KEY`
- ✅ Other environments: Either approach works

## 🧪 Testing

To verify it's working, check the logs:

```bash
npx wrangler tail cena-video-processor
```

You should now see:

```
[Queue Consumer] 🎬 Processing task [id] for user [user]
[Queue Consumer] Starting video generation for task [id]...
[Queue Consumer] ✅ Video generated for task [id]
```

**No more "RUNWARE_API_KEY not set" errors!**

## 📚 Key Learnings

### Cloudflare Workers Environment Variables

❌ **DON'T do this:**

```typescript
const apiKey = process.env.MY_SECRET;
```

✅ **DO this instead:**

```typescript
// In worker handler
export default {
  async queue(batch, env) {
    const apiKey = env.MY_SECRET; // ✅ Correct
    // Pass to service functions
  },
};
```

### Service Functions

When creating service functions that need secrets:

✅ **Option 1: Pass as parameter**

```typescript
function myService(options: { apiKey: string }) {
  const { apiKey } = options;
  // Use apiKey
}
```

✅ **Option 2: Pass env object**

```typescript
function myService(env: Env) {
  const apiKey = env.MY_SECRET;
  // Use apiKey
}
```

❌ **DON'T rely on process.env in Workers**

```typescript
function myService() {
  const apiKey = process.env.MY_SECRET; // ❌ Won't work
}
```

## 🎉 Summary

**Problem**: Code tried to access `process.env.RUNWARE_API_KEY` in Cloudflare Workers  
**Solution**: Pass `env.RUNWARE_API_KEY` from worker to service function  
**Status**: ✅ Fixed and deployed  
**Version**: `02c91245-3769-4137-a875-dfdcc8136ea7`

Video generation should now work correctly! 🚀
