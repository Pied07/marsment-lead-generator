export type LeadPriority = "hot" | "warm" | "cold";

export type LeadStatus =
  | "New"
  | "Contacted"
  | "Didn't Connect"
  | "Possibly a Lead"
  | "Potential Client"
  | "Not Interested"
  | "Converted"
  | "Opted Out";

export type ServiceTrack = "website" | "digital_marketing";

export type CrmStage =
  | "new"
  | "qualified"
  | "contacted"
  | "replied"
  | "meeting"
  | "converted"
  | "opted_out";

export interface ScoreBreakdown {
  noWebsite: number; // +25
  outdatedWebsite: number; // +20
  noEnquiryForm: number; // +15
  poorMobile: number; // +15
  weakSeo: number; // +10
  activeBusiness: number; // +10
  contactAvailable: number; // +5
}

export interface DigitalMarketingAudit {
  seoScore: number; // 0-100 (higher = better SEO; low means needs SEO)
  geoScore: number; // 0-100 (LocalBusiness schema, city in title/H1, address signals)
  gmbScore: number; // 0-100 (Google Maps/GMB link, public phone/hours/social proof)
  hasOgTags: boolean;
  hasCanonical: boolean;
  hasLocalSchema: boolean;
  hasGoogleMapsLink: boolean;
  hasSocialLinks: boolean;
  cityMentionedOnSite: boolean;
  marketingIssues: string[];
}

export interface WebsiteAudit {
  url: string;
  reachable: boolean;
  statusCode: number | null;
  hasSsl: boolean;
  loadTimeMs: number | null;
  mobileResponsive: boolean;
  hasEnquiryForm: boolean;
  hasTitle: boolean;
  titleText: string | null;
  hasMetaDescription: boolean;
  hasH1: boolean;
  designQuality: "none" | "outdated" | "average" | "modern";
  issues: string[];
  extractedEmails: string[];
  extractedPhones: string[];
  extractedAddress?: string | null;
  contactPageUrl: string | null;
  marketing?: DigitalMarketingAudit;
  auditedAt: string;
}

export interface Lead {
  id: string;
  name: string;
  category: string;
  city: string;
  address: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  mapsUrl?: string;
  sourceSnippet?: string;
  source: "openstreetmap" | "manual" | "directory" | "google_search" | "web_search";
  osmId?: string;
  score: number;
  websiteScore: number; // 0-100 need for website dev/redesign
  marketingScore: number; // 0-100 need for SEO / GEO / GMB marketing
  primaryTrack: ServiceTrack;
  priority: LeadPriority;
  leadStatus: LeadStatus;
  scoreBreakdown: ScoreBreakdown;
  suggestedService: string;
  audit: WebsiteAudit | null;
  pitchSubject: string;
  pitchBody: string;
  pitchSource: "ollama" | "heuristic";
  crmStage: CrmStage;
  dealValue: number;
  notes: string;
  followUpDate: string | null;
  optedOut: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OutreachRecord {
  id: string;
  leadId: string;
  leadName: string;
  recipientEmail: string | null;
  channel: "email" | "whatsapp" | "call";
  subject: string;
  body: string;
  status: "pending_approval" | "approved" | "sent" | "replied" | "failed";
  errorMessage?: string;
  createdAt: string;
  sentAt: string | null;
}

export type MeetingTrack = "website_software" | "digital_marketing";
export type MeetingKind = "call" | "face_to_face" | "video_call";
export type MeetingStatus = "scheduled" | "completed" | "converted" | "cancelled";

export interface MeetingRecord {
  id: string;
  name: string;
  mapsLink: string;
  address?: string;
  phone: string | null;
  date: string;
  time: string;
  kind: MeetingKind;
  track: MeetingTrack;
  notes: string;
  status: MeetingStatus;
  clientId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClientRecord {
  id: string;
  name: string;
  mapsLink: string;
  phone: string | null;
  track: MeetingTrack;
  notes: string;
  meetingId: string;
  convertedAt: string;
  updatedAt: string;
}

export interface DiscoverySearchResult {
  osmId: string;
  name: string;
  category: string;
  city: string;
  address: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  mapsUrl?: string;
  sourceSnippet?: string;
  lat?: number;
  lon?: number;
}
