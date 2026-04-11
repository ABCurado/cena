import { PostHog } from "posthog-node";

let posthogClient: PostHog | null = null;

export function getPostHogClient(): PostHog | null {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) {
    return null;
  }

  if (!posthogClient) {
    posthogClient = new PostHog(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
      host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com",
      flushAt: 1,
      flushInterval: 0,
    });
  }

  return posthogClient;
}

export function captureServerException(
  error: unknown,
  context: {
    distinctId?: string;
    route?: string;
    [key: string]: unknown;
  } = {}
) {
  const client = getPostHogClient();
  if (!client) return;

  const { distinctId = "server", route, ...extra } = context;

  client.captureException(error, distinctId, {
    $exception_source: "server",
    route,
    ...extra,
  });
}
