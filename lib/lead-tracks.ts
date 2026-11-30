import type { Lead, ServiceTrack } from "./types";

// Score fields measure sales opportunity: higher means a larger need.
// Keep the primary assignment and also surface strong secondary opportunities.
export function leadBelongsToTrack(lead: Lead, track: ServiceTrack): boolean {
  if (lead.primaryTrack === track) return true;
  const secondaryScore = track === "website" ? lead.websiteScore : lead.marketingScore;
  return secondaryScore >= 50;
}
