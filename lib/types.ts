export type LeadPriority = "hot" | "warm" | "cold";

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
  contactPageUrl: string | null;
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
  source: "openstreetmap" | "manual" | "directory";
  osmId?: string;
  score: number;
  priority: LeadPriority;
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

export interface DiscoverySearchResult {
  osmId: string;
  name: string;
  category: string;
  city: string;
  address: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  lat: number;
  lon: number;
}
