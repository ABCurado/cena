/**
 * API endpoint for generating AI-powered video prompts
 * 
 * Uses Anthropic Claude with web search to generate creative prompts
 * based on recent trending news.
 */

import { generateLuckyPrompt } from "@/lib/services/llm";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/generate-prompt
 * 
 * Generates a creative video prompt using AI and web search
 * 
 * @returns JSON response with generated prompt or error
 */
export async function POST(request: NextRequest) {
  try {
    // Generate the prompt using LLM service
    const prompt = await generateLuckyPrompt();

    // Return success response
    return NextResponse.json({
      success: true,
      prompt,
    });
  } catch (error) {
    console.error("Error generating prompt:", error);

    // Handle different error types
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Failed to generate prompt. Please try again.";

    // Determine appropriate status code
    const statusCode = errorMessage.includes("Rate limit")
      ? 429
      : errorMessage.includes("Authentication")
      ? 401
      : 500;

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
      },
      { status: statusCode }
    );
  }
}

