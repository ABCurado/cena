# Agent Instructions for Cena

This document provides context and guidelines for Large Language Models (LLMs) working with this codebase.

## Project Overview

**Cena** is a Next.js application that:

1. Generates videos using 19 AI models via Runware's unified API (Sora 2, Wan, KlingAI, Google Veo 3.1, MiniMax, Seedance, Vidu, LTX, PixVerse, Grok, Runway) based on text prompts and optional reference images
2. Allows users to select model, resolution, and duration with transparent pricing (defaults to highest resolution)
3. Supports image-to-video generation with uploaded reference images as first frame
4. Automatically uploads generated videos to Cloudflare R2
5. Runs on Cloudflare Workers for global edge deployment
6. Displays model information and pricing on video cards with badges

## Architecture

### Tech Stack

- **Frontend**: Next.js 15 + TypeScript + Tailwind CSS
- **UI Components**: shadcn/ui (pre-built, customizable components)
- **Backend**: Next.js API Routes
- **APIs**: Runware (unified video generation API), Cloudflare R2 (storage)
- **LLM**: Vercel AI SDK with Anthropic provider (for LLM features like prompt generation)
- **Database**: Cloudflare D1 (SQLite-compatible serverless database)
- **Deployment**: Cloudflare Workers (via @cloudflare/next-on-pages)

### Key Directories

```
app/
├── api/
│   ├── generate-video/  # Main API endpoint for video generation
│   ├── history/         # Video history feed endpoint
│   └── video/[key]/     # Video serving endpoint
├── layout.tsx           # Root layout with global styles
└── page.tsx             # Main UI page

lib/
├── services/
│   ├── runware.ts      # Runware unified API integration
│   ├── types.ts        # Shared types, model definitions, and pricing
│   └── r2.ts           # Cloudflare R2 integration
└── utils.ts            # Utility functions

components/
├── ui/                  # shadcn/ui components
└── VideoHistory.tsx    # History feed component with model badges

database/
├── schema.sql          # D1 database schema
└── migrations/
    └── 001_add_model_column.sql  # Migration for model tracking
```

## Design Patterns

### 1. Service Layer Pattern

All external API interactions are encapsulated in service modules:

- `lib/services/runware.ts` - Handles Runware unified video generation API calls for all models
- `lib/services/types.ts` - Defines model configurations, pricing, resolution/duration options, and unified interfaces
- `lib/services/r2.ts` - Handles Cloudflare R2 storage operations

Database schemas are in `database/` directory:

- `database/schema.sql` - D1 database schema for video history
- `database/migrations/` - Database migrations for schema changes

This keeps API routes clean and makes the service reusable. The Runware service uses a single API to access 20+ AI models with consistent interfaces, making it easy to add new models as Runware adds them.

### 2. Type Safety

- All API requests/responses use Zod for runtime validation
- TypeScript interfaces define all data structures
- No `any` types unless absolutely necessary

### 3. Error Handling

- Services throw descriptive errors
- API routes catch errors and return appropriate HTTP status codes
- User-facing errors are shown via toast notifications

### 4. Authentication

- Cloudflare R2 uses bindings (no credentials needed)
- Runware uses Bearer token authentication
- Credentials are never hardcoded, always from environment variables

## UI/UX Guidelines

### Component Usage

This project uses shadcn/ui components. Always prefer these over custom implementations:

- `Button` - All button interactions
- `Card` - Content containers
- `Input` / `Textarea` - Form inputs
- `Progress` - Progress indicators
- `Toast` - Notifications

### Styling

- Use Tailwind utility classes
- Follow the CSS variable system defined in `globals.css`
- Maintain consistent spacing (rem-based)
- Keep colors semantic (primary, secondary, destructive, etc.)

### Responsive Design

- Mobile-first approach
- Use Tailwind responsive prefixes (`sm:`, `md:`, `lg:`)
- Test layouts at multiple breakpoints

## API Development

### Adding New Endpoints

1. Create route handler in `app/api/[endpoint]/route.ts`
2. Define request/response schemas with Zod
3. Add service functions if calling external APIs
4. Handle errors gracefully
5. Update README with endpoint documentation

### Example API Route Structure

```typescript
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  /* ... */
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const data = schema.parse(body);
    // Process request
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
```

## Environment Configuration

### Required Variables

- `RUNWARE_API_KEY` - Runware API authentication (provides access to all 17+ models)
- `ANTHROPIC_API_KEY` - Anthropic API key for LLM features (e.g., "I'm feeling lucky" prompt generation)

### Optional Variables

- `PAID_PLAN_SLUGS` - Comma-separated Clerk Billing plan slugs that count as paid, used by the free generation limit. Bare slugs (`pro`) are checked against both `user:` and `org:` payer types; prefix explicitly to pin one. Defaults to `pro`.

### Free Generation Limit

Users who are not on a paid plan get a lifetime allowance of
`FREE_GENERATION_LIMIT` (currently **1**) video generations, enforced in
`lib/services/generation-limits.ts`.

Key details when changing this:

- **Source of truth is `video_tasks`**, not `video_history`. History also holds manually uploaded videos and its rows are deletable, which would refund the allowance. Tasks with `status = 'failed'` do not count, so a failed generation is retryable.
- **The check gates on "is paid"**, never "is free". A `PAID_PLAN_SLUGS` value that does not match the Clerk dashboard therefore treats everyone as free instead of granting unlimited generations.
- **`count` must be clamped, not just checked.** `/api/generate-video` accepts `count` up to 5, so the remaining allowance is folded into the same `Math.min` as the concurrent-task cap.
- **The insert is atomic.** Free users insert via `INSERT_TASK_WITHIN_FREE_LIMIT_SQL`, which re-counts inside the statement, so concurrent requests cannot both spend the last free generation. Check `meta.changes` on the result.
- **`/api/test-generate-video` is paid-only.** It generates synchronously and bills the provider without writing a `video_tasks` row, so leaving it open would bypass the cap entirely.
- Exhausted free users get HTTP **402** with a message pointing at `/pricing`; both `app/page.tsx` and `app/workspaces/[id]/page.tsx` already surface `error` in a toast.

### Available Models via Runware

Runware provides access to 19 video generation models through a single API:

**OpenAI Sora Models:**

- **Sora 2** (720p, 4-12s) - $0.80
- **Sora 2 Pro** (720p/1080p, 4-12s) - $2.40

**Alibaba Wan Models:**

- **Wan 2.7** (720p/1080p, 5s) - $0.75 - Multi-shot storytelling with native audio & auto-dubbing

**MiniMax Models:**

- **MiniMax Hailuo 2.3** (768p/1080p, 6-10s) - $0.49

**ByteDance Seedance Models:**

- **Seedance 1.0 Lite** (720p/1080p, 3-12s) - $0.143
- **Seedance 1.5 Pro** (720p/1080p, 3-12s) - $0.50 - Joint audio-video with lip sync & multilingual

**Google Veo 3.1 Models:**

- **Google Veo 3.1** (720p/1080p, 8s) - $1.60 - Cinematic video with frame/reference images
- **Google Veo 3.1 Fast** (720p/1080p, 8s) - $0.80 - Fast cinematic video with audio
- **Google Veo 3.1 Lite** (720p/1080p, 4-8s) - $0.35 - Budget Veo with native audio

**KlingAI Models:**

- **Kling VIDEO O3 Standard** (1080p, 3-15s) - $0.40 - Cost-efficient HD with native audio
- **Kling VIDEO O3 Pro** (1080p, 3-15s) - $1.00 - Pro-grade detail & motion realism

**Vidu Models:**

- **Vidu Q3** (1080p, 8s) - $0.55 - Multimodal video with native audio & multi-shot
- **Vidu Q3 Turbo** (720p, 8s) - $0.18 - Speed-optimized with synchronized audio

**Lightricks LTX Models:**

- **LTX-2.3 Fast** (1080p/1440p/4K, 6-20s) - $0.24 - Rapid generation with synchronized audio
- **LTX-2.3** (1080p/1440p/4K, 6-10s) - $0.36 - Pro-grade video with native audio

**PixVerse Models:**

- **PixVerse V5.6** (1080p, 5s) - $0.30 - Improved stability & motion clarity with audio

**xAI Grok Models:**

- **Grok Imagine Video** (720p, 10s) - $0.50 - Native audio video from text or images

**Runway Models:**

- **Runway Gen-4.5** (1080p, 5-10s) - $1.50 - High visual fidelity & smooth motion

Users can select resolution and duration options for models that support multiple configurations.

### Cloudflare Bindings

R2 and D1 are accessed via Cloudflare bindings configured in `wrangler.jsonc`:

```bash
# No environment variables needed for R2 or D1
# Bindings are automatically injected by Cloudflare Workers
```

## Cloudflare Workers Deployment

### Architecture

The project uses a **two-worker architecture**:

1. **Main API Worker** (`wrangler.jsonc`):

   - Handles Next.js application (API routes, UI)
   - Serves user-facing pages and API endpoints
   - Produces video generation tasks to queue

2. **Video Processor Worker** (`wrangler.consumer.jsonc`):
   - Consumes video generation tasks from queue
   - Processes video generation asynchronously
   - Handles polling Runware API and uploading to R2

### Build Process

```bash
npm run build:api     # Build Next.js app with OpenNext
npm run preview       # Test locally with Cloudflare bindings
npm run deploy:api    # Deploy main API worker only
npm run deploy:processor  # Deploy video processor worker only
npm run deploy:all   # Deploy both workers (recommended)
```

### Database Migrations

**Important:** Always apply database migrations before deploying code that uses new schema changes.

**Apply migrations:**

```bash
# Apply all pending migrations to production
npx wrangler d1 migrations apply cena-history --remote

# Check which migrations have been applied
npx wrangler d1 migrations list cena-history --remote
```

**Migration workflow:**

1. Create migration file in `database/migrations/` (e.g., `015_new_feature.sql`)
2. Apply migration to production:
   ```bash
   npx wrangler d1 migrations apply cena-history --remote
   ```
3. Deploy code:
   ```bash
   npm run deploy:all
   ```

**Migration files** are automatically tracked by Wrangler via the `migrations_dir` setting in `wrangler.jsonc`. Wrangler ensures each migration runs only once.

### Edge Runtime Considerations

- Avoid Node.js-specific APIs
- Keep bundle sizes small
- Use environment variables for configuration
- Test edge-compatible code paths

## Common Tasks

### Adding a New UI Component

1. Check if shadcn/ui has the component: https://ui.shadcn.com
2. If yes, add it: `npx shadcn@latest add [component-name]`
3. If no, build custom component following shadcn patterns

### Modifying Video Generation

The Runware service handles all models through a unified API:

1. Update `lib/services/runware.ts` to modify API call behavior
2. Update interfaces in `lib/services/types.ts` if changing request/response format
3. Update request schema in `app/api/generate-video/route.ts` if adding new parameters
4. Update UI form in `app/page.tsx` if adding new user-facing options

### Image-to-Video Generation

The app supports image-to-video generation using uploaded reference images:

1. **Image Upload**: Users upload images via workspace image library
2. **Image Selection**: Images are stored in R2 with metadata in D1 database
3. **Image-to-Video**: Selected images are uploaded to Runware and used as first frame
4. **Flow**:
   - User uploads image to workspace → saved to R2
   - User selects image(s) when generating video
   - API fetches R2 keys from database using image IDs
   - Worker uploads image URL to Runware to get UUID
   - Runware generates video using image as first frame
5. **Files involved**:
   - `app/workspaces/[id]/page.tsx` - Image selection UI
   - `app/api/generate-video/route.ts` - Accepts image_ids parameter
   - `workers/video-processor.ts` - Passes imageR2Keys to video generation
   - `lib/services/runware.ts` - Uploads images and adds frameImages parameter

### Adding a New AI Model

When Runware adds new models to their API:

1. **Find model information**: See "Model Information Resources" section below
2. **Update types**: Add the new model to `VideoModel` type in `lib/services/types.ts`
3. **Update model list**: Add model configuration to `AVAILABLE_MODELS` array including:
   - Model ID and API identifier (AIR format: `provider:id@version`)
   - Display name and description
   - Badge emoji
   - Price per video
   - Available resolution options (use explicit "WxH (description)" format)
   - Available duration options
4. **Update resolution parsing** (if needed): Add resolution parsing logic in `lib/services/runware.ts` if the model uses a non-standard format
5. **Update documentation**: Add the new model to this file

No service file changes needed - Runware handles all models through the same API!

### Model Information Resources

When adding or troubleshooting AI video models, use these official Runware resources:

#### Primary Sources

1. **Runware Models Directory** - https://runware.ai/models#video-featured

   - Browse all available video models with visual examples
   - See model AIR identifiers (e.g., `lightricks:2@0`)
   - Check popularity metrics and model capabilities
   - Access direct links to Playground for testing

2. **Runware API Documentation** - https://runware.ai/docs/en/video-inference/api-reference

   - Complete API reference with all parameters
   - Request/response examples
   - Model-specific requirements and limitations

3. **Provider-Specific Documentation**
   - OpenAI Sora: https://runware.ai/docs/en/providers/openai
   - Lightricks LTX: https://runware.ai/docs/en/providers/lightricks
   - Google Veo: https://runware.ai/docs/en/providers/google
   - KlingAI: https://runware.ai/docs/en/providers/klingai
   - ByteDance (Seedance): https://runware.ai/docs/en/providers/bytedance
   - MiniMax: https://runware.ai/docs/en/providers/minimax
   - Vidu: https://runware.ai/docs/en/providers/vidu
   - PixVerse: https://runware.ai/docs/en/providers/pixverse
   - Wan: https://runware.ai/docs/en/providers/wan

#### What to Look For

When adding or verifying a model, gather:

- **AIR Identifier**: Format is `provider:id@version` (e.g., `lightricks:2@0`)
- **Supported Resolutions**: Exact width×height values (e.g., 1920×1080, 2560×1440)
- **Duration Options**: Available video lengths in seconds (e.g., 6, 8, 10)
- **Special Features**: Frame images, reference images, audio generation, etc.
- **Pricing**: Cost per video generation (check latest pricing page)
- **Rate Limits**: Any model-specific rate limiting or quotas

#### Troubleshooting Model Errors

If you encounter model-related errors:

1. **"Invalid value for 'model' parameter"**

   - Verify the AIR identifier matches exactly (case-sensitive)
   - Check https://runware.ai/models#video-featured for the correct identifier
   - Ensure `AVAILABLE_MODELS` in `types.ts` has the correct `apiModel` value

2. **"Unsupported resolution/duration"**

   - Check provider-specific docs for supported values
   - Verify resolution parsing logic in `runware.ts` for that model
   - Ensure width×height values match model requirements exactly

3. **"Model not found" or timeout errors**
   - Model may be temporarily unavailable
   - Check Runware status page or Discord for outages
   - Try a different model from the same provider

### Changing Storage Behavior

1. Modify `lib/services/r2.ts`
2. Update bucket configuration, CORS, or metadata
3. Update `UploadOptions` interface if needed

### Adding LLM Features

For LLM-powered features like "I'm feeling lucky" (generating random video prompts), use the **Vercel AI SDK** with **Anthropic** as the provider:

1. **Package**: Use `ai` (Vercel AI SDK) and `@ai-sdk/anthropic` (Anthropic provider)
2. **Service Layer**: Create LLM service functions in `lib/services/` (e.g., `lib/services/llm.ts`)
3. **API Routes**: Create API routes in `app/api/` that use the LLM service
4. **Streaming**: Use AI SDK's streaming capabilities for real-time responses
5. **Environment**: Require `ANTHROPIC_API_KEY` environment variable

**Preferred Model**: `claude-haiku-4-5-20251001` should be used as the preferred model for all LLM features.

**Example Structure:**

```typescript
// lib/services/llm.ts
import { anthropic } from "@ai-sdk/anthropic";
import { generateText } from "ai";

export async function generatePrompt(suggestion?: string) {
  const { text } = await generateText({
    model: anthropic("claude-haiku-4-5-20251001"),
    prompt: `Generate a creative video prompt${
      suggestion ? ` based on: ${suggestion}` : ""
    }`,
  });
  return text;
}
```

**API Route Example:**

```typescript
// app/api/generate-prompt/route.ts
import { generatePrompt } from "@/lib/services/llm";

export async function POST(request: NextRequest) {
  const { suggestion } = await request.json();
  const prompt = await generatePrompt(suggestion);
  return NextResponse.json({ prompt });
}
```

Always follow the service layer pattern - keep LLM logic in services, not directly in API routes.

## Best Practices for LLMs

### When Making Changes

1. **Understand context**: Read related files before editing
2. **Maintain patterns**: Follow existing code structure
3. **Type safety**: Always add TypeScript types
4. **Test locally**: Suggest running `npm run dev` to test
5. **Update docs**: Keep README and this file in sync

### When Adding Features

1. **Service layer first**: Add business logic to services
2. **API route second**: Create/update API endpoints
3. **UI last**: Build/update frontend components
4. **Documentation**: Update README with new features

### When Debugging

1. Check browser console for client-side errors
2. Check terminal for server-side errors
3. Verify environment variables are set
4. Test API endpoints independently (e.g., with curl)

## Code Quality

### Linting

```bash
npm run lint
```

### Type Checking

TypeScript is configured to be strict. Fix all type errors.

### File Organization

- One component per file
- Colocate related types with implementations
- Keep files focused and under 300 lines when possible

## Resources

- [Next.js Docs](https://nextjs.org/docs)
- [shadcn/ui Components](https://ui.shadcn.com)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Cloudflare Workers](https://developers.cloudflare.com/workers)
- [Cloudflare R2](https://developers.cloudflare.com/r2/)

## Getting Help

When stuck:

1. Check error messages carefully
2. Review related files for patterns
3. Consult official documentation
4. Check environment variable configuration

Remember: This codebase is designed to be clear and maintainable. Keep it that way!
