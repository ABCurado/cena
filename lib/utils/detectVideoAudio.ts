/**
 * Detect if a video file has audio tracks using browser APIs
 * 
 * Uses multiple detection methods for cross-browser compatibility:
 * 1. AudioContext decoding (most reliable)
 * 2. HTMLVideoElement properties (fallback)
 */

/**
 * Detect if a video file contains audio tracks
 * @param file - Video file to analyze
 * @returns Promise<boolean> - true if audio is detected, false otherwise
 */
export async function detectVideoAudio(file: File): Promise<boolean> {
  // Try AudioContext method first (most reliable)
  try {
    const hasAudio = await detectWithAudioContext(file);
    if (hasAudio) return true;
  } catch (e) {
    console.warn("AudioContext detection failed, trying fallback:", e);
  }

  // Fallback to video element method
  try {
    const hasAudio = await detectWithVideoElement(file);
    return hasAudio;
  } catch (e) {
    console.warn("Video element detection failed:", e);
  }

  // If all methods fail, assume no audio (safer default)
  return false;
}

/**
 * Detect audio using AudioContext decoding
 * This extracts and attempts to decode the audio track
 */
async function detectWithAudioContext(file: File): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = async () => {
      try {
        const arrayBuffer = reader.result as ArrayBuffer;
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        
        // Try to decode the file as audio
        // If it has an audio track, this will succeed
        await audioContext.decodeAudioData(arrayBuffer.slice(0));
        audioContext.close();
        resolve(true);
      } catch (e) {
        // decodeAudioData fails if there's no valid audio track
        resolve(false);
      }
    };
    
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Detect audio using HTMLVideoElement properties
 * Works in most modern browsers
 */
async function detectWithVideoElement(file: File): Promise<boolean> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    
    // Set a timeout to avoid hanging
    const timeout = setTimeout(() => {
      cleanup();
      resolve(false);
    }, 5000);
    
    const cleanup = () => {
      clearTimeout(timeout);
      URL.revokeObjectURL(url);
      video.remove();
    };
    
    video.onloadedmetadata = () => {
      // Check various browser-specific properties
      // Cast to any for non-standard properties that TypeScript doesn't know about
      const v = video as any;
      const hasAudio = 
        // Standard API (Chrome, Edge) - not in all TS DOM types
        (v.audioTracks && v.audioTracks.length > 0) ||
        // Firefox
        v.mozHasAudio === true ||
        // WebKit (Safari, older Chrome)
        (v.webkitAudioDecodedByteCount !== undefined && 
         v.webkitAudioDecodedByteCount > 0);
      
      cleanup();
      resolve(hasAudio);
    };
    
    video.onerror = () => {
      cleanup();
      resolve(false);
    };
    
    // Need to play briefly for webkitAudioDecodedByteCount to work
    video.muted = true;
    video.preload = "metadata";
    video.src = url;
    
    // For webkitAudioDecodedByteCount, we need to play briefly
    video.play().catch(() => {
      // Play failed (expected in some cases), rely on other methods
    });
    
    // Wait a bit for webkitAudioDecodedByteCount to populate
    setTimeout(() => {
      if ((video as any).webkitAudioDecodedByteCount > 0) {
        cleanup();
        resolve(true);
      }
    }, 500);
  });
}

