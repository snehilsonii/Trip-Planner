import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { searchWithTavilyOrFallback } from "./tools";
import { tripCheckpointer } from "./threadStore";

export const TripPlannerAnnotation = Annotation.Root({
  origin: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  destination: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  startDate: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  endDate: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  budget: Annotation<number>({
    reducer: (_, next) => next,
    default: () => 2000,
  }),
  currency: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "USD",
  }),
  preferences: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  hotelData: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  flightData: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  restaurantData: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  attractionData: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  draftItinerary: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  humanFeedback: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  logs: Annotation<string[]>({
    reducer: (current, incoming) => [...current, ...incoming],
    default: () => [],
  }),
});

export type TripPlannerState = typeof TripPlannerAnnotation.State;

/**
 * Deterministic supervisor router (NO LLM).
 * Dispatches all 4 research workers in parallel, then routes to draftAgent once all finish.
 */
export function supervisorAgent(
  state: TripPlannerState
): ("hotelAgent" | "flightAgent" | "restaurantAgent" | "attractionAgent")[] | "draftAgent" {
  const missingWorkers: (
    | "hotelAgent"
    | "flightAgent"
    | "restaurantAgent"
    | "attractionAgent"
  )[] = [];

  if (!state.hotelData) missingWorkers.push("hotelAgent");
  if (!state.flightData) missingWorkers.push("flightAgent");
  if (!state.restaurantData) missingWorkers.push("restaurantAgent");
  if (!state.attractionData) missingWorkers.push("attractionAgent");

  if (missingWorkers.length > 0) {
    return missingWorkers;
  }

  return "draftAgent";
}

async function supervisorNode() {
  return {
    logs: ["Supervisor evaluating research progress deterministically."],
  };
}

async function hotelAgent(state: TripPlannerState) {
  const query = `best hotels in ${state.destination} from ${state.startDate} to ${state.endDate} budget ${state.budget} ${state.currency} ${state.preferences}`;
  const fallback = `Suggest 4 great hotels in ${state.destination} for dates ${state.startDate} to ${state.endDate} within a total trip budget of ${state.budget} ${state.currency}. Preferences: ${state.preferences || "balanced comfort"}. Include approximate nightly prices.`;

  const res = await searchWithTavilyOrFallback(query, fallback);
  return {
    hotelData: res.content,
    logs: [`hotelAgent completed via ${res.source.toUpperCase()} for ${state.destination}.`],
  };
}

async function flightAgent(state: TripPlannerState) {
  const query = `flights from ${state.origin} to ${state.destination} ${state.startDate} to ${state.endDate} average ticket price airlines`;
  const fallback = `Summarize typical flight options, airlines, duration, and estimated round-trip prices from ${state.origin} to ${state.destination} for ${state.startDate} to ${state.endDate} in ${state.currency}.`;

  const res = await searchWithTavilyOrFallback(query, fallback);
  return {
    flightData: res.content,
    logs: [`flightAgent completed via ${res.source.toUpperCase()} (${state.origin} → ${state.destination}).`],
  };
}

async function restaurantAgent(state: TripPlannerState) {
  const pref = state.preferences ? `${state.preferences} ` : "";
  const query = `best ${pref}restaurants and local food in ${state.destination}`;
  const fallback = `Recommend 6 top restaurants and local dining experiences in ${state.destination} matching preferences: ${state.preferences || "local specialties"}. Include neighborhood and estimated meal cost in ${state.currency}.`;

  const res = await searchWithTavilyOrFallback(query, fallback);
  return {
    restaurantData: res.content,
    logs: [`restaurantAgent completed via ${res.source.toUpperCase()} for ${state.destination}.`],
  };
}

async function attractionAgent(state: TripPlannerState) {
  const pref = state.preferences ? `${state.preferences} ` : "";
  const query = `top things to do attractions landmarks ${pref}in ${state.destination}`;
  const fallback = `List 8 top attractions, landmarks, and experiences in ${state.destination} tailored to: ${state.preferences || "culture, sightseeing, and hidden gems"}. Include approximate entry fees in ${state.currency}.`;

  const res = await searchWithTavilyOrFallback(query, fallback);
  return {
    attractionData: res.content,
    logs: [`attractionAgent completed via ${res.source.toUpperCase()} for ${state.destination}.`],
  };
}

function computeTripDays(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 3;
  }
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(diff, 14));
}

function extractJsonArray(rawText: string): string {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const firstBracket = cleaned.indexOf("[");
  const lastBracket = cleaned.lastIndexOf("]");
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    const candidate = cleaned.slice(firstBracket, lastBracket + 1);
    JSON.parse(candidate);
    return candidate;
  }

  JSON.parse(cleaned);
  return cleaned;
}

async function draftAgent(state: TripPlannerState) {
  const llm = new ChatGoogleGenerativeAI({
    model: "gemini-3.5-flash-lite",
    temperature: 0.4,
  });

  const numDays = computeTripDays(state.startDate, state.endDate);
  const feedbackSection = state.humanFeedback
    ? `\nCRITICAL USER REVISION FEEDBACK (MUST APPLY):\n"${state.humanFeedback}"\nPrevious Draft:\n${state.draftItinerary}\n`
    : "";

  const prompt = `You are an expert travel itinerary architect.
Create a realistic, detailed ${numDays}-day itinerary from ${state.origin} to ${state.destination} (${state.startDate} to ${state.endDate}).
Total Trip Budget: ${state.budget} ${state.currency}.
Traveler Preferences: ${state.preferences || "Balanced sightseeing, great food, and comfort"}.
${feedbackSection}
Use the real research gathered below:
[FLIGHTS]
${state.flightData}

[HOTELS]
${state.hotelData}

[RESTAURANTS]
${state.restaurantData}

[ATTRACTIONS]
${state.attractionData}

STRICT OUTPUT REQUIREMENTS:
Return ONLY a valid JSON array (no markdown fences, no commentary) matching this exact TypeScript structure:
[
  {
    "day": 1,
    "date": "YYYY-MM-DD",
    "title": "Short engaging title for the day",
    "estimatedCost": 350,
    "activities": [
      {
        "time": "09:00 AM",
        "type": "flight | hotel | restaurant | attraction | transport",
        "name": "Exact name of place, flight, or hotel",
        "details": "Helpful description with practical tips and booking notes",
        "location": "Neighborhood or address",
        "estimatedCost": 120
      }
    ]
  }
]
Ensure there are exactly ${numDays} day objects starting at ${state.startDate}, and ensure estimated costs stay sensible relative to the ${state.budget} ${state.currency} budget.`;

  const response = await llm.invoke(prompt);
  const rawContent =
    typeof response.content === "string"
      ? response.content
      : Array.isArray(response.content)
        ? response.content
          .map((part) => (typeof part === "string" ? part : "text" in part ? part.text : ""))
          .join("")
        : String(response.content ?? "[]");

  let jsonItinerary: string;
  try {
    jsonItinerary = extractJsonArray(rawContent);
  } catch {
    jsonItinerary = rawContent;
  }

  return {
    draftItinerary: jsonItinerary,
    humanFeedback: "",
    logs: [
      state.humanFeedback
        ? "draftAgent rewrote the itinerary based on your feedback."
        : "draftAgent synthesized all research into a multi-day itinerary.",
    ],
  };
}

async function humanReview() {
  return {
    logs: ["Human review completed."],
  };
}

const workflow = new StateGraph(TripPlannerAnnotation)
  .addNode("supervisorAgent", supervisorNode)
  .addNode("hotelAgent", hotelAgent)
  .addNode("flightAgent", flightAgent)
  .addNode("restaurantAgent", restaurantAgent)
  .addNode("attractionAgent", attractionAgent)
  .addNode("draftAgent", draftAgent)
  .addNode("humanReview", humanReview)
  .addEdge(START, "supervisorAgent")
  .addConditionalEdges("supervisorAgent", supervisorAgent, [
    "hotelAgent",
    "flightAgent",
    "restaurantAgent",
    "attractionAgent",
    "draftAgent",
  ])
  .addEdge("hotelAgent", "supervisorAgent")
  .addEdge("flightAgent", "supervisorAgent")
  .addEdge("restaurantAgent", "supervisorAgent")
  .addEdge("attractionAgent", "supervisorAgent")
  .addEdge("draftAgent", "humanReview")
  .addConditionalEdges(
    "humanReview",
    (state) => (state.humanFeedback ? "draftAgent" : END),
    ["draftAgent", END]
  );

export const tripPlannerGraph = workflow.compile({
  checkpointer: tripCheckpointer,
  interruptBefore: ["humanReview"],
});

/**
 * Throws a clear error if no Google Gemini API key is configured in the environment.
 */
export function assertGoogleApiKey(): void {
  if (!process.env.GOOGLE_API_KEY?.trim() && !process.env.GEMINI_API_KEY?.trim()) {
    throw new Error(
      "Missing GOOGLE_API_KEY (or GEMINI_API_KEY) in .env. Please add your Gemini API key and restart the dev server."
    );
  }
}

/**
 * Extracts a readable, deduplicated message from LangGraph errors (including AggregateError).
 */
export function formatGraphError(err: unknown): string {
  if (err && typeof err === "object" && "errors" in err && Array.isArray((err as { errors: unknown[] }).errors)) {
    const innerMessages = (err as { errors: unknown[] }).errors
      .map((inner) => formatGraphError(inner))
      .filter((msg) => msg.length > 0);
    const unique = Array.from(new Set(innerMessages));
    if (unique.length > 0) {
      return unique.join(" | ");
    }
  }
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

