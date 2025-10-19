import { ensureClients } from '@/api/_shared';

const CLASSIFICATION_MODEL = process.env.OPENAI_CLASSIFIER_MODEL ?? "gpt-4o-mini";
const TEMPORAL_MODEL = process.env.OPENAI_TEMPORAL_MODEL ?? CLASSIFICATION_MODEL;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export type ClassifiedIntent = "Accommodation" | "Restaurant" | "Event" | "General";
export type TemporalIntent = "PAST" | "PRESENT" | "IMMEDIATE_FUTURE" | "BROADER_FUTURE";

export interface TemporalRange {
  start: string;
  end: string;
  intent: TemporalIntent;
}

export interface GeographicIntent {
  hasConstraint: boolean;
  location: string | null;
  confidence: number;
}

export const classifyIntent = async (
  openai: ReturnType<typeof ensureClients>["openai"],
  query: string,
): Promise<ClassifiedIntent> => {
  try {
    const classification = await openai.chat.completions.create({
      model: CLASSIFICATION_MODEL,
      temperature: 0,
      messages: [
        {
          role: "system",
          content:
            "You are a classification agent. Classify the user's request into one of the following categories: 'Accommodation', 'Restaurant', 'Event', or 'General'. Respond with only the category name.",
        },
        {
          role: "user",
          content: query,
        },
      ],
    });
    const label = classification.choices?.[0]?.message?.content?.trim();
    if (label === "Accommodation" || label === "Restaurant" || label === "Event") {
      return label;
    }
  } catch (classificationError) {
    console.warn("Intent classification failed:", classificationError);
  }
  return "General";
};

const isValidIsoDate = (value: string) => ISO_DATE_REGEX.test(value);

const normalizeTemporalIntent = (value: string | undefined | null): TemporalIntent | null => {
  if (!value) return null;
  const upper = value.trim().toUpperCase();
  if (upper === "PAST" || upper === "PRESENT" || upper === "IMMEDIATE_FUTURE" || upper === "BROADER_FUTURE") {
    return upper;
  }
  return null;
};

const parseTemporalClassification = (raw: string): TemporalRange | null => {
  try {
    const parsed = JSON.parse(raw);
    const start = typeof parsed.start_date === "string" ? parsed.start_date.trim() : "";
    const end = typeof parsed.end_date === "string" ? parsed.end_date.trim() : "";
    const intent = normalizeTemporalIntent(parsed.temporal_intent);

    if (!isValidIsoDate(start) || !isValidIsoDate(end) || !intent) {
      return null;
    }

    const [normalizedStart, normalizedEnd] = start <= end ? [start, end] : [end, start];
    return { start: normalizedStart, end: normalizedEnd, intent };
  } catch (error) {
    console.warn("Failed to parse temporal classification:", error);
    return null;
  }
};

export const classifyTemporalWindow = async (
  openai: ReturnType<typeof ensureClients>["openai"],
  query: string,
  todayISO: string,
): Promise<TemporalRange | null> => {
  const systemPrompt = [
    `Analyze the user's query and the current date (${todayISO}). Respond with a JSON object that includes a start_date, an end_date, and a temporal_intent.`,
    `temporal_intent can be one of: PAST, PRESENT, IMMEDIATE_FUTURE (e.g., today/this weekend), BROADER_FUTURE (e.g., next month/coming up).`,
    `When the query is ambiguous, make a sensible assumption and choose the most contextually appropriate window.`,
    `Ensure the start_date is never after the end_date.`,
    `Examples:`,
    `Query: "What happened yesterday?" -> {"start_date": "2025-10-29", "end_date": "2025-10-29", "temporal_intent": "PAST"}`,
    `Query: "what halloween events are coming up" -> {"start_date": "2025-10-30", "end_date": "2025-11-30", "temporal_intent": "BROADER_FUTURE"}`,
    `Query: "What's happening this weekend?" -> {"start_date": "2025-10-31", "end_date": "2025-11-02", "temporal_intent": "IMMEDIATE_FUTURE"}`,
  ].join("\n");

  try {
    const completion = await openai.chat.completions.create({
      model: TEMPORAL_MODEL,
      temperature: 0,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: query },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content ?? "";
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    return parseTemporalClassification(cleaned);
  } catch (temporalError) {
    console.warn("Temporal classification failed:", temporalError);
    return null;
  }
};

export const extractGeographicIntent = async (
  openai: ReturnType<typeof ensureClients>["openai"],
  query: string,
): Promise<GeographicIntent> => {
  const systemPrompt = [
    `Analyze the user's query to determine if they are asking about a specific location on the Isle of Wight.`,
    `Respond with a JSON object containing:`,
    `- hasConstraint (boolean): true if the query mentions a specific town, village, or area`,
    `- location (string | null): the extracted location name, or null if no constraint`,
    `- confidence (number 1-10): how confident you are about the location constraint`,
    `Common Isle of Wight locations: Cowes, Newport, Ryde, Sandown, Shanklin, Ventnor, Yarmouth, Brighstone, Freshwater, Bembridge, etc.`,
    `Examples:`,
    `"where can I eat in Cowes" -> {"hasConstraint": true, "location": "Cowes", "confidence": 10}`,
    `"restaurants in Brighstone" -> {"hasConstraint": true, "location": "Brighstone", "confidence": 10}`,
    `"best pubs near Ryde" -> {"hasConstraint": true, "location": "Ryde", "confidence": 9}`,
    `"where can I eat" -> {"hasConstraint": false, "location": null, "confidence": 10}`,
    `"cozy pubs with fires" -> {"hasConstraint": false, "location": null, "confidence": 10}`,
  ].join("\n");

  try {
    const completion = await openai.chat.completions.create({
      model: CLASSIFICATION_MODEL,
      temperature: 0,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: query },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content ?? "";
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned);

    return {
      hasConstraint: Boolean(parsed.hasConstraint),
      location: typeof parsed.location === "string" ? parsed.location : null,
      confidence: typeof parsed.confidence === "number" ? Math.max(1, Math.min(10, parsed.confidence)) : 5,
    };
  } catch (error) {
    console.warn("Geographic intent extraction failed:", error);
    return { hasConstraint: false, location: null, confidence: 1 };
  }
};
