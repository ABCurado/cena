/**
 * Shared types for video generation services
 */

// Type for Cloudflare R2 Bucket
export type R2Bucket = any;

/**
 * Video generation task status
 */
export type VideoTaskStatus = "pending" | "processing" | "completed" | "failed";

/**
 * Video tag type (mutually exclusive tags)
 */
export type VideoTag = "selected" | "funny" | "best" | "trash" | null;

/**
 * Video generation task
 */
export interface VideoTask {
  id: string;
  user_id: string;
  prompt: string;
  model: string;
  resolution: string;
  duration: number;
  status: VideoTaskStatus;
  error_message?: string | null;
  video_url?: string | null;
  r2_key?: string | null;
  workspace_id?: number | null;
  scene_id?: number | null; // Required for new tasks, optional for backward compatibility
  image_count?: number; // Number of reference images used in generation
  created_at: number;
  updated_at: number;
  completed_at?: number | null;
}

/**
 * Supported AI models for video generation via Runware
 *
 * When adding/updating models:
 * 1. Browse available models at https://runware.ai/models (filter by "Video")
 * 2. Find the model's AIR code on its docs page (format: provider:id@version)
 * 3. Add the model ID here and in AVAILABLE_MODELS below
 * 4. Check the model's docs for supported resolutions, durations, FPS, and providerSettings
 * 5. Update runware.ts if the model needs special resolution parsing or provider settings
 */
export type VideoModel =
  // OpenAI Sora models
  | "sora-2"
  | "sora-2-pro-720p"
  // Alibaba Wan models
  | "wan-2.7"
  // MiniMax models
  | "minimax-hailuo-2.3"
  // ByteDance Seedance models
  | "seedance-1.0-lite"
  | "seedance-1.5-pro"
  // Google Veo models
  | "google-veo-3"
  | "google-veo-3.1"
  | "google-veo-3.1-fast"
  | "google-veo-3.1-lite"
  // KlingAI models
  | "klingai-video-o3-pro"
  | "klingai-video-o3-standard"
  // Vidu models
  | "vidu-q3"
  | "vidu-q3-turbo"
  // Lightricks LTX models
  | "ltx-2.3"
  | "ltx-2.3-fast"
  // PixVerse models
  | "pixverse-5.6"
  // xAI Grok models
  | "grok-imagine-video"
  // Runway models
  | "runway-gen-4.5";

/**
 * Image purpose for video generation
 */
export type ImagePurpose =
  | "first-frame"
  | "last-frame"
  | "reference-asset"
  | "reference-style";

/**
 * Image with assigned purpose
 */
export interface ImageWithPurpose {
  imageId: number;
  purpose: ImagePurpose;
}

/**
 * Model configuration with pricing and options
 *
 * When adding a new model, check the Runware docs for:
 * - apiModel: The AIR identifier (provider:id@version) from the model's doc page
 * - fps: Required FPS value, or omit to skip sending FPS (some models reject it)
 * - supportsFps: Set to false for models that don't accept FPS parameter (e.g., Vidu, PixVerse)
 * - hasNativeAudio: true if audio is always generated and cannot be disabled
 * - providerAudioKey: The key in providerSettings to control generateAudio (e.g., "google", "lightricks")
 * - supportsFrameImages/supportsStyleReferences: Check model docs for input capabilities
 */
export interface ModelConfig {
  id: VideoModel;
  apiModel: string; // The AIR identifier for Runware API (format: provider:id@version)
  name: string;
  description: string;
  badge: string;
  price: number; // Approximate cost per generation in USD (verify at https://runware.ai/models)
  resolution: string;
  duration: number;
  resolutionOptions: string[];
  durationOptions: number[];
  fps?: number; // Frames per second to send in request. Omit if model auto-detects or rejects FPS.
  supportsFps?: boolean; // Whether model accepts FPS parameter (default: true). Set false for Vidu, PixVerse, etc.
  preferred?: boolean; // Mark as preferred model for easier discovery in UI
  supportsStyleReferences?: boolean; // Whether model supports reference images with style type
  supportsAudioGeneration?: boolean; // Whether model can generate audio (user can toggle on/off)
  supportsFrameImages?: boolean; // Whether model supports first/last frame images
  hasNativeAudio?: boolean; // Audio is always generated, cannot be disabled (e.g., Wan 2.7)
  providerAudioKey?: string; // Key in providerSettings for { generateAudio } (e.g., "google", "lightricks")
  maxPromptLength?: number; // Max characters for positivePrompt (truncated before sending to API)
}

/**
 * Image input with R2 key and purpose
 */
export interface ImageInput {
  r2Key: string;
  purpose: ImagePurpose;
}

/**
 * Options for video generation (unified interface)
 */
export interface VideoGenerateOptions {
  prompt: string;
  model: VideoModel;
  resolution?: string;
  duration?: number;
  imageInputs?: ImageInput[]; // Images with purposes (frame or reference)
  generateAudio?: boolean; // Whether to generate audio (default: false)
  r2Bucket?: R2Bucket;
  apiKey?: string; // Runware API key (for Cloudflare Workers)
  baseUrl?: string; // Base URL for constructing absolute image URLs
}

/**
 * Result from video generation
 */
export interface VideoGenerationResult {
  videoUrl: string;
  r2Key?: string;
  model: VideoModel;
  cost?: number; // Actual cost in USD reported by Runware API
}

/**
 * Model metadata for UI display
 */
export interface ModelInfo {
  id: VideoModel;
  name: string;
  description: string;
  badge: string;
  price: number;
}

/**
 * Available models configuration with Runware
 *
 * HOW TO UPDATE MODELS:
 * 1. Browse models at https://runware.ai/models (filter by "Video")
 * 2. Each model page shows the AIR identifier (format: provider:id@version)
 * 3. Check supported: resolutions, durations, FPS, audio, frame images, references
 * 4. Check providerSettings on the provider page (e.g., /docs/providers/google)
 * 5. Set supportsFps=false for models that reject FPS (Vidu, PixVerse, xAI, Runway)
 * 6. Set providerAudioKey for models that use providerSettings.X.generateAudio
 * 7. Set hasNativeAudio=true for models where audio is always on (Wan, Grok, Kling O3)
 * 8. Update the VideoModel type union above when adding/removing model IDs
 * 9. Update runware.ts if the model needs custom resolution parsing or provider settings
 *
 * AIR identifier format: provider:id@version (or provider:name@version for newer models)
 * Providers: openai, alibaba, minimax, bytedance, google, klingai, vidu, lightricks,
 *            pixverse, xai, runway, prunaai
 *
 * Last verified: April 2026
 */
export const AVAILABLE_MODELS: ModelConfig[] = [
  // ─── OpenAI Sora ───────────────────────────────────────────────
  {
    id: "sora-2",
    apiModel: "openai:3@1",
    name: "Sora 2",
    description: "OpenAI's next-gen video model - 16:9, 4-12s",
    badge: "🎬",
    price: 0.8,
    resolution: "1280x720",
    duration: 8,
    resolutionOptions: ["1280x720 (16:9)"],
    durationOptions: [4, 8, 12],
    fps: 30,
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: false,
  },
  {
    id: "sora-2-pro-720p",
    apiModel: "openai:3@2",
    name: "Sora 2 Pro",
    description: "Higher-quality Sora 2 - 7:4 & 16:9, 4-12s",
    badge: "⭐",
    price: 2.4,
    resolution: "1792x1024",
    duration: 8,
    resolutionOptions: ["1792x1024 (7:4)", "1280x720 (16:9)"],
    durationOptions: [4, 8, 12],
    fps: 30,
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: false,
  },

  // ─── Alibaba Wan ───────────────────────────────────────────────
  // Docs: https://runware.ai/docs/models/alibaba-wan2-7
  {
    id: "wan-2.7",
    apiModel: "alibaba:wan@2.7",
    name: "Wan 2.7",
    description: "Multi-shot storytelling with native audio, auto-dubbing - 1080p, 5s",
    badge: "🎵",
    price: 0.75,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["720p", "1080p"],
    durationOptions: [5],
    fps: 30,
    hasNativeAudio: true,
    supportsStyleReferences: true,
    supportsAudioGeneration: true,
    supportsFrameImages: true,
  },

  // ─── MiniMax ───────────────────────────────────────────────────
  // Docs: https://runware.ai/docs/models/minimax-hailuo-2-3
  {
    id: "minimax-hailuo-2.3",
    apiModel: "minimax:4@1",
    name: "MiniMax Hailuo 2.3",
    description: "Cinematic storytelling with lifelike physics - 1080p, 6-10s",
    badge: "🌊",
    price: 0.49,
    resolution: "1920x1080",
    duration: 6,
    resolutionOptions: [
      "1920x1080 (16:9 Landscape)",
      "1366x768 (16:9 Landscape)",
    ],
    durationOptions: [6, 10],
    fps: 25,
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: true,
  },

  // ─── ByteDance Seedance ────────────────────────────────────────
  // Docs: https://runware.ai/docs/providers/bytedance
  {
    id: "seedance-1.0-lite",
    apiModel: "bytedance:1@1",
    name: "Seedance 1.0 Lite",
    description: "Fast, budget-friendly video creation - 720p/1080p, 3-12s",
    badge: "🌱",
    price: 0.143,
    resolution: "720p",
    duration: 5,
    resolutionOptions: ["720p", "1080p"],
    durationOptions: [3, 5, 6, 12],
    fps: 24,
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: false,
  },
  {
    id: "seedance-1.5-pro",
    apiModel: "bytedance:seedance@1.5-pro",
    name: "Seedance 1.5 Pro",
    description: "Joint audio-video model with lip sync & multilingual - 1080p, 3-12s",
    badge: "🌿",
    price: 0.50,
    resolution: "1080p",
    duration: 6,
    resolutionOptions: ["720p", "1080p"],
    durationOptions: [3, 6, 12],
    fps: 24,
    preferred: true,
    hasNativeAudio: true,
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: true,
  },

  // ─── Google Veo ────────────────────────────────────────────────
  // Docs: https://runware.ai/docs/providers/google
  {
    id: "google-veo-3",
    apiModel: "google:3@0",
    name: "Google Veo 3",
    description: "State-of-the-art with native dialogue, effects & music - 1080p, 8s",
    badge: "🏆",
    price: 3.2,
    resolution: "1080p",
    duration: 8,
    resolutionOptions: [
      "1080p (16:9)",
      "1080p (9:16)",
      "720p (16:9)",
      "720p (9:16)",
    ],
    durationOptions: [8],
    providerAudioKey: "google",
    supportsStyleReferences: true,
    supportsAudioGeneration: true,
    supportsFrameImages: true,
  },
  {
    id: "google-veo-3.1",
    apiModel: "google:3@2",
    name: "Google Veo 3.1",
    description: "Cinematic video with frame/reference images - 1080p, 8s",
    badge: "🎬",
    price: 1.6,
    resolution: "1080p",
    duration: 8,
    resolutionOptions: [
      "1080p (16:9)",
      "1080p (9:16)",
      "720p (16:9)",
      "720p (9:16)",
    ],
    durationOptions: [8],
    providerAudioKey: "google",
    supportsStyleReferences: true,
    supportsAudioGeneration: true,
    supportsFrameImages: true,
  },
  {
    id: "google-veo-3.1-fast",
    apiModel: "google:3@3",
    name: "Google Veo 3.1 Fast",
    description: "Fast cinematic video with audio - 1080p, 8s",
    badge: "🚀",
    price: 0.8,
    resolution: "1080p",
    duration: 8,
    resolutionOptions: [
      "1080p (16:9)",
      "1080p (9:16)",
      "720p (16:9)",
      "720p (9:16)",
    ],
    durationOptions: [8],
    preferred: true,
    providerAudioKey: "google",
    supportsStyleReferences: true,
    supportsAudioGeneration: true,
    supportsFrameImages: true,
  },
  {
    id: "google-veo-3.1-lite",
    apiModel: "google:veo@3.1-lite",
    name: "Google Veo 3.1 Lite",
    description: "Budget Veo with native audio - 720p/1080p, 4-8s",
    badge: "💡",
    price: 0.35,
    resolution: "1080p",
    duration: 8,
    resolutionOptions: [
      "1080p (16:9)",
      "1080p (9:16)",
      "720p (16:9)",
      "720p (9:16)",
    ],
    durationOptions: [4, 6, 8],
    preferred: true,
    providerAudioKey: "google",
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: false,
  },

  // ─── KlingAI ───────────────────────────────────────────────────
  // Docs: https://runware.ai/docs/providers/klingai
  {
    id: "klingai-video-o3-standard",
    apiModel: "klingai:kling-video@o3-standard",
    name: "Kling VIDEO O3 Standard",
    description: "Cost-efficient HD with native audio & multi-prompt - 1080p, 3-15s",
    badge: "⚡",
    price: 0.40,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["1080p"],
    durationOptions: [3, 5, 10, 15],
    fps: 30,
    preferred: true,
    hasNativeAudio: true,
    supportsStyleReferences: true,
    supportsAudioGeneration: true,
    supportsFrameImages: true,
    maxPromptLength: 2500,
  },
  {
    id: "klingai-video-o3-pro",
    apiModel: "klingai:kling-video@o3-pro",
    name: "Kling VIDEO O3 Pro",
    description: "Pro-grade detail & motion realism with native audio - 1080p, 3-15s",
    badge: "👑",
    price: 1.0,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["1080p"],
    durationOptions: [3, 5, 10, 15],
    fps: 30,
    hasNativeAudio: true,
    supportsStyleReferences: true,
    supportsAudioGeneration: true,
    supportsFrameImages: true,
    maxPromptLength: 2500,
  },

  // ─── Vidu ──────────────────────────────────────────────────────
  // Docs: https://runware.ai/docs/providers/vidu
  // Note: Vidu models do NOT support FPS parameter
  {
    id: "vidu-q3",
    apiModel: "vidu:4@1",
    name: "Vidu Q3",
    description: "Multimodal video with native audio & multi-shot - 1080p, 8s",
    badge: "📹",
    price: 0.55,
    resolution: "1080p",
    duration: 8,
    resolutionOptions: ["1080p"],
    durationOptions: [8],
    supportsFps: false,
    preferred: true,
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: true,
  },
  {
    id: "vidu-q3-turbo",
    apiModel: "vidu:4@2",
    name: "Vidu Q3 Turbo",
    description: "Speed-optimized with synchronized audio - 720p, 8s",
    badge: "⚡",
    price: 0.18,
    resolution: "720p",
    duration: 8,
    resolutionOptions: ["720p"],
    durationOptions: [8],
    supportsFps: false,
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: false,
  },

  // ─── Lightricks LTX ───────────────────────────────────────────
  // Docs: https://runware.ai/docs/providers/lightricks
  {
    id: "ltx-2.3-fast",
    apiModel: "lightricks:ltx@2.3-fast",
    name: "LTX-2.3 Fast",
    description: "22B model with synchronized audio, rapid generation - 1080p, 6-20s",
    badge: "⚡",
    price: 0.24,
    resolution: "1920x1080",
    duration: 6,
    resolutionOptions: [
      "1920x1080 (1080p)",
      "2560x1440 (1440p)",
      "3840x2160 (4K)",
    ],
    durationOptions: [6, 8, 10, 20],
    fps: 25,
    preferred: true,
    providerAudioKey: "lightricks",
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: false,
  },
  {
    id: "ltx-2.3",
    apiModel: "lightricks:ltx@2.3",
    name: "LTX-2.3",
    description: "22B pro-grade video with native audio - 1080p/1440p/4K, 6-10s",
    badge: "✨",
    price: 0.36,
    resolution: "1920x1080",
    duration: 6,
    resolutionOptions: [
      "1920x1080 (1080p)",
      "2560x1440 (1440p)",
      "3840x2160 (4K)",
    ],
    durationOptions: [6, 8, 10],
    fps: 25,
    providerAudioKey: "lightricks",
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: false,
  },

  // ─── PixVerse ──────────────────────────────────────────────────
  // Docs: https://runware.ai/docs/models/pixverse-v5-6
  // Note: PixVerse models do NOT support FPS parameter
  {
    id: "pixverse-5.6",
    apiModel: "pixverse:1@7",
    name: "PixVerse V5.6",
    description: "Improved stability & motion clarity with audio - 1080p, 5s",
    badge: "🎨",
    price: 0.30,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["1080p"],
    durationOptions: [5],
    supportsFps: false,
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: false,
  },

  // ─── xAI Grok ─────────────────────────────────────────────────
  // Docs: https://runware.ai/docs/models/xai-grok-imagine-video
  // Note: Grok models do NOT support FPS parameter
  {
    id: "grok-imagine-video",
    apiModel: "xai:grok-imagine@video",
    name: "Grok Imagine Video",
    description: "Native audio video from text or images - 720p, 10s",
    badge: "🤖",
    price: 0.50,
    resolution: "720p",
    duration: 10,
    resolutionOptions: ["720p"],
    durationOptions: [10],
    supportsFps: false,
    hasNativeAudio: true,
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: true,
    maxPromptLength: 4000,
  },

  // ─── Runway ────────────────────────────────────────────────────
  // Docs: https://runware.ai/docs/models/runway-gen-4-5
  {
    id: "runway-gen-4.5",
    apiModel: "runway:1@2",
    name: "Runway Gen-4.5",
    description: "High visual fidelity & smooth motion from text or images - 720p, 5-10s",
    badge: "🎥",
    price: 1.50,
    resolution: "1280x720",
    duration: 5,
    resolutionOptions: ["1280x720 (16:9)", "720x1280 (9:16)"],
    durationOptions: [5, 10],
    supportsFps: false,
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: true,
  },
];

/**
 * Get model configuration by ID
 */
export function getModelConfig(modelId: VideoModel): ModelConfig | undefined {
  return AVAILABLE_MODELS.find((m) => m.id === modelId);
}

/**
 * Get model info for UI display
 */
export function getModelInfo(modelId: VideoModel): ModelInfo | undefined {
  const config = getModelConfig(modelId);
  if (!config) return undefined;

  return {
    id: config.id,
    name: config.name,
    description: config.description,
    badge: config.badge,
    price: config.price,
  };
}

/**
 * Get default resolution from model config that matches resolutionOptions format
 * 
 * This handles cases where the model's resolution field (e.g., "1080p") doesn't
 * exactly match the resolutionOptions array format (e.g., "1080p (16:9)").
 * 
 * @param config Model configuration
 * @returns Resolution string that matches one of the resolutionOptions, or the original resolution if no match found
 */
export function getDefaultResolution(config: ModelConfig): string {
  // First, try exact match
  if (config.resolutionOptions.includes(config.resolution)) {
    return config.resolution;
  }
  
  // Otherwise, find the first option that starts with the resolution value
  // This handles cases like "1080p" -> "1080p (16:9)"
  const matchingOption = config.resolutionOptions.find((option) =>
    option.startsWith(config.resolution)
  );
  
  return matchingOption || config.resolution;
}

/**
 * Scene (narrative chapter within workspace) interface
 */
export interface Scene {
  id: number;
  workspace_id: number;
  name: string;
  description: string | null;
  order_index: number;
  created_at: number;
  updated_at: number;
  is_special?: number; // 1 for special scenes (e.g., Scene 0)
  special_kind?: SceneSpecialKind | null; // 'scene-0' | null
  video_count?: number; // Optional, populated in list view
  // Optional aggregated tag vote counts for ranking (may be omitted by some queries)
  selected_count?: number;
  funny_count?: number;
  best_count?: number;
  trash_count?: number;
  // Computed rank for ordering scenes in UI (lower is higher priority)
  // 1: good(selected) > 2: interesting(funny) > 3: funny(best) > 4: nothing > 5: trash
  rank?: number;
}

/**
 * Special scene kinds
 */
export type SceneSpecialKind = "scene-0";

/**
 * Scene asset types and model
 */
export type SceneAssetType = "video" | "image" | "audio";

export interface SceneAsset {
  id: number;
  scene_id: number;
  type: SceneAssetType;
  name: string | null;
  description: string | null;
  r2_key: string;
  url: string;
  mime_type: string | null;
  duration_ms: number | null;
  width: number | null;
  height: number | null;
  role: string | null; // e.g., 'default-intro', 'bgm'
  order_index: number;
  created_at: number;
  updated_at: number;
}

/**
 * Workspace (film project) interface
 */
export interface Workspace {
  id: number;
  name: string;
  description: string | null;
  emoji: string | null;
  thumbnail_key: string | null;
  organization_id: string | null; // Clerk organization ID
  created_at: number;
  updated_at: number;
  video_count?: number; // Optional, populated in list view
}

/**
 * Prompt template interface
 */
export interface PromptTemplate {
  id: number;
  workspace_id: number;
  name: string;
  text: string;
  category: string | null; // "camera", "character", "background", "other", or null
  version: number;
  created_at: number;
  updated_at: number;
}

/**
 * Workspace image (character reference) interface
 */
export interface WorkspaceImage {
  id: number;
  workspace_id: number;
  name: string;
  r2_key: string;
  url: string;
  created_at: number;
}

/**
 * Video history record with workspace and scene
 */
export interface VideoRecord {
  id: number;
  user_id: string;
  username: string;
  user_avatar: string | null;
  prompt: string;
  video_url: string;
  r2_key: string;
  model: string;
  workspace_id: number | null;
  scene_id: number | null;
  tag: VideoTag;
  has_audio: number; // 1 if video has audio, 0 otherwise
  created_at: number;
  tagCounts: {
    selected: number;
    funny: number;
    best: number;
    trash: number;
  };
  userVotedTags: string[]; // Array of tag names the user has voted for
}

/**
 * Workspace with all related data (for detail page)
 */
export interface WorkspaceWithDetails extends Workspace {
  scenes: Scene[];
  templates: PromptTemplate[];
  images: WorkspaceImage[];
  videos: VideoRecord[]; // Videos filtered by current scene
}

/**
 * Get tag display information
 */
export function getTagInfo(
  tag: VideoTag
): { emoji: string; label: string } | null {
  if (!tag) return null;

  switch (tag) {
    case "selected":
      return { emoji: "💎", label: "Good" };
    case "funny":
      return { emoji: "👀", label: "Interesting" };
    case "best":
      return { emoji: "😂", label: "Fun" };
    case "trash":
      return { emoji: "🗑️", label: "Trash" };
    default:
      return null;
  }
}

/**
 * Check if a model is a Google Veo model (supports Google providerSettings)
 */
export function isGoogleVeoModel(model: VideoModel): boolean {
  const config = getModelConfig(model);
  return config?.providerAudioKey === "google";
}

/**
 * Check if a model supports frame images (first/last frame)
 */
export function supportsFrameImages(model: VideoModel): boolean {
  const config = getModelConfig(model);
  return config?.supportsFrameImages ?? false;
}

/**
 * Check if a model supports style reference images
 */
export function supportsStyleReferences(model: VideoModel): boolean {
  const config = getModelConfig(model);
  return config?.supportsStyleReferences ?? false;
}

/**
 * Check if a model supports audio generation
 */
export function supportsAudioGeneration(model: VideoModel): boolean {
  const config = getModelConfig(model);
  return config?.supportsAudioGeneration ?? false;
}

/**
 * Check if a model has native audio (always generates audio, cannot be disabled)
 */
export function hasNativeAudio(model: VideoModel): boolean {
  const config = getModelConfig(model);
  return config?.hasNativeAudio ?? false;
}
