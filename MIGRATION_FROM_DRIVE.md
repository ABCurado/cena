# Migration from Google Drive to Cloudflare R2

This document explains why we switched from Google Drive to Cloudflare R2 and what changed.

## Why R2?

### Problems with Google Drive

❌ **Complex OAuth Setup** - Required GCP project, OAuth consent screen, refresh tokens  
❌ **Not Edge-Native** - External API calls from Workers  
❌ **Rate Limits** - Google Drive API has strict quotas  
❌ **Slow for Workers** - Network latency from edge to Google  
❌ **OAuth Maintenance** - Tokens can expire, complex refresh logic

### Benefits of R2

✅ **Simple Setup** - Just access keys, done in 5 minutes  
✅ **Native to Cloudflare** - Integrated with Workers  
✅ **No Egress Fees** - Free bandwidth  
✅ **S3-Compatible** - Standard, well-documented API  
✅ **Edge Performance** - Fast access from Workers  
✅ **Better Pricing** - $0.015/GB vs Google Drive's $2/100GB

## What Changed

### Dependencies

**Removed:**

```json
"googleapis": "^131.0.0"
```

**Added:**

```json
"@aws-sdk/client-s3": "^3.600.0",
"@aws-sdk/s3-request-presigner": "^3.600.0"
```

### Services

**Removed:** `lib/services/google-drive.ts`  
**Added:** `lib/services/r2.ts`

### Environment Variables

**Old (Google Drive):**

```env
GOOGLE_CLOUD_PROJECT=your-project-id
GOOGLE_CLIENT_ID=your_client_id
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_REFRESH_TOKEN=your_refresh_token
```

**New (R2):**

```env
CF_R2_ACCOUNT_ID=your_account_id
CF_R2_ACCESS_KEY_ID=your_access_key
CF_R2_SECRET_ACCESS_KEY=your_secret_key
CF_R2_BUCKET_NAME=cena-videos
CF_R2_PUBLIC_DOMAIN=videos.yourdomain.com  # optional
```

### Code Changes

**API Route** (`app/api/generate-video/route.ts`):

```typescript
// Old
import { uploadToGoogleDrive } from "@/lib/services/google-drive";
const driveFile = await uploadToGoogleDrive({
  buffer: videoBuffer,
  fileName: `cena-${Date.now()}.mp4`,
  mimeType: "video/mp4",
  folderName: "Cena Videos",
});

// New
import { uploadToR2 } from "@/lib/services/r2";
const r2File = await uploadToR2({
  buffer: videoBuffer,
  fileName: `cena-${Date.now()}.mp4`,
  mimeType: "video/mp4",
});
```

**UI Updates** (`app/page.tsx`):

```typescript
// Old
description: "Video generated and saved to Google Drive";

// New
description: "Video generated and saved to Cloudflare R2";
```

## Migration Steps (If You Had the Old Version)

### 1. Remove Google Drive Setup

```bash
# No longer need gcloud auth
# Remove these from .env.local:
# - GOOGLE_CLOUD_PROJECT
# - GOOGLE_CLIENT_ID
# - GOOGLE_CLIENT_SECRET
# - GOOGLE_REFRESH_TOKEN
```

### 2. Set Up R2

Follow [R2_SETUP.md](./R2_SETUP.md):

1. Create R2 bucket
2. Get API tokens
3. Add to `.env.local`

### 3. Update Dependencies

```bash
npm install
```

### 4. Test

```bash
npm run dev
```

Generate a test video - it will now save to R2!

## Feature Comparison

| Feature              | Google Drive        | Cloudflare R2        |
| -------------------- | ------------------- | -------------------- |
| Setup Time           | 30+ minutes         | 5 minutes            |
| Authentication       | OAuth 2.0 (complex) | Access Keys (simple) |
| GCP Project Required | Yes                 | No                   |
| Edge Integration     | External API        | Native               |
| Egress Fees          | Limited free        | Unlimited free       |
| API Type             | Google Drive API    | S3-compatible        |
| Public URLs          | drive.google.com    | Custom domain        |
| Storage Cost         | $2/100GB/month      | $0.015/GB/month      |
| Bandwidth            | Limited             | Free                 |

## Performance Comparison

**Google Drive:**

- OAuth token refresh: ~500ms
- Upload from Worker: ~2-3s (external API)
- Public URL: Drive viewer (slower)

**R2:**

- No auth overhead
- Upload from Worker: ~200-500ms (native)
- Public URL: Direct file access (faster)

## Cost Comparison

**Example:** 1000 videos/month, 100MB each = 100GB storage

**Google Drive:**

- Storage: 100GB = $2/month (after 15GB free)
- API calls: Included
- **Total: $2/month**

**R2:**

- Storage: 100GB × $0.015 = $1.50/month
- Operations: 1000 uploads × $0.0000045 = ~$0.01
- Bandwidth: FREE
- **Total: $1.51/month**

**Savings:** ~$0.50/month + unlimited bandwidth

## Developer Experience

**Google Drive:**

```bash
# Setup process
1. Create GCP project (10 min)
2. Enable Drive API (2 min)
3. Configure OAuth consent (5 min)
4. Create credentials (5 min)
5. Run auth script (5 min)
6. Test and debug (10+ min)
Total: 30-40 minutes
```

**R2:**

```bash
# Setup process
1. Create bucket (1 min)
2. Create API token (2 min)
3. Add to .env.local (1 min)
4. Test (1 min)
Total: 5 minutes
```

## File Organization

**Google Drive:**

```
My Drive/
  └── Cena Videos/
      ├── cena-1234567890.mp4
      ├── cena-1234567891.mp4
      └── ...
```

**R2:**

```
cena-videos (bucket)/
  └── videos/
      ├── 1234567890-cena-xxx.mp4
      ├── 1234567891-cena-yyy.mp4
      └── ...
```

## Public URLs

**Google Drive:**

```
https://drive.google.com/file/d/1abc123xyz/view
```

- Requires Drive viewer
- Slower loading
- Google branding

**R2:**

```
https://videos.yourdomain.com/videos/1234567890-cena-xxx.mp4
```

- Direct file access
- Fast loading
- Your branding

## Security

Both are secure, but different approaches:

**Google Drive:**

- OAuth 2.0 flow
- Refresh tokens
- Drive file permissions
- User-based access

**R2:**

- Access key authentication
- Bucket-level permissions
- CORS configuration
- Direct file access or signed URLs

## Conclusion

**R2 is the better choice for this use case because:**

1. ✅ **Simpler** - 5-minute setup vs 30-minute setup
2. ✅ **Faster** - Native to Cloudflare Workers
3. ✅ **Cheaper** - Lower storage cost + free bandwidth
4. ✅ **Better DX** - No OAuth complexity
5. ✅ **More Scalable** - No API rate limits to worry about

The switch to R2 makes this project easier to set up, faster to run, and cheaper to operate! 🚀

---

**Questions?** Check [R2_SETUP.md](./R2_SETUP.md) for setup instructions.
