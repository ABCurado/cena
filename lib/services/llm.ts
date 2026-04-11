/**
 * LLM service for AI-powered features using Anthropic Claude
 */

import { withTracing } from "@posthog/ai";
import { anthropic } from "@ai-sdk/anthropic";
import { generateText } from "ai";
import { getPostHogClient } from "@/lib/posthog";

/**
 * Generate a creative video prompt based on recent global news
 *
 * Uses Anthropic's web search tool to find trending global news and
 * generates a cinematic video prompt that captures the week's zeitgeist.
 *
 * @returns Promise<string> - Generated video prompt text
 * @throws Error if API key is missing or generation fails
 */
export async function generateLuckyPrompt(): Promise<string> {
  // Check for API key
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY environment variable is not set");
  }

  try {
    // Generate prompt with web search for global news
    const phClient = getPostHogClient();
    const baseModel = anthropic("claude-haiku-4-5-20251001");
    const model = phClient
      ? withTracing(baseModel, phClient, {
          posthogDistinctId: "server",
          posthogProperties: { feature: "feeling_lucky" },
        })
      : baseModel;

    const result = await generateText({
      model,
      tools: {
        web_search: anthropic.tools.webSearch_20250305() as any,
      },
      prompt: `Search for the most interesting and significant global news stories from this week. Look for events that capture the zeitgeist - the defining spirit or mood of this time period.

Once you find compelling news, create a creative, cinematic video prompt based on these events.

The video prompt should:
- Be 2-3 sentences long
- Be visually descriptive and cinematic
- Be concrete and specific - MENTION places, people, events, or locations when relevant
- Capture the visual essence of the story
- Be suitable for AI video generation (focus on visual elements, atmosphere, motion, and action)
- Balance realism with artistic interpretation
- Include specific details that ground the scene (architecture, landscapes, weather, time of day, etc.)

Example styles:
- "The Eiffel Tower stands illuminated against a stormy Parisian sky as protesters march through rain-slicked streets below, their umbrellas forming a sea of color. Lightning flashes reveal the Arc de Triomphe in the distance as the crowd's energy pulses through the city."
- "A SpaceX rocket launches from Cape Canaveral at dawn, its exhaust trail painting orange and pink streaks across the Florida coastline. The camera follows the ascending craft as it pierces through layers of clouds, with the Atlantic Ocean glittering far below."

Return ONLY the video prompt, nothing else. Make it visually stunning, concrete, and grounded in real details!`,
    });

    // Return the generated prompt text
    return result.text.trim();
  } catch (error) {
    // Handle specific error types
    if (error instanceof Error) {
      if (error.message.includes("rate limit")) {
        throw new Error("Rate limit reached. Please try again in a moment.");
      }
      if (error.message.includes("authentication")) {
        throw new Error(
          "Authentication failed. Please check API configuration."
        );
      }
      throw new Error(`Failed to generate prompt: ${error.message}`);
    }
    throw new Error("An unexpected error occurred while generating the prompt");
  }
}
