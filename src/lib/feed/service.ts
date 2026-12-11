import { rawClient } from "@/lib/db/client";
import { SessionContext } from "@/lib/permissions/types";

const FEED_SCHEMA_VERSION = 4;

export async function ensureFeedTables(): Promise<void> {
  if ((globalThis as any).__feedSchemaVersion === FEED_SCHEMA_VERSION) return;

  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS feed_posts (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL DEFAULT 'Employee',
      content TEXT NOT NULL,
      poll_json TEXT,
      created_at INTEGER NOT NULL
    );
  `);

  try {
    await rawClient.execute(`ALTER TABLE feed_posts ADD COLUMN poll_json TEXT;`);
  } catch {
    // Column already exists
  }

  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS feed_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      parent_comment_id TEXT,
      reply_to_name TEXT,
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  try {
    await rawClient.execute(`ALTER TABLE feed_comments ADD COLUMN parent_comment_id TEXT;`);
  } catch {
    // Column already exists
  }

  try {
    await rawClient.execute(`ALTER TABLE feed_comments ADD COLUMN reply_to_name TEXT;`);
  } catch {
    // Column already exists
  }

  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS feed_reactions (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      emoji TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS feed_poll_votes (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      option_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS feed_comment_reactions (
      id TEXT PRIMARY KEY,
      comment_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      emoji TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  await rawClient.execute(
    `CREATE INDEX IF NOT EXISTS idx_feed_posts_org_created ON feed_posts(organization_id, created_at DESC);`
  );
  await rawClient.execute(
    `CREATE INDEX IF NOT EXISTS idx_feed_comments_post_created ON feed_comments(post_id, created_at ASC);`
  );
  await rawClient.execute(
    `CREATE INDEX IF NOT EXISTS idx_feed_reactions_post ON feed_reactions(post_id);`
  );
  await rawClient.execute(
    `CREATE INDEX IF NOT EXISTS idx_feed_poll_votes_post ON feed_poll_votes(post_id);`
  );
  await rawClient.execute(
    `CREATE INDEX IF NOT EXISTS idx_feed_comment_reactions_comment ON feed_comment_reactions(comment_id);`
  );

  (globalThis as any).__feedSchemaVersion = FEED_SCHEMA_VERSION;
}

export function resolveFeedOrgId(session: SessionContext): string {
  return session.organizationId || "org_default";
}
