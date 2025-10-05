# Cena - AI Video Generator

A modern web application that generates videos using the Veo3 API and automatically stores them in Cloudflare R2. Built with Next.js 15, TypeScript, and Tailwind CSS, deployed on Cloudflare Workers.

## Features

- 🎥 **AI Video Generation**: Generate high-quality videos using Google's Veo3 API
- ☁️ **Cloud Storage**: Automatically save generated videos to Cloudflare R2
- ⚡ **Edge Computing**: Deployed on Cloudflare's global edge network for lightning-fast performance
- 🎨 **Modern UI**: Beautiful, responsive interface built with shadcn/ui components
- 🔒 **Secure**: Simple credential management with Cloudflare secrets

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui
- **APIs**: Veo3 (Video Generation), Cloudflare R2 (Storage)
- **Deployment**: Cloudflare Workers
- **Storage**: Cloudflare R2 (S3-compatible)

## Getting Started

### Prerequisites

- Node.js 18+
- npm or pnpm
- Veo3 API access
- Cloudflare account (for R2 storage and deployment)

### Installation

1. Clone the repository:
   \`\`\`bash
   git clone <repository-url>
   cd cena
   \`\`\`

2. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

3. Set up Cloudflare R2:
   \`\`\`bash

   # Follow the simple guide in R2_SETUP.md

   # Takes only 5 minutes!

   \`\`\`

4. Create a \`.env.local\` file:
   \`\`\`bash
   cp .env.template .env.local
   \`\`\`

5. Add your credentials to \`.env.local\`:
   \`\`\`env
   VEO3_API_KEY=your_veo3_key
   CF_R2_ACCOUNT_ID=your_account_id
   CF_R2_ACCESS_KEY_ID=your_access_key
   CF_R2_SECRET_ACCESS_KEY=your_secret_key
   CF_R2_BUCKET_NAME=cena-videos
   \`\`\`
   📖 See [R2_SETUP.md](./R2_SETUP.md) for step-by-step instructions.

### Development

Run the development server:
\`\`\`bash
npm run dev
\`\`\`

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Deployment

Deploy to Cloudflare Workers:

1. Install Wrangler CLI:
   \`\`\`bash
   npm install -g wrangler
   \`\`\`

2. Login to Cloudflare:
   \`\`\`bash
   wrangler login
   \`\`\`

3. Set environment secrets:
   \`\`\`bash
   wrangler secret put VEO3_API_KEY
   wrangler secret put CF_R2_ACCESS_KEY_ID
   wrangler secret put CF_R2_SECRET_ACCESS_KEY
   \`\`\`

4. Build and deploy:
   \`\`\`bash
   npm run deploy
   \`\`\`

## Project Structure

\`\`\`
cena/
├── app/ # Next.js app directory
│ ├── api/ # API routes
│ │ └── generate-video/ # Video generation endpoint
│ ├── globals.css # Global styles
│ ├── layout.tsx # Root layout
│ └── page.tsx # Home page
├── components/ # React components
│ └── ui/ # shadcn/ui components
├── hooks/ # Custom React hooks
├── lib/ # Utility functions
│ ├── services/ # Service layer
│ │ ├── veo3.ts # Veo3 API service
│ │ └── r2.ts # Cloudflare R2 service
│ └── utils.ts # Utility functions
├── public/ # Static assets
├── AGENTS.md # LLM context documentation
├── design-system.md # Design system documentation
├── R2_SETUP.md # R2 storage setup guide
└── README.md # This file
\`\`\`

## Environment Variables

| Variable                    | Description                     | Required         |
| --------------------------- | ------------------------------- | ---------------- |
| \`VEO3_API_KEY\`            | API key for Veo3 service        | Yes              |
| \`VEO3_API_ENDPOINT\`       | Veo3 API endpoint URL           | No (has default) |
| \`CF_R2_ACCOUNT_ID\`        | Cloudflare account ID           | Yes              |
| \`CF_R2_ACCESS_KEY_ID\`     | R2 access key ID                | Yes              |
| \`CF_R2_SECRET_ACCESS_KEY\` | R2 secret access key            | Yes              |
| \`CF_R2_BUCKET_NAME\`       | R2 bucket name                  | Yes              |
| \`CF_R2_PUBLIC_DOMAIN\`     | Custom domain for R2 (optional) | No               |

## API Endpoints

### POST /api/generate-video

Generate a video using the Veo3 API and save it to Cloudflare R2.

**Request Body:**
\`\`\`json
{
"prompt": "A serene sunset over mountains",
"duration": 5,
"aspectRatio": "16:9"
}
\`\`\`

**Response:**
\`\`\`json
{
"success": true,
"videoUrl": "https://drive.google.com/...",
"fileId": "abc123",
"fileName": "cena-1234567890.mp4"
}
\`\`\`

## Contributing

This project is designed to be LLM-friendly. See [AGENTS.md](./AGENTS.md) for guidance on how AI assistants should interact with this codebase.

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.
