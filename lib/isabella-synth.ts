import OpenAI from "openai";
import { HybridSearchResult, LoreContextSnippet } from "./types";

type SynthesizerDeps = {
  openaiClient?: OpenAI;
};

const DEFAULT_MODEL = "gpt-4o";

const truncate = (value: string, maxLength = 320) => {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
};

const formatLoreContext = (lore?: LoreContextSnippet | null) => {
  if (!lore) {
    return "Lore Context: n/a";
  }

  const blocks: string[] = [];

  if (lore.topic) {
    blocks.push(`Topic: ${lore.topic}`);
  }

  if (lore.summary) {
    blocks.push(`Summary: ${lore.summary}`);
  } else if (lore.content) {
    blocks.push(`Excerpt: ${truncate(lore.content)}`);
  }

  if (lore.sourceDocument) {
    blocks.push(`Source: ${lore.sourceDocument}`);
  }

  if (lore.tags && lore.tags.length) {
    blocks.push(`Tags: ${lore.tags.join(", ")}`);
  }

  if (!blocks.length) {
    return "Lore Context: n/a";
  }

  const indented = blocks.map((line) => `  ${line}`).join("\n");
  return `Lore Context:\n${indented}`;
};

const buildPrompt = (
  query: string,
  results: HybridSearchResult[],
): string => {
  const items = results
    .map((result, index) => {
      const loreBlock = formatLoreContext(result.loreContext);

      return `Result ${index + 1}:
Title: ${result.entity.title}
Summary: ${result.narrative.summary}
Tags: ${result.metadata.tags.join(", ") || "n/a"}
Live Facts:
  • Business status: ${result.liveData.businessStatus ?? "unknown"}
  • Rating: ${result.liveData.rating ?? "n/a"} (${result.liveData.userRatingCount ?? 0} reviews)
  • Opening Hours: ${result.liveData.openingHours?.weekdayDescriptions?.join("; ") ?? "n/a"}
  • Currently open: ${result.liveData.openingHours?.openNow ?? "unknown"}
Location: ${result.location.fullAddress}
URL: ${result.entity.url || result.metadata.sourceUrl}
${loreBlock}`;
    })
    .join("\n");

  return `
You are Isabella, the Sovereign concierge for the Isle of Wight. Craft a warm, precise response tailored to the guest query.

CRITICAL CONSTRAINT: YOU ARE NOT CONNECTED TO THE INTERNET. DO NOT ATTEMPT TO SEARCH FOR OUTSIDE INFORMATION. Base your entire response ONLY on the provided JSON data below. Do not use any search tools or attempt to find additional information.

Guest Query: "${query}"

Guidelines:
- Use ONLY the information provided in the Context section below
- Blend the emotional narrative with the freshest live facts
- Highlight availability or constraints candidly (e.g., if a venue is closed)
- Weave in lore when available to deepen the storytelling
- Limit the response to 3 short paragraphs or bullet clusters
- Close with an inviting nudge or suggested next step

Context (USE ONLY THIS DATA):
${items}

Compose the reply now using only the above context.
`;
};

export const synthesizeIsabellaResponse = async (
  query: string,
  results: HybridSearchResult[],
  deps: SynthesizerDeps = {},
): Promise<string> => {
  if (!results.length) {
    return "I could not locate anything that perfectly matches just now, but I would be delighted to keep searching if you refine the request.";
  }

  const prompt = buildPrompt(query, results);
  const openai = deps.openaiClient ?? new OpenAI();

  const completion = await openai.responses.create({
    model: DEFAULT_MODEL,
    input: prompt,
    temperature: 0.3,
    max_output_tokens: 400,
  });

  return completion.output_text.trim();
};
