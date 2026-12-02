/** Search by description (Stories 6.1 and 6.2): the answer of `POST /api/v1/public/search`. Only the names read here are used. */
import type { components } from "@/api/schema";
import { readCard, type PublicCard } from "@/lib/listing/public-listings";

export const SEARCH_MAX_CHARS = 500;

export type SearchAnswer = {
  interpreted: boolean;
  message: string;
  /** Filter parameters of the public list; the browse page address is built from them. */
  params: URLSearchParams;
  unsupported: string[];
  notices: string[];
  /** One sentence of what was searched for, in the language the buyer used; "" when there is none. */
  understood: string;
  /** A question that would improve the search; "" when there is none. */
  question: string;
  /** The soft wishes (in English) the matches were ranked by; "" when there are none. */
  meaning: string;
  /** The best Listings by meaning among those that satisfy the required filters (at most 30). */
  matches: PublicCard[];
};

const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item !== "") : []);
const NAME = /^[a-z][a-z0-9_]{0,63}$/;

export function readSearchAnswer(data: unknown): SearchAnswer | null {
  const body = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
  if (body.status !== "interpreted" && body.status !== "fallback") return null;
  const given = typeof body.params === "object" && body.params !== null ? body.params : {};
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(given)) {
    // Never the page's own names: paging and sorting are not part of an interpretation.
    if (NAME.test(name) && !["sort", "limit", "cursor"].includes(name) && typeof value === "string" && value) params.set(name, value);
  }
  return {
    interpreted: body.status === "interpreted",
    message: typeof body.message === "string" ? body.message : "",
    params,
    unsupported: texts(body.unsupported),
    notices: texts(body.notices),
    understood: typeof body.understood === "string" ? body.understood : "",
    question: typeof body.question === "string" ? body.question : "",
    meaning: typeof body.meaning === "string" ? body.meaning : "",
    matches: (Array.isArray(body.matches) ? body.matches : []).flatMap((card) => readCard(card as components["schemas"]["PublicListingCard"]) ?? []),
  };
}
