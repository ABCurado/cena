/**
 * Shared types for video generation services
 */

// Type for Cloudflare R2 Bucket
export type R2Bucket = any;

/**
 * Supported AI models for video generation
 */
export type VideoModel = "veo3" | "openai" | "runwayml";

/**
 * Options for video generation (unified interface)
 */
export interface VideoGenerateOptions {
  prompt: string;
  model: VideoModel;
  r2Bucket?: R2Bucket;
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
  badge: string; // Emoji or icon identifier
}

/**
 * Available models configuration
 */
export const AVAILABLE_MODELS: ModelInfo[] = [
  {
    id: "veo3",
    name: "Veo 3",
    description: "Google's latest video generation model",
    badge: "🎬",
  },
  {
    id: "openai",
    name: "OpenAI Sora",
    description: "OpenAI's video generation model",
    badge: "🤖",
  },
  {
    id: "runwayml",
    name: "RunwayML Gen-4",
    description: "RunwayML's Gen-4 Turbo model",
    badge: "🎨",
  },
];

/**
 * Get model info by ID
 */
export function getModelInfo(modelId: VideoModel): ModelInfo | undefined {
  return AVAILABLE_MODELS.find((m) => m.id === modelId);
}
