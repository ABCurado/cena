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
export type VideoTag = "selected" | "funny" | "best" | null;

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
  | "wan-2.5-preview"
  | "wan-2.2-a14b"
  // MiniMax models
  | "minimax-hailuo-02"
  | "minimax-3-1"
  // Seedance models
  | "seedance-1.0-pro"
  | "seedance-1.0-lite"
  // ByteDance models
  | "omnihuman-1"
  // Google Veo models
  | "google-veo-3.1"
  | "google-veo-3.1-fast"
  // KlingAI models
  | "klingai-2.5-turbo-pro"
  | "klingai-2.1-master"
  // Vidu models
  | "vidu-q1";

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
    description: "OpenAI's next-gen video model - 720p, 4-12s",
    badge: "🎬",
    price: 0.8,
    resolution: "720p",
    duration: 8,
    resolutionOptions: ["720p"],
    durationOptions: [4, 8, 12],
  },
  {
    id: "sora-2-pro-720p",
    apiModel: "openai:3@2",
    name: "Sora 2 Pro",
    description: "Higher-quality Sora 2 - 720p/1080p, 4-12s",
    badge: "⭐",
    price: 2.4,
    resolution: "1080p",
    duration: 8,
    resolutionOptions: ["720p", "1080p"],
    durationOptions: [4, 8, 12],
  },
  // Wan models
  {
    id: "wan-2.5-preview",
    apiModel: "runware:201@1",
    name: "Wan 2.5 Preview",
    description: "Text/image-to-video with native audio - ~10s",
    badge: "🎵",
    price: 0.5,
    resolution: "720p",
    duration: 10,
    resolutionOptions: ["720p"],
    durationOptions: [10],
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
  },
  // MiniMax models
  {
    id: "minimax-hailuo-02",
    apiModel: "minimax:3@1",
    name: "MiniMax Hailuo 02",
    description: "Dynamic theatrical visuals - 1080p, 6s",
    badge: "🌊",
    price: 0.49,
    resolution: "1080p",
    duration: 6,
    resolutionOptions: ["768p", "1080p"],
    durationOptions: [6, 10],
  },
  {
    id: "minimax-3-1",
    apiModel: "minimax:3@1",
    name: "MiniMax 3.1",
    description: "Image-to-video with frame support - 1080p, 6s",
    badge: "🎯",
    price: 0.49,
    resolution: "1080p",
    duration: 6,
    resolutionOptions: ["1080p"],
    durationOptions: [6],
  },
  // Seedance models
  {
    id: "seedance-1.0-lite",
    apiModel: "bytedance:1@1",
    name: "Seedance 1.0 Lite",
    description: "Fast, efficient video creation - 1080p, 5s",
    badge: "🌱",
    price: 0.143,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["1080p"],
    durationOptions: [3, 6, 12],
  },
  {
    id: "seedance-1.0-pro",
    apiModel: "bytedance:2@1",
    name: "Seedance 1.0 Pro",
    description: "Advanced smooth video - 1080p, 5-10s",
    badge: "🌿",
    price: 0.484,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["1080p"],
    durationOptions: [3, 6, 12],
  },
  // ByteDance OmniHuman
  {
    id: "omnihuman-1",
    apiModel: "bytedance:5@1",
    name: "OmniHuman-1",
    description: "High-fidelity human video from image + audio",
    badge: "🎭",
    price: 0.5,
    resolution: "720p",
    duration: 5,
    resolutionOptions: ["720p"],
    durationOptions: [5],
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
  },
  // Vidu models
  {
    id: "vidu-q1",
    apiModel: "vidu:1@1",
    name: "Vidu Q1",
    description: "Built-in audio generation - 1080p, 5s",
    badge: "📹",
    price: 0.22,
    resolution: "1080p",
    duration: 5,
    resolutionOptions: ["1080p"],
    durationOptions: [5],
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
  video_count?: number; // Optional, populated in list view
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
      return { emoji: "⭐", label: "Selected" };
    case "funny":
      return { emoji: "🔥", label: "Funny" };
    case "best":
      return { emoji: "🏆", label: "Best" };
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
  return (
    isVeo31Model(model) ||
    model === "minimax-hailuo-02" ||
    model === "minimax-3-1"
  );
}
