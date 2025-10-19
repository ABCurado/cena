-- Add emoji field to workspaces
-- Migration 007: Add emoji column to workspaces table

ALTER TABLE workspaces ADD COLUMN emoji TEXT DEFAULT '🎬';

