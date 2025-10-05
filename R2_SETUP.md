# Cloudflare R2 Setup

Simple, fast setup for video storage with Cloudflare R2. **No Google Cloud project needed!**

## Why R2?

✅ **Native Cloudflare Integration** - Works perfectly with Workers  
✅ **No OAuth Complexity** - Simple access keys  
✅ **S3 Compatible** - Standard API  
✅ **Zero Egress Fees** - Free data transfer  
✅ **Fast Setup** - 5 minutes to configure

## Step-by-Step Setup

### 1. Create an R2 Bucket

1. Log into [Cloudflare Dashboard](https://dash.cloudflare.com)
2. Go to **R2 Object Storage** in the sidebar
3. Click **"Create bucket"**
4. Name it: `cena-videos` (or your choice)
5. Click **"Create bucket"**

### 2. Get Your Account ID

1. Still in R2 section, look at the top right
2. You'll see: **"Account ID: xxxxx"**
3. Copy this ID - you'll need it!

### 3. Create API Token

1. In R2, click **"Manage R2 API Tokens"**
2. Click **"Create API token"**
3. Give it a name: `Cena Video Upload`
4. Permissions:
   - **Object Read & Write** ✓
5. (Optional) TTL: Leave blank for no expiration
6. Click **"Create API Token"**

7. **IMPORTANT**: Copy these values now (you won't see them again!):
   - **Access Key ID**
   - **Secret Access Key**

### 4. Make Bucket Public (Optional)

To allow direct video access without signed URLs:

1. Go to your bucket settings
2. Click **"Settings"** tab
3. Under **"Public Access"**, click **"Allow Access"**
4. This gives you a public URL: `https://pub-xxxxx.r2.dev`

Or skip this and use a custom domain (see below).

### 5. Set Up Custom Domain (Optional but Recommended)

For branded URLs like `videos.yourdomain.com`:

1. In your bucket, go to **"Settings"**
2. Click **"Connect Domain"**
3. Enter your domain: `videos.yourdomain.com`
4. Follow DNS instructions (add CNAME record)
5. Wait for DNS propagation (~5 min)

### 6. Configure CORS (If using client-side uploads)

1. In bucket settings, go to **"CORS Policy"**
2. Add this policy:

```json
[
  {
    "AllowedOrigins": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

Or restrict `AllowedOrigins` to your domain for security.

### 7. Add Credentials to Environment

#### For Local Development (`.env.local`):

```env
# Veo3 API
VEO3_API_KEY=your_veo3_api_key

# Cloudflare R2
CF_R2_ACCOUNT_ID=your_account_id
CF_R2_ACCESS_KEY_ID=your_access_key_id
CF_R2_SECRET_ACCESS_KEY=your_secret_access_key
CF_R2_BUCKET_NAME=cena-videos

# Optional: Custom domain for public URLs
CF_R2_PUBLIC_DOMAIN=videos.yourdomain.com
```

#### For Cloudflare Workers (Production):

```bash
# Set secrets
wrangler secret put VEO3_API_KEY
wrangler secret put CF_R2_ACCESS_KEY_ID
wrangler secret put CF_R2_SECRET_ACCESS_KEY

# Set variables in wrangler.toml (already configured)
# CF_R2_ACCOUNT_ID
# CF_R2_BUCKET_NAME
# CF_R2_PUBLIC_DOMAIN (optional)
```

### 8. Test It!

```bash
npm run dev
```

Generate a video and it will upload to R2! 🎉

## How It Works

```
1. User enters prompt
   ↓
2. Veo3 generates video
   ↓
3. Upload to R2 bucket
   ↓
4. Get public URL
   ↓
5. Show to user
```

## Pricing

R2 is **extremely affordable**:

- **Storage**: $0.015/GB/month
- **Class A Operations** (writes): $4.50 per million
- **Class B Operations** (reads): $0.36 per million
- **Egress**: **FREE** (no bandwidth charges!)

**Example**: 100 videos/month (500MB each):

- Storage: 50GB × $0.015 = **$0.75/month**
- Uploads: 100 × $0.0000045 = **$0.0005**
- **Total: ~$0.75/month** 🎉

## File Structure in R2

Videos are stored as:

```
videos/
  └── 1234567890-cena-xxx.mp4
  └── 1234567891-cena-yyy.mp4
```

Organized by timestamp for easy management.

## Public URLs

Your videos will be accessible at:

**With custom domain:**

```
https://videos.yourdomain.com/videos/1234567890-cena-xxx.mp4
```

**With R2 public bucket:**

```
https://pub-xxxxx.r2.dev/videos/1234567890-cena-xxx.mp4
```

## Security Best Practices

✅ **DO**:

- Use environment variables for credentials
- Rotate access keys periodically
- Use custom domains for professional URLs
- Set up CORS properly for your domain

⚠️ **DON'T**:

- Commit credentials to Git
- Share access keys
- Use `AllowedOrigins: ["*"]` in production
- Make bucket public if videos are private

## Troubleshooting

### "Missing R2 credentials"

→ Make sure all three credentials are in `.env.local`

### "Access Denied" error

→ Check API token has Read & Write permissions

### Videos not accessible

→ Make sure bucket is public OR use custom domain

### CORS errors

→ Add CORS policy to bucket (see step 6)

## Advanced: Direct Client Uploads

Want users to upload directly to R2? Use presigned URLs:

```typescript
// In your API route
import { getPresignedUploadUrl } from "@/lib/services/r2";

const uploadUrl = await getPresignedUploadUrl("video.mp4", "video/mp4");
// Return this URL to client for direct upload
```

This is more efficient for large files!

## Comparison: R2 vs Google Drive

| Feature      | R2            | Google Drive             |
| ------------ | ------------- | ------------------------ |
| Setup        | 5 minutes     | 30+ minutes              |
| Auth         | Simple keys   | OAuth 2.0                |
| Integration  | Native to CF  | External API             |
| Pricing      | $0.015/GB     | 15GB free, then $2/100GB |
| Egress       | **FREE**      | Limited                  |
| Speed        | Edge storage  | Global but slower        |
| GCP Project? | ❌ Not needed | ✅ Required              |

## Resources

- [R2 Documentation](https://developers.cloudflare.com/r2/)
- [R2 Pricing](https://developers.cloudflare.com/r2/pricing/)
- [S3 API Compatibility](https://developers.cloudflare.com/r2/api/s3/api/)
- [Custom Domains](https://developers.cloudflare.com/r2/buckets/public-buckets/#custom-domains)

---

**That's it!** R2 is now configured and ready to store your videos. Much simpler than Google Drive! 🚀
