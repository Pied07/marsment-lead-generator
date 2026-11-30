import type { Lead } from "./types";

const categoryPageTitle = /^(?:(?:top|best|leading)\s+(?:coaching\s+(?:centres?|centers?|institutes?|classes)|colleges?|schools?|businesses|companies|clinics|hospitals|restaurants|gyms|salons)\s+(?:in|near|around)\b.*|(?:coaching\s+(?:centres?|centers?|institutes?|classes)|colleges?|schools?|businesses|companies|clinics|hospitals|restaurants|gyms|salons)\s+(?:in|near|around)\b.*|(?:find|search|explore)\s+.*\b(?:tutors?|coaching|centres?|centers?|institutes?|classes|schools?|colleges?)\b.*\b(?:in|near|around)\b.*|(?:list of|all)\s+.*|.*\b(?:rankings?|directory|find a location|locations|directions|privacy policy|terms of service)\b)$/i;

export function isCategorySearchPageTitle(name: string): boolean {
  return categoryPageTitle.test(name.replace(/\s+/g, " ").trim());
}

export function hideSearchPageLeads(leads: Lead[]): Lead[] {
  return leads.filter(
    (lead) => lead.source !== "web_search" || !isCategorySearchPageTitle(lead.name),
  );
}
