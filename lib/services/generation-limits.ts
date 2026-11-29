/**
 * Generation Limits Service
 *
 * Users who are not on a paid plan get a small lifetime allowance of free
 * video generations. Everything beyond that allowance requires a subscription.
 */

/**
 * Lifetime number of free video generations granted to a user who is not on a
 * paid plan.
 */
export const FREE_GENERATION_LIMIT = 1;

/**
 * Clerk Billing plan slug treated as "paid" when nothing is configured.
 *
 * Plan slugs live in the Clerk dashboard, so set the PAID_PLAN_SLUGS
 * environment variable (comma-separated) to match this instance's plans.
 */
const DEFAULT_PAID_PLAN_SLUGS = "pro";

/**
 * Clerk's `has()` helper, narrowed to the plan lookups used here.
 */
type PlanChecker = (params: { plan: string }) => boolean;

/**
 * Read the configured paid plan slugs.
 *
 * Prefers the Cloudflare Workers binding when one is passed, and falls back to
 * process.env for local development. Kept here so every caller resolves the
 * setting the same way.
 */
export function getConfiguredPaidPlanSlugs(env?: unknown): string | undefined {
  const fromBinding = (env as Record<string, string | undefined> | undefined)
    ?.PAID_PLAN_SLUGS;

  return fromBinding || process.env.PAID_PLAN_SLUGS;
}

/**
 * Resolve the plan identifiers that count as paid.
 *
 * Accepts bare slugs ("pro") or Clerk's scoped form ("user:pro", "org:pro").
 * A bare slug is expanded to both payer types, so a user who subscribes
 * directly and a user covered by a paid organization both count as paid.
 */
export function getPaidPlanChecks(configuredSlugs?: string | null): string[] {
  const slugs = (configuredSlugs || DEFAULT_PAID_PLAN_SLUGS)
    .split(",")
    .map((slug) => slug.trim())
    .filter((slug) => slug.length > 0);

  return slugs.flatMap((slug) =>
    slug.startsWith("user:") || slug.startsWith("org:")
      ? [slug]
      : [`user:${slug}`, `org:${slug}`]
  );
}

/**
 * Whether the signed-in user is on a paid plan.
 *
 * Deliberately gates on "is paid" rather than "is free": if the configured
 * slug does not match the Clerk dashboard, every user is treated as free and
 * the cheap limit still applies, instead of handing out unlimited generations.
 */
export function isPaidUser(
  has: PlanChecker,
  configuredSlugs?: string | null
): boolean {
  return getPaidPlanChecks(configuredSlugs).some((plan) => {
    try {
      return has({ plan });
    } catch {
      return false;
    }
  });
}

/**
 * Count the generations a user has already consumed.
 *
 * Counted from video_tasks rather than video_history, because history also
 * holds manually uploaded videos and its rows can be deleted, which would hand
 * the free allowance back. Failed tasks never produced a video, so they do not
 * count against the allowance.
 */
export async function countUsedGenerations(
  db: D1Database,
  userId: string
): Promise<number> {
  const result = await db
    .prepare(
      `SELECT COUNT(*) as count FROM video_tasks
       WHERE user_id = ? AND status != 'failed'`
    )
    .bind(userId)
    .first();

  return (result?.count as number) || 0;
}

/**
 * How many more generations a user may start right now.
 *
 * Paid users are unlimited, represented by Infinity so callers can feed this
 * straight into Math.min alongside the other caps.
 */
export async function getRemainingFreeGenerations(
  db: D1Database,
  userId: string,
  isPaid: boolean
): Promise<number> {
  if (isPaid) {
    return Number.POSITIVE_INFINITY;
  }

  const used = await countUsedGenerations(db, userId);
  return Math.max(0, FREE_GENERATION_LIMIT - used);
}

/**
 * User-facing message shown once the free allowance is spent.
 */
export const FREE_LIMIT_REACHED_MESSAGE =
  FREE_GENERATION_LIMIT === 1
    ? "You have used your free generation. Visit /pricing to subscribe and keep generating."
    : `You have used all ${FREE_GENERATION_LIMIT} of your free generations. Visit /pricing to subscribe and keep generating.`;

/**
 * SQL that inserts a task only while the user is still inside the free
 * allowance. The count is re-checked inside the statement so two concurrent
 * requests cannot both consume the last free generation.
 */
export const INSERT_TASK_WITHIN_FREE_LIMIT_SQL = `INSERT INTO video_tasks (
  id,
  user_id,
  prompt,
  model,
  resolution,
  duration,
  status,
  workspace_id,
  scene_id,
  image_count,
  created_at,
  updated_at
)
SELECT ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?
WHERE (
  SELECT COUNT(*) FROM video_tasks WHERE user_id = ? AND status != 'failed'
) < ?`;
