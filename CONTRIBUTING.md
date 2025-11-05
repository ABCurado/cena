# Contributing to Cena

Thank you for your interest in contributing to Cena! This document provides guidelines and instructions for contributing to the project.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [Making Changes](#making-changes)
- [Code Style Guidelines](#code-style-guidelines)
- [Testing](#testing)
- [Submitting Changes](#submitting-changes)
- [Architecture](#architecture)

## Code of Conduct

This project adheres to a Code of Conduct. By participating, you are expected to uphold this code. Please read [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) before contributing.

## Getting Started

1. **Fork the repository** on GitHub
2. **Clone your fork** locally:
   ```bash
   git clone https://github.com/YOUR_USERNAME/cena.git
   cd cena
   ```
3. **Add upstream remote**:
   ```bash
   git remote add upstream https://github.com/ORIGINAL_OWNER/cena.git
   ```

## Development Setup

### Prerequisites

- Node.js 18 or higher
- npm or pnpm
- [Cloudflare account](https://dash.cloudflare.com/sign-up)
- [Runware API key](https://runware.ai)
- [Clerk account](https://clerk.com)

### Initial Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up Cloudflare resources**:
   ```bash
   # Login to Cloudflare
   npx wrangler login

   # Create R2 bucket
   npx wrangler r2 bucket create cena-videos

   # Create D1 database
   npx wrangler d1 create cena-history
   # Note the database_id from the output
   ```

3. **Configure wrangler**:
   ```bash
   # Copy example configuration files
   cp wrangler.example.jsonc wrangler.jsonc
   cp wrangler.consumer.example.jsonc wrangler.consumer.jsonc

   # Edit both files and replace:
   # - YOUR_CLOUDFLARE_ACCOUNT_ID with your account ID
   # - YOUR_D1_DATABASE_ID with your database ID
   ```

4. **Set up database schema**:
   ```bash
   # Run initial schema
   npx wrangler d1 execute cena-history --remote --file=database/schema.sql

   # Apply migrations
   npx wrangler d1 migrations apply cena-history --remote
   ```

5. **Set up environment variables**:
   ```bash
   # Copy example environment file
   cp .env.example .env.local

   # Edit .env.local and add your actual keys
   ```

6. **Generate TypeScript types**:
   ```bash
   npm run cf-typegen
   ```

7. **Start development server**:
   ```bash
   npm run dev
   ```

Visit [http://localhost:3000](http://localhost:3000) to see your local instance.

## Making Changes

### Branch Naming

Create a descriptive branch for your changes:

- `feature/description` - For new features
- `fix/description` - For bug fixes
- `docs/description` - For documentation updates
- `refactor/description` - For code refactoring

Example:
```bash
git checkout -b feature/add-new-model-support
```

### Commit Messages

Write clear, descriptive commit messages:

- Use the imperative mood ("Add feature" not "Added feature")
- Keep the first line under 72 characters
- Reference issues and pull requests when relevant

Example:
```
Add support for new AI model

- Integrate XYZ model via Runware API
- Update model selection dropdown
- Add pricing information

Fixes #123
```

## Code Style Guidelines

### TypeScript

- Use TypeScript for all new files
- Avoid `any` types - use proper typing or `unknown`
- Export types and interfaces that might be reused
- Use Zod for runtime validation of external data

### React Components

- Use functional components with hooks
- Prefer named exports over default exports
- Keep components focused and single-purpose
- Use shadcn/ui components when available

### File Organization

- Place React components in `components/`
- Place API routes in `app/api/`
- Place service integrations in `lib/services/`
- Place shared types in `lib/services/types.ts`
- Place database files in `database/`

### Styling

- Use Tailwind utility classes
- Follow the design system in `design-system.md`
- Use CSS variables defined in `app/globals.css`
- Maintain mobile-first responsive design

### API Development

- Follow the service layer pattern (see [AGENTS.md](./AGENTS.md))
- Use Zod schemas for request/response validation
- Return appropriate HTTP status codes
- Handle errors gracefully with descriptive messages

## Testing

### Manual Testing

Before submitting a pull request:

1. **Test locally**:
   ```bash
   npm run dev
   ```

2. **Test the production build**:
   ```bash
   npm run preview
   ```

3. **Verify linting**:
   ```bash
   npm run lint
   ```

4. **Test key workflows**:
   - Video generation with different models
   - Image-to-video generation
   - Video history display
   - User authentication flow

### Adding New AI Models

When adding support for a new AI model:

1. Check [Runware's model directory](https://runware.ai/models#video-featured)
2. Update `AVAILABLE_MODELS` in `lib/services/types.ts`
3. Test video generation with the new model
4. Verify pricing is correct
5. Update documentation in `AGENTS.md`

## Submitting Changes

### Pull Request Process

1. **Update your fork**:
   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

2. **Push your changes**:
   ```bash
   git push origin your-branch-name
   ```

3. **Create a Pull Request** on GitHub with:
   - Clear title describing the change
   - Detailed description of what changed and why
   - Screenshots for UI changes
   - Reference to any related issues

4. **Address review feedback**:
   - Make requested changes
   - Push updates to the same branch
   - Respond to comments

### Pull Request Checklist

- [ ] Code follows the style guidelines
- [ ] All linting checks pass (`npm run lint`)
- [ ] Changes have been tested locally
- [ ] Documentation has been updated (if needed)
- [ ] Commit messages are clear and descriptive
- [ ] No sensitive information (API keys, credentials) is included

## Architecture

For detailed information about the project architecture, design patterns, and best practices, please read:

- **[AGENTS.md](./AGENTS.md)** - Complete architecture guide, service layer patterns, and development guidelines
- **[design-system.md](./design-system.md)** - UI/UX design system and component guidelines
- **[COMMANDS.md](./COMMANDS.md)** - Complete command reference for development and deployment

### Key Concepts

- **Service Layer Pattern**: All external API interactions are in `lib/services/`
- **Type Safety**: Zod validation for all external data
- **Edge Computing**: Runs on Cloudflare Workers (avoid Node.js-specific APIs)
- **Two-Worker Architecture**: Main API worker + video processor worker

## Questions?

If you have questions or need help:

1. Check the documentation files (README.md, AGENTS.md, COMMANDS.md)
2. Search existing [GitHub Issues](https://github.com/ORIGINAL_OWNER/cena/issues)
3. Create a new issue with the `question` label

## License

By contributing to Cena, you agree that your contributions will be licensed under the CC BY-NC-SA 4.0 license. See [LICENSE](./LICENSE) for details.

---

Thank you for contributing to Cena! 🎥✨

