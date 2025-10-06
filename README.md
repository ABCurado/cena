# Cena - AI Video Generator

A modern web application that generates videos using the Veo3 API and automatically stores them in Cloudflare R2. Built with Next.js 15, TypeScript, and Tailwind CSS, deployed on Cloudflare Workers.

## Features

- 🎥 **AI Video Generation**: Generate high-quality videos using Google's Veo3 API
- ☁️ **Cloud Storage**: Automatically save generated videos to Cloudflare R2
- 📜 **Video History**: Public feed showing all generated videos with user info (D1 Database)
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
- **APIs**: Veo3 (Video Generation)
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
- Veo3 API key from [Google AI Studio](https://aistudio.google.com/apikey)
- [Cloudflare account](https://dash.cloudflare.com/sign-up) (for R2 storage, D1 database, and deployment)
- [Clerk account](https://clerk.com) (for authentication)

### Installation

1. Clone the repository:

   ```bash
   git clone <repository-url>
   cd cena
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Set up Cloudflare resources:

   ```bash
   # Login to Cloudflare
   npx wrangler login

   # Create R2 bucket for video storage
   npx wrangler r2 bucket create cena-videos

   # Create D1 database for history
   npx wrangler d1 create cena-history

   # Run database migrations
   npx wrangler d1 execute cena-history --remote --file=database/schema.sql
   ```

4. Set up Clerk authentication:

   - Create a new application at [clerk.com/dashboard](https://clerk.com/dashboard)
   - Get your publishable key and secret key

5. Create a `.env.local` file for local development:

   ```env
   # Clerk Authentication
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
   CLERK_SECRET_KEY=sk_test_...

   # Veo3 API
   VEO3_API_KEY=your_veo3_api_key
   ```

6. Generate TypeScript types for Cloudflare bindings:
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
# Set production secrets
npx wrangler secret put VEO3_API_KEY
npx wrangler secret put CLERK_SECRET_KEY
npx wrangler secret put NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY

# Deploy
npm run deploy
```

Your app will be live at `https://your-worker.workers.dev` 🚀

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
│   └── schema.sql        # D1 database schema
├── lib/                   # Utility functions
│   ├── services/         # External service integrations
│   │   ├── veo3.ts      # Veo3 API client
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

1. **User Input**: User enters a video prompt in the UI
2. **Video Generation**: Request sent to Veo3 API via `/api/generate-video`
3. **Polling**: Worker polls Veo3 API until video is ready (up to 10 minutes)
4. **Download**: Worker downloads generated video from Google
5. **Upload to R2**: Video automatically uploaded to Cloudflare R2 bucket
6. **Save to D1**: Generation details (user, prompt, timestamp) saved to D1 database
7. **Display**: Video player shown in UI + public history feed below
8. **Serve Video**: Videos served through `/api/video/[key]` endpoint

## Environment Variables

### Local Development (`.env.local`)

```env
# Required for local dev
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
VEO3_API_KEY=your_api_key
```

### Production (Cloudflare Secrets)

```bash
# Set these as Wrangler secrets
npx wrangler secret put VEO3_API_KEY
npx wrangler secret put CLERK_SECRET_KEY
npx wrangler secret put NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
```

### Bindings (Automatic)

Cloudflare resources are accessed via bindings (configured in `wrangler.jsonc`):

- **R2_BUCKET**: `cena-videos` bucket for video storage
- **DB**: `cena-history` D1 database for video history
- No environment variables needed for R2 or D1!

## Available Scripts

| Script               | Description                      |
| -------------------- | -------------------------------- |
| `npm run dev`        | Start development server         |
| `npm run build`      | Build for production             |
| `npm run preview`    | Preview production build locally |
| `npm run deploy`     | Deploy to Cloudflare Workers     |
| `npm run lint`       | Run ESLint                       |
| `npm run cf-typegen` | Generate Cloudflare types        |

**📖 For detailed explanations, see [COMMANDS.md](./COMMANDS.md)**

## Contributing

Contributions are welcome! Please read [AGENTS.md](./AGENTS.md) for development guidelines.

## License

MIT

## Links

- [Veo3 API Documentation](https://ai.google.dev/gemini-api/docs/video)
- [Cloudflare R2 Documentation](https://developers.cloudflare.com/r2)
- [Cloudflare D1 Documentation](https://developers.cloudflare.com/d1)
- [OpenNext for Cloudflare](https://opennext.js.org/cloudflare)
- [Next.js Documentation](https://nextjs.org/docs)
- [Clerk Documentation](https://clerk.com/docs)
- [shadcn/ui Components](https://ui.shadcn.com)
