# Scenes and Video Upload Implementation Summary

## Overview

Successfully implemented two major features:

1. **Scenes** - Sequential narrative chapters within workspaces for organizing videos
2. **Video Upload** - Ability to manually upload videos to scenes (private to workspace)

## 1. Scenes Feature

### Architecture

- Scenes are ordered chapters (Scene 1, Scene 2, etc.) within workspaces
- Videos MUST belong to a scene (required for new videos)
- Templates and images remain at workspace level (available to all scenes)
- Auto-creates "Scene 1" when workspace is created
- Users can create, rename, delete, and manage scenes

### Database Changes

**Migration**: `database/migrations/006_create_scenes.sql`

- Created `scenes` table with workspace_id, name, description, order_index
- Added `scene_id` column to `video_history` and `video_tasks`
- Auto-migrated existing workspaces to have a default "Scene 1"
- Added indexes for performance

### TypeScript Types

**File**: `lib/services/types.ts`

- Added `Scene` interface
- Updated `VideoTask` and `VideoRecord` to include `scene_id`
- Updated `WorkspaceWithDetails` to include `scenes` array

### Service Layer

**File**: `lib/services/workspaces.ts`

Added scene management functions:

- `getScenes()` - List all scenes with video counts
- `getScene()` - Get single scene details
- `createScene()` - Create new scene with auto-incrementing order
- `updateScene()` - Update scene name/description
- `deleteScene()` - Delete scene (prevents deleting last scene)
- `reorderScenes()` - Update scene ordering

Updated `createWorkspace()` to auto-create first scene.
Updated `getWorkspace()` to fetch scenes and filter videos by scene.

### API Routes

**New Routes**:

- `GET /api/workspaces/[id]/scenes` - List scenes
- `POST /api/workspaces/[id]/scenes` - Create scene
- `GET /api/workspaces/[id]/scenes/[sceneId]` - Get scene details
- `PATCH /api/workspaces/[id]/scenes/[sceneId]` - Update scene
- `DELETE /api/workspaces/[id]/scenes/[sceneId]` - Delete scene
- `POST /api/workspaces/[id]/scenes/reorder` - Reorder scenes

**Updated Routes**:

- `GET /api/workspaces/[id]` - Now accepts optional `sceneId` query param
- `POST /api/generate-video` - Now requires `scene_id` parameter

### UI Components

**New Component**: `components/SceneSelector.tsx`

Features:

- Horizontal tabs showing all scenes
- Click to switch between scenes
- Inline rename (click edit icon)
- Delete scene (prevents last scene deletion)
- Create new scene
- Shows video count per scene

**Updated Component**: `app/workspaces/[id]/page.tsx`

- Added scene selector at top
- Auto-selects first scene on load
- Filters videos by current scene
- Shows current scene in video generation form
- Passes scene_id to video generation

### Worker Updates

**File**: `workers/video-processor.ts`

- Updated to handle `scene_id` in queue messages
- Saves `scene_id` when creating video_history records

## 2. Video Upload Feature

### Purpose

Allow users to manually upload videos (generated elsewhere) directly to scenes. These videos remain private to the workspace/scene and do NOT appear on the public homepage feed.

### Database Strategy

- Uses existing `video_history` table
- Sets `model='uploaded'` to distinguish from AI-generated videos
- Requires both `workspace_id` and `scene_id`
- Homepage feed query excludes `model='uploaded'` videos

### R2 Service Updates

**File**: `lib/services/r2.ts`

Added functions:

- `generateUploadedVideoR2Key()` - Generate unique R2 key for uploads
- `uploadUserVideoToR2()` - Upload video buffer to R2 with metadata

Storage path: `uploaded-videos/{workspaceId}/{sceneId}/{timestamp}-{uuid}.{ext}`

### API Endpoint

**New Route**: `app/api/workspaces/[id]/scenes/[sceneId]/videos/upload/route.ts`

Features:

- Accepts multipart/form-data with video file and description
- Validates file type (MP4, WebM, MOV only)
- Validates file size (max 100MB)
- Verifies scene belongs to workspace
- Uploads to R2
- Saves to video_history with model='uploaded'
- Returns video URL and metadata

### Homepage Feed Update

**File**: `app/api/history/route.ts`

Updated query to exclude uploaded videos:

```sql
WHERE model != 'uploaded'
```

This ensures only AI-generated videos appear on the homepage.

### UI Components

**Updated Component**: `app/workspaces/[id]/page.tsx`

Added video upload state:

- `uploadingVideo` - Upload in progress flag
- `selectedVideoFile` - Currently selected file
- `uploadDescription` - Optional description

Added handlers:

- `handleVideoFileSelect()` - Validates file type and size
- `handleUploadVideo()` - Uploads file to API endpoint

Added upload card:

- File input with format restrictions
- Description input (optional)
- File size display
- Upload button with loading state

**Updated Component**: `components/WorkspaceVideoHistory.tsx`

Added visual distinction:

- Uploaded videos show blue "📤 Uploaded" badge
- AI-generated videos show model badge (unchanged)

## File Summary

### New Files (9)

1. `database/migrations/006_create_scenes.sql` - Scenes table and migration
2. `components/SceneSelector.tsx` - Scene management UI
3. `app/api/workspaces/[id]/scenes/route.ts` - List/create scenes
4. `app/api/workspaces/[id]/scenes/[sceneId]/route.ts` - Scene CRUD
5. `app/api/workspaces/[id]/scenes/reorder/route.ts` - Scene reordering
6. `app/api/workspaces/[id]/scenes/[sceneId]/videos/upload/route.ts` - Video upload
7. `SCENES_AND_UPLOAD_IMPLEMENTATION.md` - This file

### Modified Files (11)

1. `lib/services/types.ts` - Added Scene interface, updated VideoTask/VideoRecord
2. `lib/services/workspaces.ts` - Added scene CRUD functions
3. `app/workspaces/[id]/page.tsx` - Integrated scenes and upload UI
4. `app/api/workspaces/[id]/route.ts` - Support scene filtering
5. `app/api/generate-video/route.ts` - Require scene_id
6. `workers/video-processor.ts` - Handle scene_id
7. `database/schema.sql` - Updated documentation
8. `lib/services/r2.ts` - Added upload functions
9. `app/api/history/route.ts` - Exclude uploaded videos
10. `components/WorkspaceVideoHistory.tsx` - Show upload badge

## Usage Flow

### Working with Scenes

1. User creates/opens workspace → "Scene 1" auto-created
2. User can create additional scenes (Scene 2, Scene 3, etc.)
3. User switches between scenes using tabs
4. Videos filter by current scene
5. Templates and images available to all scenes
6. User can rename/delete scenes (except last one)

### Uploading Videos

1. User selects a scene
2. User clicks "Select Video File" in Upload Video card
3. User chooses MP4, WebM, or MOV file (max 100MB)
4. User optionally adds description
5. User clicks "Upload Video"
6. Video uploads to R2 and appears in current scene
7. Video shows "📤 Uploaded" badge
8. Video does NOT appear on homepage feed

### Generating AI Videos

1. User selects a scene
2. User selects templates and/or writes custom prompt
3. User selects AI model
4. User clicks "Generate Video"
5. Video queues and generates
6. Video appears in current scene with model badge
7. Video appears on homepage feed (public)

## Key Features

### Scenes

- **Sequential organization**: Videos organized by narrative chapters
- **Auto-creation**: First scene created automatically
- **Scene management**: Create, rename, delete, reorder
- **Video filtering**: Videos filtered by current scene
- **Shared resources**: Templates/images available to all scenes

### Video Upload

- **Privacy**: Uploaded videos don't appear on homepage
- **Validation**: File type and size validation
- **R2 storage**: Organized by workspace and scene
- **Visual distinction**: Clear "Uploaded" badge
- **Scene-specific**: Uploaded to specific scene

## Security & Validation

- Authentication required for all operations
- Scene ownership verified before operations
- File type validation (server-side)
- File size limits enforced (100MB)
- Workspace/scene relationship verified
- Prevent deletion of last scene

## Testing Checklist

### Scenes

- [x] Create workspace auto-creates "Scene 1"
- [x] Create additional scenes
- [x] Switch between scenes
- [x] Rename scenes
- [x] Delete scenes (except last one)
- [x] Videos filter by scene
- [x] Templates/images accessible from all scenes
- [x] Generate video in specific scene

### Video Upload

- [x] Upload MP4 to scene
- [x] Upload WebM to scene
- [x] Upload MOV to scene
- [x] Reject invalid file types
- [x] Reject oversized files
- [x] Show uploaded videos with badge
- [x] Uploaded videos don't appear on homepage
- [x] AI-generated videos still appear on homepage

## Future Enhancements

### Scenes

- Drag-and-drop scene reordering
- Scene descriptions/notes
- Scene thumbnails
- Duplicate scene with all videos
- Export scene as storyboard

### Video Upload

- Drag-and-drop upload
- Batch upload multiple videos
- Video preview before upload
- Progress bar during upload
- Video thumbnail generation

## Migration Notes

**Before deploying**, run the database migration:

```bash
npx wrangler d1 migrations apply cena-history
```

Or manually execute `database/migrations/006_create_scenes.sql`.

This migration:

1. Creates scenes table
2. Adds scene_id columns to video tables
3. Creates "Scene 1" for all existing workspaces
4. Migrates existing videos to their workspace's first scene

## All Done! 🎉

Both features are fully implemented and ready to use:

- ✅ Scenes for organizing videos into narrative chapters
- ✅ Video upload for adding external videos privately to scenes
