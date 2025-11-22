# Database Migration Guide

This guide helps prevent duplicate column errors and ensures migrations work correctly with the base schema.

## Base Schema vs. Migrations

The project uses a **two-tier approach**:

1. **Base Schema** (`000_schema.sql`): Defines the complete, up-to-date schema for new databases
2. **Migrations** (`001_*.sql`, `002_*.sql`, etc.): Incrementally modify existing databases

### Key Principle

**Always check `000_schema.sql` before adding columns or indexes in migrations!**

If a column/index already exists in the base schema, your migration should NOT try to add it again.

## Common Conflicts

### Already in Base Schema

These are defined in `000_schema.sql` and should NOT be added in migrations:

- ✅ `video_history.model` - Already in base schema
- ✅ `video_history.workspace_id` - Already in base schema  
- ✅ `video_history.scene_id` - Already in base schema
- ✅ `video_history.tag` - Already in base schema
- ✅ `idx_model` - Already in base schema
- ✅ `idx_video_history_workspace` - Already in base schema
- ✅ `idx_video_history_scene` - Already in base schema
- ✅ `idx_video_tag` - Already in base schema

### Safe to Add in Migrations

These are NOT in the base schema and can be safely added:

- ✅ `workspaces.emoji` - Added in migration 007
- ✅ `workspaces.organization_id` - Added in migration 013
- ✅ `video_tasks.scene_id` - Added in migration 006
- ✅ `video_tasks.image_count` - Added in migration 004

## Migration Pattern for Existing Columns

When a column/index already exists in the base schema, use this pattern:

```sql
-- Migration: Add [feature name]
--
-- IMPORTANT: The [column_name] column is already defined in 000_schema.sql.
-- This migration is kept for:
-- 1. Ensuring the index exists (idempotent with IF NOT EXISTS)
-- 2. Historical migration tracking
-- 3. Backward compatibility with databases created before 000_schema.sql existed
--
-- Note: If you get a "duplicate column" error, it means the column already exists
-- from 000_schema.sql. The column is already present, so this migration can be
-- safely marked as applied manually if needed.

-- Only create the index (idempotent - safe to run multiple times)
-- The column creation is handled by 000_schema.sql for new databases,
-- or should already exist from previous runs of this migration
CREATE INDEX IF NOT EXISTS idx_[index_name] ON [table_name]([column_name]);
```

## Before Creating a New Migration

### Checklist

1. ✅ **Check `000_schema.sql`** - Does the column/index already exist?
2. ✅ **Check existing migrations** - Has this been added in a previous migration?
3. ✅ **Use idempotent operations** - Prefer `CREATE INDEX IF NOT EXISTS` over `CREATE INDEX`
4. ✅ **Document conflicts** - Add comments explaining why you're not adding a column

### Example: Safe Migration

```sql
-- Migration: Add user preferences
-- This column does NOT exist in 000_schema.sql, so it's safe to add

ALTER TABLE users ADD COLUMN preferences TEXT;
CREATE INDEX IF NOT EXISTS idx_users_preferences ON users(preferences);
```

### Example: Avoiding Conflict

```sql
-- Migration: Add workspace_id index
-- 
-- IMPORTANT: workspace_id column already exists in 000_schema.sql.
-- Only creating the index here (idempotent).

CREATE INDEX IF NOT EXISTS idx_video_history_workspace ON video_history(workspace_id);
```

## SQLite/D1 Limitations

### Cannot Check Column Existence

SQLite doesn't support:
- `IF NOT EXISTS` for `ALTER TABLE ADD COLUMN`
- Conditional column addition based on existence

**Solution**: Check `000_schema.sql` manually and don't add columns that already exist.

### Safe Operations

These operations are idempotent and safe:

- ✅ `CREATE INDEX IF NOT EXISTS` - Safe to run multiple times
- ✅ `CREATE TABLE IF NOT EXISTS` - Safe to run multiple times
- ✅ `CREATE UNIQUE INDEX IF NOT EXISTS` - Safe to run multiple times

### Unsafe Operations

These operations will fail if run twice:

- ❌ `ALTER TABLE ADD COLUMN` - Will fail with "duplicate column" error
- ❌ `CREATE INDEX` (without IF NOT EXISTS) - Will fail with "index already exists"

## Testing Migrations

Before deploying:

1. **Test on fresh database**: Create a new database and run all migrations
2. **Test on existing database**: Run migrations on a database with existing data
3. **Check for conflicts**: Review `000_schema.sql` for any columns/indexes you're adding

## Migration Naming

Use this pattern: `XXX_descriptive_name.sql`

- `000_schema.sql` - Base schema (always runs first)
- `001_*.sql`, `002_*.sql`, etc. - Incremental migrations (run in order)

## Troubleshooting

### "duplicate column name" Error

**Cause**: Trying to add a column that already exists in `000_schema.sql` or a previous migration.

**Solution**: 
1. Check `000_schema.sql` to see if the column exists
2. Remove the `ALTER TABLE ADD COLUMN` statement from your migration
3. Keep only index creation (if needed) with `IF NOT EXISTS`

### "index already exists" Error

**Cause**: Trying to create an index without `IF NOT EXISTS`.

**Solution**: Always use `CREATE INDEX IF NOT EXISTS` in migrations.

## Summary

- ✅ **Always check `000_schema.sql` first**
- ✅ **Use `IF NOT EXISTS` for indexes**
- ✅ **Don't add columns that exist in base schema**
- ✅ **Document why you're not adding a column**
- ✅ **Test migrations on fresh and existing databases**





