import { MemorySaver } from "@langchain/langgraph";

export interface TripThreadMeta {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  budget: number;
  currency: string;
  preferences: string;
  userId?: string;
  draft?: string;
}

const globalForAgent = globalThis as unknown as {
  tripThreadStore?: Map<string, TripThreadMeta>;
  tripCheckpointer?: MemorySaver;
};

export const threadStore: Map<string, TripThreadMeta> =
  globalForAgent.tripThreadStore ?? new Map<string, TripThreadMeta>();

export const tripCheckpointer: MemorySaver =
  globalForAgent.tripCheckpointer ?? new MemorySaver();

if (process.env.NODE_ENV !== "production") {
  globalForAgent.tripThreadStore = threadStore;
  globalForAgent.tripCheckpointer = tripCheckpointer;
}
