# Commands Guide

Complete reference for all commands and workflows in the Cena project.

## Table of Contents

- [NPM Scripts](#npm-scripts)
- [Wrangler Commands](#wrangler-commands)
- [Development Workflow](#development-workflow)
- [Deployment Workflow](#deployment-workflow)
- [Environment Management](#environment-management)
- [D1 Database](#d1-database)
- [R2 Management](#r2-management)
- [Troubleshooting](#troubleshooting)

---

## NPM Scripts

These are the main commands defined in `package.json`:

### Development

```bash
npm run dev
```

**What it does:**

- Starts Next.js development server on `http://localhost:3000`
- Enables hot module reloading
- Good for local development and testing

**When to use:**

- During active development
- Testing UI changes
- Debugging frontend issues

**Note:** This runs locally and doesn't have access to Cloudflare bindings (like R2). For full testing, use `npm run preview`.

---

### Build

```bash
npm run build
```

**What it does:**

- Builds the Next.js application for production
- Optimizes assets and bundles
- Type-checks TypeScript
- Runs linting

**When to use:**

- Before deploying
- To check for build errors
- To verify TypeScript types

**Output:** `.next/` directory with optimized build

---

### Start

```bash
npm start
```

**What it does:**

- Starts the production Next.js server locally
- Requires running `npm run build` first

**When to use:**

- Testing production builds locally
- Not typically used with Cloudflare Workers deployment

---

### Lint

```bash
npm run lint
```

**What it does:**

- Runs ESLint to check code quality
- Identifies potential issues and style violations

**When to use:**

- Before committing code
- To maintain code quality
- To fix linting errors

**Pro tip:** Add `--fix` to automatically fix issues:

```bash
npm run lint -- --fix
```

---

### Preview

```bash
npm run preview
```

**What it does:**

- Builds the application with OpenNext
- Starts a local Cloudflare Workers environment
- Simulates production environment with bindings (R2, etc.)

**When to use:**

- Testing before deployment
- Verifying R2 integration works
- Testing with Cloudflare bindings locally

**Requirements:** Wrangler must be configured

---

### Deploy Commands

The project has two workers that need to be deployed:

#### Deploy API Worker

```bash
npm run deploy:api
```

**What it does:**

1. Builds the Next.js application with OpenNext
2. Deploys the main API worker to Cloudflare Workers
3. Uploads assets to Cloudflare
4. Makes your app live at `https://cena.abcurado.workers.dev`

**When to use:**

- After testing with preview
- When making changes to the main API/UI
- To push changes to production

#### Deploy Video Processor Worker

```bash
npm run deploy:processor
```

**What it does:**

1. Deploys the video processor worker (handles queue processing)
2. Configures queue consumer for video generation tasks
3. Sets up cron triggers for task processing

**When to use:**

- When making changes to `workers/video-processor.ts`
- When updating queue configuration
- After deploying API worker that uses queues

#### Deploy Both Workers

```bash
npm run deploy:all
```

**What it does:**

1. Builds the API worker
2. Deploys both API and processor workers in parallel
3. Ensures both are synchronized

**When to use:**

- Full production deployments
- After major changes affecting both workers
- Initial setup

**Requirements:**

- Must be logged in to Wrangler (`npx wrangler login`)
- Must have proper permissions
- Database migrations must be up to date (see [D1 Database Migrations](#d1-database-migrations))

---

### Generate Cloudflare Types

```bash
npm run cf-typegen
```

**What it does:**

- Generates TypeScript types for Cloudflare environment
- Creates `cloudflare-env.d.ts` file
- Provides type safety for bindings

**When to use:**

- After adding new bindings to `wrangler.jsonc`
- To get TypeScript autocomplete for env variables
- When setting up the project initially

---

## Wrangler Commands

Wrangler is Cloudflare's CLI for managing Workers, R2, and other services.

### Authentication

#### Login

```bash
npx wrangler login
```

**What it does:**

- Opens browser to authenticate with Cloudflare
- Saves credentials locally

**When to use:**

- First time setup
- After logging out
- On a new machine

---

#### Logout

```bash
npx wrangler logout
```

**What it does:**

- Removes stored Cloudflare credentials

**When to use:**

- Switching accounts
- On shared machines

---

### Secret Management

Secrets are encrypted environment variables for production.

#### Add/Update a Secret

```bash
npx wrangler secret put SECRET_NAME
```

**Example - Adding Veo3 API Key:**

```bash
npx wrangler secret put VEO3_API_KEY
```

After running, you'll be prompted to paste the secret value. Press Enter when done.

**What it does:**

- Stores encrypted secret in Cloudflare
- Makes it available in your Worker as `process.env.SECRET_NAME`

**When to use:**

- Setting up API keys
- Storing sensitive credentials
- Adding new secrets

---

#### List Secrets

```bash
npx wrangler secret list
```

**What it does:**

- Shows all secret names (not values)
- Useful for inventory

---

#### Delete a Secret

```bash
npx wrangler secret delete SECRET_NAME
```

**Example:**

```bash
npx wrangler secret delete VEO3_API_KEY
```

**What it does:**

- Permanently removes a secret

**Warning:** This cannot be undone!

---

### D1 Database

#### Create Database

```bash
npx wrangler d1 create DATABASE_NAME
```

**Example:**

```bash
npx wrangler d1 create cena-history
```

**What it does:**

- Creates a new D1 SQLite database
- Returns a database ID to add to `wrangler.jsonc`

**After creation:** Add the binding to `wrangler.jsonc`:

```jsonc
{
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "cena-history",
      "database_id": "<your-database-id>",
      "migrations_dir": "database/migrations"
    }
  ]
}
```

---

#### Run Initial Schema

**First-time setup only:**

```bash
npx wrangler d1 execute DATABASE_NAME --remote --file=database/schema.sql
```

**Example:**

```bash
npx wrangler d1 execute cena-history --remote --file=database/schema.sql
```

**What it does:**

- Creates initial database tables and indexes
- Only needed for fresh database setup
- After this, use migrations for all schema changes

---

#### D1 Database Migrations

**Apply Migrations to Production:**

```bash
npx wrangler d1 migrations apply DATABASE_NAME --remote
```

**Example:**

```bash
npx wrangler d1 migrations apply cena-history --remote
```

**What it does:**

- Reads all migration files from `database/migrations/` (as configured in `wrangler.jsonc`)
- Applies only new migrations that haven't been run
- Tracks applied migrations in D1's internal `_cf_KV` table
- Safe to run multiple times (idempotent)

**When to use:**

- After creating new migration files
- Before deploying code that requires new schema changes
- When setting up database on a new environment

**Migration Workflow:**

1. Create new migration file in `database/migrations/` (e.g., `015_new_feature.sql`)
2. Test migration locally (optional):
   ```bash
   npx wrangler d1 migrations apply cena-history
   ```
3. Apply to production:
   ```bash
   npx wrangler d1 migrations apply cena-history --remote
   ```
4. Deploy code:
   ```bash
   npm run deploy:all
   ```

**List Applied Migrations:**

```bash
npx wrangler d1 migrations list DATABASE_NAME --remote
```

**Example:**

```bash
npx wrangler d1 migrations list cena-history --remote
```

Shows which migrations have been applied.

---

#### Execute SQL Query

```bash
npx wrangler d1 execute DATABASE_NAME --remote --command="SQL_QUERY"
```

**Example:**

```bash
npx wrangler d1 execute cena-history --remote --command="SELECT * FROM video_history LIMIT 10"
```

**What it does:**

- Runs a single SQL command
- Useful for quick queries and debugging
- Does NOT run migrations (use `migrations apply` for that)

---

### R2 Bucket Management

#### List Buckets

```bash
npx wrangler r2 bucket list
```

**What it does:**

- Shows all R2 buckets in your account

---

#### Create Bucket

```bash
npx wrangler r2 bucket create BUCKET_NAME
```

**Example:**

```bash
npx wrangler r2 bucket create cena-videos
```

**What it does:**

- Creates a new R2 bucket
- Buckets are private by default

---

#### Delete Bucket

```bash
npx wrangler r2 bucket delete BUCKET_NAME
```

**What it does:**

- Deletes a bucket and all its contents

**Warning:** This is permanent and cannot be undone!

---

#### List Objects in Bucket

```bash
npx wrangler r2 object list BUCKET_NAME
```

**Example:**

```bash
npx wrangler r2 object list cena-videos
```

**What it does:**

- Lists all files in the bucket
- Shows keys, sizes, and metadata

---

#### Upload Object

```bash
npx wrangler r2 object put BUCKET_NAME/KEY --file=PATH
```

**Example:**

```bash
npx wrangler r2 object put cena-videos/test.mp4 --file=./video.mp4
```

**What it does:**

- Uploads a file to R2

---

#### Download Object

```bash
npx wrangler r2 object get BUCKET_NAME/KEY --file=PATH
```

**Example:**

```bash
npx wrangler r2 object get cena-videos/videos/123-video.mp4 --file=./downloaded.mp4
```

**What it does:**

- Downloads a file from R2

---

#### Delete Object

```bash
npx wrangler r2 object delete BUCKET_NAME/KEY
```

**Example:**

```bash
npx wrangler r2 object delete cena-videos/videos/123-video.mp4
```

**What it does:**

- Deletes a specific file from R2

---

### Worker Management

#### View Live Logs

```bash
npx wrangler tail
```

**What it does:**

- Streams live logs from your deployed Worker
- Shows console.log, errors, and requests in real-time

**When to use:**

- Debugging production issues
- Monitoring live traffic
- Seeing what's happening in production

**Example output:**

```
[2025-10-05 15:00:00] GET /api/generate-video
[2025-10-05 15:00:01] console.log: "Generating video with prompt: sunset"
```

**Pro tip:** Filter by status code:

```bash
npx wrangler tail --status=error
```

---

#### Deploy Manually

```bash
npx wrangler deploy
```

**What it does:**

- Deploys the built Worker (from `.open-next/worker.js`)
- Updates the live site

**Note:** Typically use `npm run deploy:api`, `npm run deploy:processor`, or `npm run deploy:all` instead, which build first.

---

#### View Deployments

```bash
npx wrangler deployments list
```

**What it does:**

- Shows recent deployments with timestamps and versions

---

### Generate Types

```bash
npx wrangler types
```

**What it does:**

- Generates TypeScript definitions for Cloudflare bindings
- Creates type safety for R2, KV, etc.

**Example:**

```bash
npx wrangler types --env-interface CloudflareEnv cloudflare-env.d.ts
```

---

## Development Workflow

### Initial Setup

1. **Clone and Install**

   ```bash
   git clone <repo-url>
   cd cena
   npm install
   ```

2. **Login to Cloudflare**

   ```bash
   npx wrangler login
   ```

3. **Create R2 Bucket** (if not exists)

   ```bash
   npx wrangler r2 bucket create cena-videos
   ```

4. **Set Secrets**

   ```bash
   npx wrangler secret put VEO3_API_KEY
   npx wrangler secret put CLERK_SECRET_KEY
   ```

5. **Generate Types**

   ```bash
   npm run cf-typegen
   ```

6. **Test Locally**
   ```bash
   npm run dev
   ```

---

### Daily Development

1. **Start Dev Server**

   ```bash
   npm run dev
   ```

2. **Make Changes**

   - Edit files in `app/`, `lib/`, `components/`
   - Changes auto-reload

3. **Test Changes**

   - Open `http://localhost:3000`
   - Test in browser

4. **Lint Code**

   ```bash
   npm run lint
   ```

5. **Preview with R2** (when testing integrations)
   ```bash
   npm run preview
   ```

---

## Deployment Workflow

### Standard Deployment

1. **Run Database Migrations (if needed)**

   If you've created new migration files, apply them first:

   ```bash
   npx wrangler d1 migrations apply cena-history --remote
   ```

2. **Test Locally**

   ```bash
   npm run preview
   ```

3. **Verify Everything Works**

   - Test all features
   - Check console for errors

4. **Deploy to Production**

   **Option A: Deploy both workers (recommended)**

   ```bash
   npm run deploy:all
   ```

   **Option B: Deploy individually**

   ```bash
   # Deploy main API worker
   npm run deploy:api

   # Deploy video processor worker
   npm run deploy:processor
   ```

5. **Verify Deployment**

   - Visit `https://cena.abcurado.workers.dev`
   - Test production site
   - Check that video generation works

6. **Monitor Logs** (optional)

   ```bash
   # Main API worker logs
   npx wrangler tail

   # Video processor worker logs
   npm run tail:processor
   ```

---

### Emergency Rollback

If something goes wrong after deployment:

1. **Check Deployments**

   ```bash
   npx wrangler deployments list
   ```

2. **Find Previous Working Version**
   Look for the version ID before the broken deploy

3. **Redeploy** (no official rollback, must redeploy)
   ```bash
   git checkout <previous-commit>
   npm run deploy
   ```

---

## Environment Management

### Local Development (.env.local)

Create `.env.local` for local development:

```env
VEO3_API_KEY=your_local_key
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_key
CLERK_SECRET_KEY=your_clerk_secret
```

**Note:** This file is gitignored and only used for `npm run dev`

---

### Production (Wrangler Secrets)

For production on Cloudflare Workers, use secrets:

```bash
npx wrangler secret put VEO3_API_KEY
npx wrangler secret put CLERK_SECRET_KEY
```

**Environment Variables vs Secrets:**

- **Secrets:** Encrypted, for sensitive data (API keys, passwords)
- **Environment Variables:** Plain text, for non-sensitive config

To add non-secret env vars, add to `wrangler.jsonc`:

```json
{
  "vars": {
    "ENVIRONMENT": "production"
  }
}
```

---

## R2 Management

### View All Videos

```bash
npx wrangler r2 object list cena-videos --prefix=videos/
```

**What it shows:**

- All videos in the `videos/` directory
- File sizes
- Upload timestamps

---

### Check Bucket Size

```bash
npx wrangler r2 bucket list
```

Shows storage usage for each bucket.

---

### Clean Up Old Videos

List videos:

```bash
npx wrangler r2 object list cena-videos --prefix=videos/
```

Delete specific video:

```bash
npx wrangler r2 object delete cena-videos/videos/1234567890-veo3.mp4
```

---

### Backup Videos

Download all videos locally:

```bash
# List all videos first
npx wrangler r2 object list cena-videos --prefix=videos/ > videos-list.txt

# Download each one (manual or script)
npx wrangler r2 object get cena-videos/videos/video1.mp4 --file=./backup/video1.mp4
```

---

## Troubleshooting

### "Not logged in"

```bash
npx wrangler login
```

---

### "Bucket not found"

Create it:

```bash
npx wrangler r2 bucket create cena-videos
```

---

### "Secret not found"

Add it:

```bash
npx wrangler secret put VEO3_API_KEY
```

---

### Build Errors

1. Clean and rebuild:
   ```bash
   rm -rf .next .open-next node_modules
   npm install
   npm run build
   ```

---

### Type Errors

Regenerate types:

```bash
npm run cf-typegen
```

---

### R2 Not Working in Preview

Make sure `wrangler.jsonc` has the R2 binding:

```json
{
  "r2_buckets": [
    {
      "binding": "R2_BUCKET",
      "bucket_name": "cena-videos"
    }
  ]
}
```

---

### Can't See Logs

Run tail in real-time:

```bash
npx wrangler tail --format pretty
```

Then trigger the action in your app.

---

## Quick Reference

| Task                 | Command                                               |
| -------------------- | ----------------------------------------------------- |
| Start dev server     | `npm run dev`                                         |
| Build for production | `npm run build`                                       |
| Preview locally      | `npm run preview`                                     |
| Deploy API worker    | `npm run deploy:api`                                  |
| Deploy processor     | `npm run deploy:processor`                            |
| Deploy both workers  | `npm run deploy:all`                                  |
| Apply migrations     | `npx wrangler d1 migrations apply DB --remote`        |
| View live logs       | `npx wrangler tail`                                   |
| Add secret           | `npx wrangler secret put NAME`                        |
| List secrets         | `npx wrangler secret list`                            |
| Create D1 database   | `npx wrangler d1 create NAME`                         |
| Run SQL migration    | `npx wrangler d1 execute DB --remote --file=FILE`     |
| Query D1             | `npx wrangler d1 execute DB --remote --command="SQL"` |
| Create R2 bucket     | `npx wrangler r2 bucket create NAME`                  |
| List R2 objects      | `npx wrangler r2 object list BUCKET`                  |
| Generate types       | `npm run cf-typegen`                                  |
| Login to Cloudflare  | `npx wrangler login`                                  |

---

## Tips & Best Practices

### 1. Always Run Migrations Before Deploy

If you've added new migration files, apply them first:

```bash
npx wrangler d1 migrations apply cena-history --remote
```

Then deploy:

```bash
npm run preview
# Test everything
npm run deploy:all
```

### 2. Use Secrets for Sensitive Data

Never commit API keys to git. Use Wrangler secrets:

```bash
npx wrangler secret put API_KEY
```

### 3. Monitor Your Deployments

Keep logs running during deployment:

```bash
npx wrangler tail &
npm run deploy
```

### 4. Keep Dependencies Updated

```bash
npm update
npm audit fix
```

### 5. Version Control & Deployment Checklist

Always commit before deploying:

```bash
git add .
git commit -m "Description of changes"

# If you have new migrations:
npx wrangler d1 migrations apply cena-history --remote

# Then deploy:
npm run deploy:all
```

---

## Need Help?

- **Cloudflare Docs:** https://developers.cloudflare.com
- **Wrangler Docs:** https://developers.cloudflare.com/workers/wrangler
- **Next.js Docs:** https://nextjs.org/docs
- **Project Issues:** Check `AGENTS.md` for architecture details

---

**Last Updated:** October 2025  
**Cena Version:** 0.1.0
