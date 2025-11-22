-- Migration: Set organization_id for all existing workspaces
-- Assigns all workspaces with NULL organization_id to a default organization

UPDATE workspaces 
SET organization_id = 'org_34ux3Z3tyRi2plOyjoVbTOCaoZZ'
WHERE organization_id IS NULL;











