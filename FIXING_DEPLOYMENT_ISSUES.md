# Fixing Deployment Issues

This guide helps you resolve the current deployment issues.

## Issue 1: Missing RUNWARE_API_KEY in Consumer Worker

### Problem
The consumer worker (`cena-video-processor`) doesn't have access to the `RUNWARE_API_KEY` environment variable, causing video generation to fail with:
```
"error_message": "RUNWARE_API_KEY environment variable is not set"
```

### Solution

You need to set the `RUNWARE_API_KEY` as a secret for the consumer worker. There are two ways to do this:

#### Option A: Using Wrangler CLI (Recommended)

1. **Set the secret for the consumer worker:**
   ```bash
   cd /Users/antoniocurado/Documents/personal/cena
   npx wrangler secret put RUNWARE_API_KEY --config wrangler.consumer.jsonc
   ```

2. **When prompted, paste your Runware API key** (the same one you use for the main worker)

3. **Verify it's set:**
   ```bash
   npx wrangler secret list --config wrangler.consumer.jsonc
   ```

4. **Redeploy the consumer worker:**
   ```bash
   npx wrangler deploy --config wrangler.consumer.jsonc
   ```

#### Option B: Using Cloudflare Dashboard

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com)
2. Navigate to **Workers & Pages**
3. Find the `cena-video-processor` worker
4. Click on **Settings** → **Variables**
5. Under **Environment Variables**, click **Add variable**
6. Set:
   - **Variable name**: `RUNWARE_API_KEY`
   - **Value**: Your Runware API key
   - **Type**: Secret (encrypted)
7. Click **Save and deploy**

#### Option C: Update wrangler.consumer.jsonc (Not Recommended for Secrets)

If you want to use a plain variable (not encrypted), update `wrangler.consumer.jsonc`:

```jsonc
{
  // ... other config ...
  "vars": {
    "RUNWARE_API_KEY": "your_actual_api_key_here"
  }
}
```

⚠️ **Warning**: This stores the API key in plain text. Use Option A or B for production.

---

## Issue 2: Video Serving Timeout

### Problem
Video serving through `/api/video/[key]` was timing out, causing the error:
```
"The Workers runtime canceled this request because it detected that your Worker's code had hung"
```

### Solution

I've optimized the video serving endpoint to:
1. ✅ Support HTTP range requests for efficient video streaming
2. ✅ Add proper logging to diagnose issues
3. ✅ Handle content types correctly
4. ✅ Set appropriate cache headers

The changes are already implemented in `app/api/video/[key]/route.ts`.

### Optional: Enable R2 Public URLs (Better Performance)

For even better performance, you can enable R2 public access:

1. **Go to R2 Dashboard:**
   - https://dash.cloudflare.com → **R2** → **cena-videos** bucket

2. **Enable Public Development URL:**
   - Click **Settings**
   - Under **Public Development URL**, click **Enable**
   - Type `allow` to confirm

3. **Copy the public URL** (it will look like: `https://pub-xxxxx.r2.dev`)

4. **Update `lib/services/r2.ts`** to use the public URL:
   ```typescript
   export function getPublicUrl(key: string): string {
     // Replace with your actual R2 public URL
     return `https://pub-xxxxx.r2.dev/${key}`;
   }
   ```

5. **Redeploy:**
   ```bash
   pnpm run deploy
   ```

⚠️ **Note**: The r2.dev subdomain is rate-limited and for development only. For production, [set up a custom domain](https://developers.cloudflare.com/r2/buckets/public-buckets/#custom-domains).

---

## Testing the Fix

After setting the `RUNWARE_API_KEY`:

1. **Deploy both workers:**
   ```bash
   # Deploy consumer worker
   npx wrangler deploy --config wrangler.consumer.jsonc
   
   # Deploy main application
   pnpm run deploy
   ```

2. **Test video generation:**
   - Go to your app: https://cena.abcurado.workers.dev
   - Create a new video
   - Check the Cloudflare logs:
     ```bash
     npx wrangler tail cena-video-processor
     ```

3. **Verify it's working:**
   - The task should show "Processing..." status
   - After 1-10 minutes, it should complete
   - The video should be playable

---

## Checking Logs

To debug issues, check the logs:

```bash
# Consumer worker logs
npx wrangler tail cena-video-processor

# Main application logs
npx wrangler tail cena

# Queue status
npx wrangler queues consumer cena-video-generation
```

---

## Quick Fix Checklist

- [ ] Set `RUNWARE_API_KEY` secret for consumer worker
- [ ] Redeploy consumer worker
- [ ] Test video generation
- [ ] (Optional) Enable R2 public URL for better performance
- [ ] Monitor logs for errors

---

## Need Help?

If you're still experiencing issues:

1. Check the consumer worker logs: `npx wrangler tail cena-video-processor`
2. Verify the secret is set: `npx wrangler secret list --config wrangler.consumer.jsonc`
3. Check the queue: `npx wrangler queues consumer cena-video-generation`
4. Ensure both workers are deployed with the latest code

