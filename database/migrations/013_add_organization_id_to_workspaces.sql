-- Migration: Add organization_id column to workspaces table
-- Links workspaces to Clerk organizations
-- Existing workspaces remain unassigned (null) until manually linked

-- Add organization_id column (nullable, stores Clerk organization ID)
ALTER TABLE workspaces ADD COLUMN organization_id TEXT;

-- Create index for organization lookups
CREATE INDEX IF NOT EXISTS idx_workspaces_organization ON workspaces(organization_id);











