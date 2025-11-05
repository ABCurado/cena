# Security Policy

## Reporting a Vulnerability

We take the security of Cena seriously. If you discover a security vulnerability, please follow these steps:

### How to Report

1. **Do NOT** create a public GitHub issue for security vulnerabilities
2. **Do NOT** disclose the vulnerability publicly until it has been addressed

Instead, please report security vulnerabilities by:

- Creating a private security advisory on GitHub (if available)
- Or emailing the maintainers with details (see README.md for contact information)

### What to Include

When reporting a vulnerability, please include:

- **Description** of the vulnerability
- **Steps to reproduce** the issue
- **Potential impact** of the vulnerability
- **Suggested fix** (if you have one)
- Your **contact information** for follow-up

### What to Expect

After you submit a vulnerability report:

1. **Acknowledgment**: We'll acknowledge receipt of your report within 48 hours
2. **Assessment**: We'll assess the vulnerability and determine its severity
3. **Fix**: We'll work on a fix and keep you updated on progress
4. **Disclosure**: Once fixed, we'll coordinate disclosure timing with you
5. **Credit**: We'll credit you for the discovery (unless you prefer to remain anonymous)

## Supported Versions

We currently support the following versions with security updates:

| Version | Supported          |
| ------- | ------------------ |
| Latest  | :white_check_mark: |
| Older   | :x:                |

We recommend always using the latest version of Cena.

## Security Best Practices

### For Users

When deploying Cena:

1. **Keep secrets secure**:
   - Never commit API keys to version control
   - Use Cloudflare Secrets for production credentials
   - Use `.env.local` for local development (not tracked in git)

2. **Use environment variables**:
   ```bash
   # For production
   npx wrangler secret put RUNWARE_API_KEY
   npx wrangler secret put CLERK_SECRET_KEY
   npx wrangler secret put ANTHROPIC_API_KEY
   ```

3. **Secure your Cloudflare account**:
   - Enable two-factor authentication
   - Use strong, unique passwords
   - Regularly review access logs
   - Limit API token permissions to only what's needed

4. **Keep dependencies updated**:
   ```bash
   npm audit
   npm update
   ```

5. **Review Clerk security settings**:
   - Enable multi-factor authentication for users
   - Configure appropriate session timeouts
   - Review allowed redirect URLs

### For Contributors

When contributing to Cena:

1. **Never commit sensitive data**:
   - No API keys, tokens, or credentials
   - No account IDs or database IDs in `wrangler.jsonc` (use example files)
   - No personal data or test data

2. **Use the example configuration files**:
   - Copy `wrangler.example.jsonc` to `wrangler.jsonc` (gitignored)
   - Copy `.env.example` to `.env.local` (gitignored)

3. **Review code for security issues**:
   - Validate all user inputs
   - Sanitize data before database queries
   - Use Zod schemas for runtime validation
   - Avoid direct exposure of internal APIs

4. **Dependencies**:
   - Only add dependencies from trusted sources
   - Keep dependencies up to date
   - Review security advisories for dependencies

## Known Security Considerations

### API Keys and Authentication

- **Runware API Key**: Required for video generation. Keep this secret and never expose in client-side code.
- **Clerk Keys**: Both publishable and secret keys are required. Only the publishable key should be in client-side code.
- **Anthropic API Key**: Optional, only needed for LLM features. Keep this secret.

### Cloudflare Bindings

- R2 buckets and D1 databases are accessed via Cloudflare bindings
- No credentials needed in code (automatically injected by Workers runtime)
- Ensure proper access controls are configured in Cloudflare dashboard

### User-Generated Content

- User prompts are sent to third-party AI services (Runware)
- Generated videos are stored in R2 and may be publicly accessible
- Consider implementing content moderation for production use

### Rate Limiting

- Consider implementing rate limiting to prevent abuse
- Monitor API usage to detect unusual patterns
- Set up billing alerts for Cloudflare and third-party services

## Security Updates

We will announce security updates through:

- GitHub Security Advisories
- Release notes
- README.md updates

## Questions?

If you have questions about security that don't involve a specific vulnerability, feel free to:

- Open a general GitHub issue
- Review our documentation
- Check existing security advisories

Thank you for helping keep Cena secure! 🔒

