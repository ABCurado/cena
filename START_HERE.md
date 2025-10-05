# 🚀 START HERE - Cena with Cloudflare R2

Welcome! Your video generation app is ready with **Cloudflare R2** storage (much simpler than Google Drive!).

## ⚡ Quick Start (3 Steps)

### 1. Install

```bash
npm install
```

### 2. Set Up R2 (5 minutes)

Follow **[R2_SETUP.md](./R2_SETUP.md)** - it's super simple!

**Quick summary:**

1. Create R2 bucket in Cloudflare Dashboard
2. Generate API token
3. Add credentials to `.env.local`

### 3. Run

```bash
npm run dev
```

Open http://localhost:3000 🎉

## 📚 Documentation

- **[R2_SETUP.md](./R2_SETUP.md)** - R2 setup (START HERE!)
- **[README.md](./README.md)** - Full documentation
- **[QUICKSTART.md](./QUICKSTART.md)** - Quick reference
- **[SWITCH_TO_R2_SUMMARY.md](./SWITCH_TO_R2_SUMMARY.md)** - Why R2 is better

## 💡 Why R2?

✅ **No Google Cloud Project needed**  
✅ **5-minute setup** (vs 30+ with Drive)  
✅ **Simple access keys** (no OAuth!)  
✅ **Native to Cloudflare Workers**  
✅ **Free bandwidth** (no egress fees!)

## 🎯 What You Get

- ✅ Next.js 15 with TypeScript
- ✅ Beautiful UI with shadcn/ui
- ✅ Veo3 AI video generation
- ✅ Cloudflare R2 storage
- ✅ Cloudflare Workers deployment

## 🔧 Environment Variables

Copy `.env.template` to `.env.local` and add:

```env
# Veo3 API
VEO3_API_KEY=your_veo3_key

# Cloudflare R2
CF_R2_ACCOUNT_ID=your_account_id
CF_R2_ACCESS_KEY_ID=your_access_key
CF_R2_SECRET_ACCESS_KEY=your_secret_key
CF_R2_BUCKET_NAME=cena-videos
```

See [R2_SETUP.md](./R2_SETUP.md) for where to get these.

## 🌐 Deploy to Production

```bash
wrangler login
wrangler secret put VEO3_API_KEY
wrangler secret put CF_R2_ACCESS_KEY_ID
wrangler secret put CF_R2_SECRET_ACCESS_KEY
npm run deploy
```

Live at `https://cena.pages.dev` 🚀

## 💰 Cost

**Super affordable:**

- Storage: $0.015/GB/month
- Bandwidth: **FREE**
- Example: 100 videos/month = ~$0.75/month

## ❓ Questions?

Check the docs or look at the code - it's well commented!

---

**Ready? Go to [R2_SETUP.md](./R2_SETUP.md) now!** 🎬
