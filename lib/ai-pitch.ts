import { getMarsmentLinks, getOllamaConfig } from "./env";
import { WebsiteAudit } from "./types";

export interface PitchInput {
  businessName: string;
  category: string;
  city: string;
  website: string | null;
  suggestedService: string;
  audit: WebsiteAudit | null;
  tone?: "consultative" | "direct" | "friendly";
}

export async function generatePersonalizedPitch(input: PitchInput): Promise<{
  subject: string;
  body: string;
  source: "ollama" | "heuristic";
}> {
  const links = getMarsmentLinks();
  const ollama = getOllamaConfig();
  const issues = input.audit?.issues?.length
    ? input.audit.issues
    : input.website
    ? ["Missing conversion-focused enquiry flow"]
    : ["No official website found on public directories"];

  const bookingLine = links.booking
    ? `Book a quick 15-min call here: ${links.booking}`
    : "Reply to this email if you'd like a quick 15-minute walkthrough.";
  const portfolioLine = links.portfolio
    ? `Our work: ${links.portfolio}`
    : links.website
    ? `Visit us: ${links.website}`
    : "";
  const optOutLine = `\n---\nPrefer not to receive outreach from MarsMent? Opt out here: ${links.unsubscribe}`;

  // Try free local Ollama first
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    const prompt = `You are a helpful B2B web & marketing consultant at MarsMent.
Write a concise, non-spammy, personalized outreach email (max 140 words) for:
- Business: ${input.businessName} (${input.category}) in ${input.city}
- Website: ${input.website || "None"}
- Real audited issues: ${issues.join("; ")}
- Recommended service: ${input.suggestedService}
- Tone: ${input.tone || "consultative"}
${portfolioLine ? `- Portfolio link: ${portfolioLine}` : ""}
- Call to action: ${bookingLine}

Return ONLY JSON with keys "subject" and "body". Do not invent fake metrics or fake contact details.`;

    const res = await fetch(`${ollama.baseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: ollama.model,
        prompt,
        stream: false,
        format: "json",
      }),
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = (await res.json()) as { response?: string };
      if (data.response) {
        const parsed = JSON.parse(data.response) as {
          subject?: string;
          body?: string;
        };
        if (parsed.subject && parsed.body) {
          return {
            subject: parsed.subject.trim(),
            body: `${parsed.body.trim()}${optOutLine}`,
            source: "ollama",
          };
        }
      }
    }
  } catch {
    // Ollama offline or not installed — fall back to heuristic generator
  }

  // Zero-cost intelligent heuristic fallback
  const topIssues = issues.slice(0, 3);
  const issueBullets = topIssues.map((i) => `• ${i}`).join("\n");

  const subject = input.website
    ? `Quick website & enquiry audit for ${input.businessName} (${input.city})`
    : `Helping ${input.businessName} capture more ${input.city} enquiries online`;

  const opener =
    input.tone === "direct"
      ? `I ran a quick technical & conversion check on ${input.businessName}'s online presence in ${input.city}.`
      : `Hope you're having a great week! We were researching top ${input.category.toLowerCase()} in ${input.city} and reviewed ${input.businessName}'s online presence.`;

  const body = `Hi ${input.businessName} Team,

${opener}

Here are a few specific gaps we noticed that may be costing you local enquiries:
${issueBullets}

At MarsMent, we help ${input.category.toLowerCase()} turn local searches into booked enquiries with ${input.suggestedService.toLowerCase()}.

If it's helpful, I'd be happy to share a free 2-minute improvement checklist tailored for ${input.businessName}.

${bookingLine}${portfolioLine ? `\n${portfolioLine}` : ""}

Best regards,
MarsMent — Web • Development • Marketing${optOutLine}`;

  return {
    subject,
    body,
    source: "heuristic",
  };
}
