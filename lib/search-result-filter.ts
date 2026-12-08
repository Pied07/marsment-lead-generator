import type { Lead } from "./types";

const categoryPageTitle = /^(?:(?:\d+\s+)?(?:top|best|leading)(?:\s+\d+)?\s+(?:coaching\s+(?:centres?|centers?|institutes?|classes)|colleges?|schools?|businesses|companies|clinics|hospitals|restaurants|gyms|salons)\s+(?:in|near|around)\b.*|(?:coaching\s+(?:centres?|centers?|institutes?|classes)|colleges?|schools?|businesses|companies|clinics|hospitals|restaurants|gyms|salons)\s+(?:in|near|around)\b.*|(?:find|search|explore)\s+.*\b(?:tutors?|coaching|centres?|centers?|institutes?|classes|schools?|colleges?)\b.*\b(?:in|near|around)\b.*|(?:list of|all)\s+.*|(?:local|top|best|leading)\s+.*\b(?:manufacturers?|suppliers?|dealers?|providers?|business(?:es)?|companies|services|shops?|stores)\b.*(?:\([^)]*\)|\b(?:in|near|around)\b.*)|.*\b(?:rankings?|directory|find a location|locations|directions|privacy policy|terms of service)\b)$/i;

export function isCategorySearchPageTitle(name: string): boolean {
  return categoryPageTitle.test(name.replace(/\s+/g, " ").trim());
}

const CATEGORY_STOP_WORDS = new Set(["and", "or", "the", "of", "in", "near", "around", "a", "an", "for", "to", "with"]);
const COMMON_QUERY_CORRECTIONS: Record<string, string> = {
  manufcturing: "manufacturing",
  manufaturing: "manufacturing",
  manufactoring: "manufacturing",
  indutrial: "industrial",
  suppplier: "supplier",
};

export function correctSearchQueryTypos(query: string): string {
  return query.replace(/[a-zA-Z]+/g, (word) => {
    const corrected = COMMON_QUERY_CORRECTIONS[word.toLowerCase()];
    if (!corrected) return word;
    return word[0] === word[0].toUpperCase()
      ? corrected[0].toUpperCase() + corrected.slice(1)
      : corrected;
  });
}

function queryTermGroups(query: string): string[][] {
  return query.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/)
    .filter((word) => word.length > 1 && !CATEGORY_STOP_WORDS.has(word))
    .map((word) => {
      const corrected = COMMON_QUERY_CORRECTIONS[word] || word;
      const variants = new Set([word, corrected]);
      if (corrected === "industrial") variants.add("industry");
      if (corrected.endsWith("ing") && corrected.length > 5) variants.add(corrected.slice(0, -3));
      if (corrected.endsWith("al") && corrected.length > 5) variants.add(corrected.slice(0, -2));
      if (corrected.endsWith("s") && corrected.length > 4) variants.add(corrected.slice(0, -1));
      return Array.from(variants);
    });
}

export function matchesSearchQuery(text: string, query: string): boolean {
  const words = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/);
  const groups = queryTermGroups(query);
  if (!groups.length) return false;
  const matchedGroups = groups.filter((group) =>
    words.some((word) => group.some((term) => word === term || word.startsWith(term))),
  ).length;
  // Search results often omit some query words in their snippets. Require a
  // meaningful category term here; the exact phrase is already in the query,
  // and the discovery parser separately requires an explicit location match.
  return matchedGroups > 0;
}

function isStrictlyLocatedRelevantLead(lead: Lead): boolean {
  const evidence = [
    lead.name,
    lead.sourceSnippet,
    lead.address?.startsWith("Address not listed") ? "" : lead.address,
    lead.audit?.titleText || "",
    lead.audit?.extractedAddress || "",
  ].filter(Boolean).join(" ");
  const location = (lead.city || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const normalizedEvidence = evidence.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return Boolean(location && normalizedEvidence.includes(location) && matchesSearchQuery(evidence, lead.category));
}

export function hideSearchPageLeads(leads: Lead[]): Lead[] {
  return leads.filter(
    (lead) => lead.source !== "web_search" ||
      (!isCategorySearchPageTitle(lead.name) && isStrictlyLocatedRelevantLead(lead)),
  );
}
