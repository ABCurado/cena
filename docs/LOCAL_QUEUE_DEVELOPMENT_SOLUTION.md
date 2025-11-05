# Local Queue Development Solution

## The Problem

Your API and consumer workers weren't working locally because **Cloudflare Queues don't support `--remote` mode** in Wrangler. The old `dev:processor` command tried to use `wrangler dev --remote`, which doesn't work with Queues.

## The Solution

**Run both workers simultaneously** using Wrangler's multi-worker support. This allows the queue to work locally by simulating all Cloudflare resources (Queues, D1, R2) via Miniflare.

### ✅ What Works Now

```bash
npm run dev
```

This command:
- Runs **both** the API worker (producer) and video processor worker (consumer) at the same time
- Simulates Cloudflare Queues locally via Miniflare
- When the API sends messages to the queue, the consumer automatically processes them
- All state is persisted to `.wrangler/state` directory

### How It Works

The command uses Wrangler's experimental multi-worker feature:

```bash
npx wrangler dev -c wrangler.jsonc -c wrangler.consumer.jsonc --persist-to .wrangler/state
```

**Key points:**
- Multiple `-c` flags tell Wrangler to run multiple workers
- `--persist-to` ensures local state (D1, KV, etc.) persists between runs
- All bindings (Queues, D1, R2) are simulated locally
- No production resources are touched

## Workflow

### 1. Build the API First

Before running the dev command, build your API:

```bash
npm run build:api
npm run dev
```

### 2. Test End-to-End

1. The API worker will start on a local port (e.g., `http://localhost:8787`)
2. The consumer worker runs in the background
3. Make a request to generate a video via the API
4. The API produces a queue message
5. The consumer automatically picks it up and processes it
6. Check the console logs to see both workers in action

### 3. Clear State If Needed

If queues behave strangely, clear local state:

```bash
rm -rf .wrangler/state
npm run dev
```

## Important Limitations

### ❌ What Doesn't Work

1. **`wrangler dev --remote` with Queues**
   - Queues explicitly do NOT support remote mode
   - This is a known Cloudflare limitation
   - [Official docs confirm this](https://developers.cloudflare.com/queues/configuration/local-development/#known-issues)

2. **Consumer Concurrency**
   - Not supported in local development
   - Will work correctly in production

3. **Remote Bindings Flag**
   - The `--x-remote-bindings` flag doesn't exist in your Wrangler version
   - Even if it did, it wouldn't help with Queues

### ✅ Alternative for Production Testing

If you need to test with real Queues (not simulated), you must deploy:

```bash
# Deploy both workers
npm run deploy:all

# Monitor the processor logs in real-time
npm run tail:processor
```

This is the only way to test production queue behavior since Queues don't work in remote mode.

## Comparison: Local vs Production

| Feature | Local (`npm run dev`) | Production (`deploy:all`) |
|---------|----------------------|--------------------------|
| Queues | ✅ Simulated locally | ✅ Real Cloudflare Queues |
| D1 Database | ✅ Local SQLite | ✅ Production D1 |
| R2 Storage | ✅ Local filesystem | ✅ Production R2 |
| Consumer Concurrency | ❌ Not supported | ✅ Fully supported |
| Iteration Speed | ⚡ Instant | 🐌 Requires deployment |
| Cost | 💰 Free | 💰 Billable operations |

## Why Other Solutions Don't Work

### ❌ Third-Party Message Queues (RabbitMQ, Kafka, Redis, etc.)

While these are valid alternatives, they would require:
- **Major refactoring** of your code
- **Different API** than Cloudflare Queues
- **Extra infrastructure** to run locally
- **Code that won't match production** behavior

### ❌ Remote Mode

```bash
# This DOESN'T work with Queues
wrangler dev --remote
```

Cloudflare explicitly states Queues don't support remote mode. This is by design.

## Recommended Workflow

### Daily Development

1. **Start local workers:**
   ```bash
   npm run build:api
   npm run dev
   ```

2. **Test your changes** with the simulated queue

3. **Deploy when ready:**
   ```bash
   npm run deploy:all
   ```

4. **Monitor production:**
   ```bash
   npm run tail:processor
   ```

### Debugging Queue Issues

1. **Local development:** Use `npm run dev` with console logs
2. **Production issues:** Use `tail:processor` to see real-time logs
3. **Check queue status:** Use Cloudflare dashboard to inspect queue depth

## Official Documentation References

- [Queues Local Development](https://developers.cloudflare.com/queues/configuration/local-development/)
- [Known Issues: Queues doesn't support `--remote` mode](https://developers.cloudflare.com/queues/configuration/local-development/#known-issues)
- [Multiple Workers Development](https://developers.cloudflare.com/queues/configuration/local-development/#separating-producer--consumer-workers)

## Summary

**✅ Use `npm run dev` for local development**
- Simulates Queues locally
- Runs both workers together
- Fast iteration cycle

**✅ Use `npm run deploy:all` + `npm run tail:processor` for production testing**
- Real Cloudflare Queues
- Full feature support
- Billable but accurate

**❌ Don't try to use `--remote` mode with Queues**
- Not supported by Cloudflare
- Will fail

**❌ Don't add third-party message queues**
- Unnecessary complexity
- Won't match production behavior
- Local simulation works fine

---

**Last Updated:** November 2025  
**Status:** ✅ Working Solution

