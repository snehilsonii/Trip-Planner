export interface IActivity {
  time?: string;
  type: "hotel" | "flight" | "restaurant" | "attraction" | "transport" | string;
  name: string;
  details: string;
  location?: string;
  estimatedCost?: number;
}

export interface IDay {
  day: number;
  date: string;
  title?: string;
  estimatedCost?: number;
  activities: IActivity[];
}
