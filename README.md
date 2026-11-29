# Cena - AI Video Generator

[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-orange)](https://workers.cloudflare.com/)

A modern web application that generates videos using 19 AI models via Runware's unified API and automatically stores them in Cloudflare R2. Built with Next.js 15, TypeScript, and Tailwind CSS, deployed on Cloudflare Workers.

## Features

- 🎥 **19 AI Models**: Access Sora 2, Wan, KlingAI, Google Veo 3.1, MiniMax, Seedance, Vidu, LTX, PixVerse, Grok, Runway through a single API
- 🖼️ **Image-to-Video**: Upload reference images and use them as first frame for video generation
- 🔄 **Model Selection UI**: Easy-to-use dropdown showing all models with pricing
- ⚙️ **Configurable Options**: Select resolution and duration for each generation (defaults to highest resolution)
- 💰 **Transparent Pricing**: See the cost before generating (prices from $0.143 to $3.20)
- 🏷️ **Model Badges**: See which AI model generated each video in the history feed
- ☁️ **Cloud Storage**: Automatically save generated videos to Cloudflare R2
- 📜 **Video History**: Public feed showing all generated videos with user info and model badges (D1 Database)
- ⚡ **Edge Computing**: Deployed on Cloudflare's global edge network for lightning-fast performance
- 🎨 **Modern UI**: Beautiful, responsive interface built with shadcn/ui components
- 🔐 **User Authentication**: Secure user management with Clerk authentication
- 🔒 **Secure**: Simple credential management with Cloudflare secrets

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui
- **Authentication**: Clerk
- **AI Models**: Runware unified API providing access to 17+ models:
  - OpenAI: Sora 2, Sora 2 Pro (720p/1080p)
  - Wan: 2.5 (with audio), 2.2 A14B
  - MiniMax: Hailuo 02
  - Seedance: 1.0 Lite, 1.0 Pro, 1.0 Pro Fast
  - Google: Veo 3.1, Veo 3.1 Fast (with audio)
  - KlingAI: 2.5 Turbo Pro, 2.1 Master
  - Vidu: Q2, Q2 Turbo
  - Lightricks: LTX-2 Fast, LTX-2 Pro
  - PixVerse: 5
- **Database**: Cloudflare D1 (SQLite)
- **Storage**: Cloudflare R2
- **Deployment**: Cloudflare Workers via @opennextjs/cloudflare

## 📚 Documentation

- **[COMMANDS.md](./COMMANDS.md)** - Complete command reference guide
  - NPM scripts explained
  - Wrangler commands for R2, D1, secrets, and deployment
  - Development and deployment workflows
  - Troubleshooting tips
- **[AGENTS.md](./AGENTS.md)** - Architecture and LLM development guide
- **[design-system.md](./design-system.md)** - UI/UX design system

## Getting Started

### Prerequisites

- Node.js 18+
- npm or pnpm
- **Runware API Key** from [Runware](https://runware.ai) (provides access to all 14+ AI models)
- [Cloudflare account](https://dash.cloudflare.com/sign-up) (for R2 storage, D1 database, and deployment)
- [Clerk account](https://clerk.com) (for authentication)

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/YOUR_USERNAME/cena.git
   cd cena
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Configure Cloudflare Workers:

   ```bash
   # Copy example configuration files
   cp wrangler.example.jsonc wrangler.jsonc
   cp wrangler.consumer.example.jsonc wrangler.consumer.jsonc

   # Edit both files and replace:
   # - YOUR_CLOUDFLARE_ACCOUNT_ID with your account ID from https://dash.cloudflare.com/
   # - YOUR_D1_DATABASE_ID with your database ID (from step below)
   ```

4. Set up Cloudflare resources:

   ```bash
   # Login to Cloudflare
   npx wrangler login

   # Create R2 bucket for video storage
   npx wrangler r2 bucket create cena-videos

   # Create D1 database for history
   npx wrangler d1 create cena-history
   # Copy the database_id from the output and update your wrangler.jsonc files

   # Run initial database schema (creates tables - first time only)
   npx wrangler d1 execute cena-history --remote --file=database/schema.sql

   # Apply all migrations (uses migrations_dir from wrangler.jsonc)
   npx wrangler d1 migrations apply cena-history --remote
   ```

5. Set up Clerk authentication:

   - Create a new application at [clerk.com/dashboard](https://clerk.com/dashboard)
   - Get your publishable key and secret key

6. Create environment variables for local development:

   ```bash
   # Copy example environment file
   cp .env.example .env.local

   # Edit .env.local and add your actual API keys
   ```

   Your `.env.local` should look like this:

   ```env
   # Clerk Authentication
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
   CLERK_SECRET_KEY=sk_test_...

   # Runware API (provides access to all 20+ AI models)
   RUNWARE_API_KEY=your_runware_api_key
   ```

7. Generate TypeScript types for Cloudflare bindings:
   ```bash
   npm run cf-typegen
   ```

**📖 For detailed command explanations, see [COMMANDS.md](./COMMANDS.md)**

### Development

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

**📖 For detailed command explanations, see [COMMANDS.md](./COMMANDS.md)**

### Deployment

Deploy to Cloudflare Workers:

```bash
# 1. Apply database migrations (if you have new migration files)
npx wrangler d1 migrations apply cena-history --remote

# 2. Set production secrets (if not already set)
npx wrangler secret put CLERK_SECRET_KEY
npx wrangler secret put NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
npx wrangler secret put RUNWARE_API_KEY

# 3. Deploy both workers (API + Video Processor)
npm run deploy:all
```

Your app will be live at `https://your-worker.workers.dev` 🚀

**Deployment Options:**

- `npm run deploy:all` - Deploy both API and processor workers (recommended)
- `npm run deploy:api` - Deploy only the main API worker
- `npm run deploy:processor` - Deploy only the video processor worker

**📖 For detailed deployment and migration commands, see [COMMANDS.md](./COMMANDS.md)**

## Project Structure

```
cena/
├── app/                    # Next.js app directory
│   ├── api/               # API routes
│   │   ├── generate-video/ # Video generation endpoint
│   │   ├── history/       # Video history endpoint
│   │   ├── user/          # User info endpoint
│   │   └── video/[key]/   # Video serving endpoint
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Main page
├── components/            # React components
│   ├── ui/               # shadcn/ui components
│   └── VideoHistory.tsx  # History feed component
├── database/              # Database files
│   ├── schema.sql        # D1 database schema
│   └── migrations/       # Database migrations
│       └── 001_add_model_column.sql
├── lib/                   # Utility functions
│   ├── services/         # External service integrations
│   │   ├── runware.ts   # Runware unified API client (20+ models)
│   │   ├── types.ts     # Model configs, pricing, and definitions
│   │   └── r2.ts        # R2 upload utilities
│   └── utils.ts          # Helper functions
├── public/                # Static assets
├── AGENTS.md             # LLM development guide
├── COMMANDS.md           # Command reference
├── design-system.md      # UI design system
├── middleware.ts         # Clerk middleware
├── wrangler.jsonc        # Cloudflare Worker config
├── open-next.config.ts   # OpenNext configuration
└── package.json          # Dependencies and scripts
```

## How It Works

1. **Model Selection**: User selects from 20+ AI models with transparent pricing
2. **Configuration**: User selects resolution (defaults to highest) and duration options for their chosen model
3. **Optional Image Upload**: User can upload reference images to workspace and select them as first frame
4. **User Input**: User enters a video prompt in the UI
5. **Video Generation**: Request sent to Runware API via `/api/generate-video` (with optional image references)
6. **Image Processing** (if images selected): Worker uploads images to Runware to get UUIDs for frameImages parameter
7. **Processing**: Worker polls Runware API until video is ready (typically 1-5 minutes)
8. **Download**: Worker downloads generated video from Runware
9. **Upload to R2**: Video automatically uploaded to Cloudflare R2 bucket
10. **Save to D1**: Generation details (user, prompt, model, resolution, duration, timestamp) saved to D1 database
11. **Display**: Video player shown in UI with model badge + public history feed below
12. **Serve Video**: Videos served through `/api/video/[key]` endpoint

## Environment Variables

### Local Development (`.env.local`)

```env
# Required
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# Runware API (provides access to all 20+ models)
RUNWARE_API_KEY=your_runware_api_key

# Optional: Clerk Billing plan slug(s) that count as paid, comma-separated.
# Users without one of these plans are capped at 1 free generation.
# Defaults to "pro" when unset.
PAID_PLAN_SLUGS=pro
```

### Generation Limits

Users who are not on a paid plan get **1 free video generation** for their
lifetime, counted from non-failed rows in `video_tasks`. Once it is spent,
`/api/generate-video` returns HTTP 402 and points the user at `/pricing`.
Failed generations do not consume the allowance.

Which users count as paid is decided by `PAID_PLAN_SLUGS` (see above). The
check is "is this user paid?", so a slug that does not match the Clerk
dashboard treats everyone as free rather than granting unlimited generations.

### Production (Cloudflare Secrets)

```bash
# Required
npx wrangler secret put CLERK_SECRET_KEY
npx wrangler secret put NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY

# Runware API (required)
npx wrangler secret put RUNWARE_API_KEY

# Optional: paid plan slug(s) for the free generation limit (defaults to "pro")
npx wrangler secret put PAID_PLAN_SLUGS
```

### Bindings (Automatic)

Cloudflare resources are accessed via bindings (configured in `wrangler.jsonc`):

- **R2_BUCKET**: `cena-videos` bucket for video storage
- **DB**: `cena-history` D1 database for video history
- No environment variables needed for R2 or D1!

## Available Scripts

| Script                  | Description                              |
| ----------------------- | ---------------------------------------- |
| `npm run dev`           | Start development server                 |
| `npm run build`          | Build for production                     |
| `npm run preview`        | Preview production build locally         |
| `npm run deploy:api`     | Deploy main API worker                   |
| `npm run deploy:processor` | Deploy video processor worker          |
| `npm run deploy:all`    | Deploy both workers (recommended)        |
| `npm run lint`          | Run ESLint                               |
| `npm run cf-typegen`    | Generate Cloudflare types                |

**📖 For detailed explanations, see [COMMANDS.md](./COMMANDS.md)**

## Contributing

We welcome contributions from the community! Before contributing, please:

1. Read our [Code of Conduct](./CODE_OF_CONDUCT.md)
2. Review the [Contributing Guidelines](./CONTRIBUTING.md)
3. Check the [Architecture Guide](./AGENTS.md) for development patterns

### Quick Contribution Guide

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes following our code style guidelines
4. Test your changes locally
5. Commit your changes (`git commit -m 'Add amazing feature'`)
6. Push to your branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

## Community & Support

- **Issues**: [GitHub Issues](https://github.com/YOUR_USERNAME/cena/issues)
- **Discussions**: [GitHub Discussions](https://github.com/YOUR_USERNAME/cena/discussions)
- **Security**: See [SECURITY.md](./SECURITY.md) for reporting vulnerabilities

## License

This project is licensed under the **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License** (CC BY-NC-SA 4.0).

**This means you can:**
- ✅ Share and adapt the code for non-commercial purposes
- ✅ Use it for personal projects and learning
- ✅ Modify and build upon it

**Under these conditions:**
- 📝 You must give appropriate credit
- 🚫 You cannot use it for commercial purposes
- 🔄 You must distribute your contributions under the same license

For the full license text, see the [LICENSE](./LICENSE) file or visit [https://creativecommons.org/licenses/by-nc-sa/4.0/](https://creativecommons.org/licenses/by-nc-sa/4.0/).

**Commercial Use**: If you're interested in using Cena for commercial purposes, please open an issue to discuss licensing options.

## Links

### AI Models

- [Runware Documentation](https://runware.ai/docs/en/video-inference/introduction)
- [Runware API Reference](https://runware.ai/docs/en/video-inference/api-reference)
- [Runware Pricing](https://runware.ai/pricing)

### Infrastructure

- [Cloudflare R2 Documentation](https://developers.cloudflare.com/r2)
- [Cloudflare D1 Documentation](https://developers.cloudflare.com/d1)
- [OpenNext for Cloudflare](https://opennext.js.org/cloudflare)

### Frameworks & UI

- [Next.js Documentation](https://nextjs.org/docs)
- [Clerk Documentation](https://clerk.com/docs)
- [shadcn/ui Components](https://ui.shadcn.com)
