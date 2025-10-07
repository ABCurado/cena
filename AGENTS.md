# Agent Instructions for Cena

This document provides context and guidelines for Large Language Models (LLMs) working with this codebase.

## Project Overview

**Cena** is a Next.js application that:

1. Generates videos using multiple AI models (Veo3, OpenAI Sora, RunwayML Gen-4) based on text prompts
2. Automatically uploads generated videos to Cloudflare R2
3. Runs on Cloudflare Workers for global edge deployment
4. Displays model information on video cards with badges

## Architecture

### Tech Stack

- **Frontend**: Next.js 15 + TypeScript + Tailwind CSS
- **UI Components**: shadcn/ui (pre-built, customizable components)
- **Backend**: Next.js API Routes
- **APIs**: Veo3 (Google video generation), OpenAI Sora (OpenAI video generation), Cloudflare R2 (storage)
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
│   ├── veo3.ts         # Veo3 API integration
│   ├── openai.ts       # OpenAI Sora API integration
│   ├── types.ts        # Shared types and model definitions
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

- `lib/services/veo3.ts` - Handles Veo3 API calls
- `lib/services/openai.ts` - Handles OpenAI Sora API calls
- `lib/services/types.ts` - Defines unified interfaces for all video generation services
- `lib/services/r2.ts` - Handles Cloudflare R2 storage operations

Database schemas are in `database/` directory:

- `database/schema.sql` - D1 database schema for video history
- `database/migrations/` - Database migrations for schema changes

This keeps API routes clean and makes services reusable. All video generation services implement a unified interface defined in `types.ts`, making it easy to add new models in the future.

### 2. Type Safety

- All API requests/responses use Zod for runtime validation
- TypeScript interfaces define all data structures
- No `any` types unless absolutely necessary

### 3. Error Handling

- Services throw descriptive errors
- API routes catch errors and return appropriate HTTP status codes
- User-facing errors are shown via toast notifications

### 4. Authentication

- Cloudflare R2 uses S3-compatible access keys
- Veo3 uses API key authentication
- OpenAI uses Bearer token authentication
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

- `VEO3_API_KEY` - Veo3 API authentication (required for Veo3 model)
- `OPENAI_API_KEY` - OpenAI API authentication (required for OpenAI Sora model)
- `CF_R2_ACCOUNT_ID` - Cloudflare account ID
- `CF_R2_ACCESS_KEY_ID` - R2 access key
- `CF_R2_SECRET_ACCESS_KEY` - R2 secret key
- `CF_R2_BUCKET_NAME` - R2 bucket name

### Model-Specific Requirements

Each AI model requires its own API key:

- **Veo3**: Set `VEO3_API_KEY` from Google AI Studio
- **OpenAI Sora**: Set `OPENAI_API_KEY` from OpenAI Platform

You only need to set API keys for the models you plan to use.

### Authentication Setup

R2 authentication uses simple access keys:

```bash
# Get these from Cloudflare Dashboard > R2 > Manage R2 API Tokens
# See R2_SETUP.md for detailed instructions
```

## Cloudflare Workers Deployment

### Build Process

```bash
npm run pages:build   # Build with @cloudflare/next-on-pages
npm run preview       # Test locally
npm run deploy        # Deploy to Cloudflare
```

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

For existing models:

1. Update the specific service file (`lib/services/veo3.ts` or `lib/services/openai.ts`)
2. Update interfaces in `lib/services/types.ts` if changing the unified interface
3. Update request schema in `app/api/generate-video/route.ts` if needed
4. Update UI form in `app/page.tsx` if adding new parameters

### Adding a New AI Model

To add support for a new video generation model:

1. **Create service file**: Add `lib/services/[model-name].ts`
   - Implement the `VideoGenerateOptions` interface
   - Return `VideoGenerationResult` with the model identifier
2. **Update types**: Add the new model to `VideoModel` type in `lib/services/types.ts`
3. **Update model list**: Add model info to `AVAILABLE_MODELS` in `lib/services/types.ts`
4. **Update API route**: Add conditional logic in `app/api/generate-video/route.ts`
5. **Add environment variable**: Document the new API key requirement
6. **Update documentation**: Add the new model to `AGENTS.md`

### Changing Storage Behavior

1. Modify `lib/services/r2.ts`
2. Update bucket configuration, CORS, or metadata
3. Update `UploadOptions` interface if needed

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
