import { TavilySearch } from "@langchain/tavily";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

export interface SearchResultPayload {
  source: "tavily" | "gemini";
  content: string;
}

let tavilyClient: TavilySearch | null = null;
let fallbackModel: ChatGoogleGenerativeAI | null = null;

function getTavilyClient(): TavilySearch | null {
  if (!process.env.TAVILY_API_KEY) {
    return null;
  }
  if (!tavilyClient) {
    tavilyClient = new TavilySearch({
      maxResults: 5,
      includeAnswer: true,
      searchDepth: "basic",
    });
  }
  return tavilyClient;
}

function getFallbackModel(): ChatGoogleGenerativeAI {
  if (!fallbackModel) {
    fallbackModel = new ChatGoogleGenerativeAI({
      model: "gemini-3.5-flash-lite",
      temperature: 0.3,
    });
  }
  return fallbackModel;
}

/**
 * Searches the web using Tavily first to conserve Gemini API rate limits.
 * Falls back to Gemini only if Tavily is unconfigured, returns an error, or yields no results.
 */
export async function searchWithTavilyOrFallback(
  query: string,
  fallbackPrompt: string
): Promise<SearchResultPayload> {
  const tavily = getTavilyClient();

  if (tavily) {
    try {
      const response = await tavily.invoke({ query });

      if (response && typeof response === "object" && !("error" in response)) {
        const parts: string[] = [];
        if (typeof response.answer === "string" && response.answer.trim()) {
          parts.push(`Summary: ${response.answer.trim()}`);
        }
        if (Array.isArray(response.results) && response.results.length > 0) {
          const formatted = response.results
            .slice(0, 5)
            .map(
              (
                item: { title?: string; content?: string; url?: string },
                idx: number
              ) => {
                const title = item.title || `Result ${idx + 1}`;
                const content = (item.content || "").slice(0, 400);
                const url = item.url ? ` (${item.url})` : "";
                return `- ${title}${url}: ${content}`;
              }
            )
            .join("\n");
          parts.push(formatted);
        }

        const combined = parts.join("\n").trim();
        if (combined.length > 0) {
          return { source: "tavily", content: combined };
        }
      }
    } catch (error) {
      console.warn("Tavily search failed, falling back to Gemini:", error);
    }
  }

  // Fallback to Gemini only if Tavily failed or returned nothing
  const llm = getFallbackModel();
  const response = await llm.invoke(fallbackPrompt);
  const text =
    typeof response.content === "string"
      ? response.content
      : Array.isArray(response.content)
        ? response.content
          .map((part) => (typeof part === "string" ? part : "text" in part ? part.text : ""))
          .join("\n")
        : String(response.content ?? "");

  return { source: "gemini", content: text.trim() };
}
