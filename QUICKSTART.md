# Cena - Quick Start Guide

Get up and running with Cena in 5 minutes!

## 🚀 Quick Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up Cloudflare R2

**⚡ SIMPLE**: Just need R2 credentials - no complex OAuth!

```bash
# Copy environment template
cp .env.template .env.local
```

Then follow **[R2_SETUP.md](./R2_SETUP.md)** to:

- Create R2 bucket (5 minutes)
- Get API tokens
- Add them to `.env.local`

### 3. Add Your Credentials

Edit `.env.local`:

```env
VEO3_API_KEY=your_veo3_key
CF_R2_ACCOUNT_ID=your_account_id
CF_R2_ACCESS_KEY_ID=your_access_key
CF_R2_SECRET_ACCESS_KEY=your_secret_key
CF_R2_BUCKET_NAME=cena-videos
```

### 4. Run Locally

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) 🎉

## 📦 What's Included

- ✅ **Next.js 15** with App Router
- ✅ **TypeScript** for type safety
- ✅ **Tailwind CSS** for styling
- ✅ **shadcn/ui** components
- ✅ **Veo3 API** integration
- ✅ **Cloudflare R2** storage
- ✅ **Cloudflare Workers** ready

## 🎬 Generate Your First Video

1. Open the app in your browser
2. Enter a prompt like: _"A serene sunset over mountains with birds flying"_
3. Click "Generate Video"
4. Wait for magic to happen ✨
5. Video is saved to Cloudflare R2 - get instant public URL!

## 🌐 Deploy to Cloudflare

```bash
# Login to Cloudflare
wrangler login

# Set secrets
wrangler secret put VEO3_API_KEY
wrangler secret put CF_R2_ACCESS_KEY_ID
wrangler secret put CF_R2_SECRET_ACCESS_KEY

# Deploy!
npm run deploy
```

Your app will be live at `https://cena.pages.dev` 🚀

## 📚 Learn More

- [README.md](./README.md) - Full documentation
- [R2_SETUP.md](./R2_SETUP.md) - R2 setup guide
- [AGENTS.md](./AGENTS.md) - For LLMs working on this code
- [design-system.md](./design-system.md) - UI/UX guidelines

## 🔧 Common Issues

**"VEO3_API_KEY not set"**
→ Create `.env.local` and add your API key

**"Missing R2 credentials"**
→ Make sure all R2 variables are in `.env.local`

**TypeScript errors**
→ Delete `.next` folder: `rm -rf .next && npm run dev`

## 🎯 Next Steps

- [ ] Customize the UI
- [ ] Add video history
- [ ] Implement user auth
- [ ] Add more generation options
- [ ] Set up analytics

Happy video creating! 🎥✨
