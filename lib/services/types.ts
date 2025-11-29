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
 */
export type VideoModel =
  // OpenAI Sora models
  | "sora-2"
  | "sora-2-pro-720p"
  // Wan models
  | "wan-2.5"
  | "wan-2.2-a14b"
  // MiniMax models
  | "minimax-hailuo-02"
  // Seedance models
  | "seedance-1.0-pro"
  | "seedance-1.0-lite"
  | "seedance-1.0-pro-fast"
  // Google Veo models
  | "google-veo-3.1"
  | "google-veo-3.1-fast"
  // KlingAI models
  | "klingai-2.5-turbo-pro"
  | "klingai-2.1-master"
  // Vidu models
  | "vidu-q2"
  | "vidu-q2-turbo"
  // Lightricks LTX models
  | "ltx-2-fast"
  | "ltx-2-pro"
  // PixVerse models
  | "pixverse-5";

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
 */
export interface ModelConfig {
  id: VideoModel;
  apiModel: string; // The actual model AIR identifier for Runware API
  name: string;
  description: string;
  badge: string;
  price: number;
  resolution: string;
  duration: number;
  resolutionOptions: string[];
  durationOptions: number[];
  fps?: number; // Frames per second (optional, automatically set by provider if not specified)
  preferred?: boolean; // Mark as preferred model for easier discovery
  supportsStyleReferences?: boolean; // Whether model supports reference images with style type
  supportsAudioGeneration?: boolean; // Whether model can generate audio
  supportsFrameImages?: boolean; // Whether model supports first/last frame images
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
 * AIR format: provider:id@version
 * Providers: openai, runware, minimax, bytedance, google, klingai, vidu, pixverse
 */
export const AVAILABLE_MODELS: ModelConfig[] = [
  // OpenAI Sora models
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
    preferred: true,
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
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
    supportsAudioGeneration: false,
    supportsFrameImages: false,
  },
  // Wan models
  {
    id: "wan-2.5",
    apiModel: "runware:201@1",
    name: "Wan 2.5",
    description: "Advanced text/image-to-video with native audio - 1080p, 5s",
    badge: "🎵",
    price: 0.738,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["1080p"],
    durationOptions: [5],
    supportsStyleReferences: false,
    supportsAudioGeneration: true, // Native audio, always generated
    supportsFrameImages: false,
  },
  {
    id: "wan-2.2-a14b",
    apiModel: "runware:200@6",
    name: "Wan 2.2 A14B",
    description: "Cinematic video with MoE model - 720p",
    badge: "🎞️",
    price: 0.4,
    resolution: "720p",
    duration: 8,
    resolutionOptions: ["480p", "720p"],
    durationOptions: [8],
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: false,
  },
  // MiniMax models
  {
    id: "minimax-hailuo-02",
    apiModel: "minimax:3@1",
    name: "MiniMax Hailuo 02",
    description: "Dynamic theatrical visuals - 1080p, 6s only",
    badge: "🌊",
    price: 0.49,
    resolution: "1920x1080",
    duration: 6,
    resolutionOptions: [
      "1920x1080 (16:9 Standard / Landscape)",
      "1366x768 (16:9 Standard / Landscape)",
    ],
    durationOptions: [6],
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: true,
  },
  // Seedance models
  {
    id: "seedance-1.0-lite",
    apiModel: "bytedance:1@1",
    name: "Seedance 1.0 Lite",
    description: "Fast, efficient video creation - 720p/1080p, 3-12s",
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
    id: "seedance-1.0-pro",
    apiModel: "bytedance:2@1",
    name: "Seedance 1.0 Pro",
    description: "Advanced smooth video - 1080p, 5-10s",
    badge: "🌿",
    price: 0.484,
    resolution: "1080p",
    duration: 6,
    resolutionOptions: ["1080p"],
    durationOptions: [3, 6, 12],
    preferred: true,
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: false,
  },
  {
    id: "seedance-1.0-pro-fast",
    apiModel: "bytedance:2@2",
    name: "Seedance 1.0 Pro Fast",
    description:
      "Accelerated Pro version with high visual quality - 1248x704, 5-10s",
    badge: "⚡",
    price: 0.3177,
    resolution: "1248x704",
    duration: 5,
    resolutionOptions: ["1248x704"],
    durationOptions: [5, 10],
    fps: 24,
    preferred: true,
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: false,
  },
  // Google Veo models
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
    supportsStyleReferences: true,
    supportsAudioGeneration: true,
    supportsFrameImages: true,
  },
  // KlingAI models
  {
    id: "klingai-2.5-turbo-pro",
    apiModel: "klingai:6@1",
    name: "KlingAI 2.5 Turbo Pro",
    description: "Turbocharged cinematic video - 1080p, 5-10s",
    badge: "⚡",
    price: 0.35,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["1080p"],
    durationOptions: [5, 10],
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: false,
  },
  {
    id: "klingai-2.1-master",
    apiModel: "klingai:5@3",
    name: "KlingAI 2.1 Master",
    description: "Best-in-class coherence & photorealism - 1080p, 5-10s",
    badge: "👑",
    price: 0.924,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["1080p"],
    durationOptions: [5, 10],
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: false,
  },
  // Vidu models
  {
    id: "vidu-q2",
    apiModel: "vidu:3@1",
    name: "Vidu Q2 Pro",
    description: "High-fidelity video with cinematic motion range - 1080p, 8s",
    badge: "📹",
    price: 0.55,
    resolution: "1080p",
    duration: 8,
    resolutionOptions: ["1080p"],
    durationOptions: [8],
    preferred: true,
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: false,
  },
  {
    id: "vidu-q2-turbo",
    apiModel: "vidu:3@2",
    name: "Vidu Q2 Turbo",
    description: "Fast Q2 with reduced generation time - 720p, 8s",
    badge: "⚡",
    price: 0.165,
    resolution: "720p",
    duration: 8,
    resolutionOptions: ["720p"],
    durationOptions: [8],
    // Vidu models don't support FPS parameter
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: false,
  },
  // Lightricks LTX models
  {
    id: "ltx-2-fast",
    apiModel: "lightricks:2@1",
    name: "LTX-2 Fast",
    description:
      "Fast video generation with high visual fidelity - 1080p/1440p/4K, 6-20s",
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
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: false,
  },
  {
    id: "ltx-2-pro",
    apiModel: "lightricks:2@0",
    name: "LTX-2 Pro",
    description:
      "Professional-grade video with advanced features - 1080p/1440p/4K, 6-10s",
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
    supportsStyleReferences: false,
    supportsAudioGeneration: true,
    supportsFrameImages: false,
  },
  // PixVerse models
  {
    id: "pixverse-5",
    apiModel: "pixverse:1@5",
    name: "PixVerse 5",
    description:
      "High-quality video with multiple aspect ratio support - 1080p, 5s",
    badge: "🎨",
    price: 0.299,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["1080p"],
    durationOptions: [5],
    supportsStyleReferences: false,
    supportsAudioGeneration: false,
    supportsFrameImages: false,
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
 * Scene 0 settings (stored as JSON in the settings column)
 */
export interface SceneZeroSettings {
  /** Maximum video file size in MB (default: 100) */
  max_video_file_size_mb?: number;
  /** Whether to enforce the max file size limit (default: false) */
  enable_max_file_size?: boolean;
}

/**
 * Default settings for Scene 0
 */
export const DEFAULT_SCENE_ZERO_SETTINGS: SceneZeroSettings = {
  max_video_file_size_mb: 100,
  enable_max_file_size: false,
};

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
  settings?: SceneZeroSettings | null; // JSON settings (mainly for Scene 0)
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
 * Check if a model is Veo 3.1 (supports frame images and reference images)
 */
export function isVeo31Model(model: VideoModel): boolean {
  return model === "google-veo-3.1" || model === "google-veo-3.1-fast";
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
  return model === "wan-2.5";
}
