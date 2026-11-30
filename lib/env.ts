export function getMarsmentLinks() {
  return {
    website: process.env.NEXT_PUBLIC_MARSMENT_WEBSITE || "",
    portfolio: process.env.NEXT_PUBLIC_MARSMENT_PORTFOLIO_URL || "",
    booking: process.env.NEXT_PUBLIC_MARSMENT_BOOKING_LINK || "",
    linkedin: process.env.NEXT_PUBLIC_MARSMENT_LINKEDIN_URL || "",
    whatsapp: process.env.NEXT_PUBLIC_MARSMENT_WHATSAPP_LINK || "",
    unsubscribe:
      process.env.NEXT_PUBLIC_UNSUBSCRIBE_URL ||
      "http://localhost:3000/api/outreach/opt-out",
  };
}

export function getSmtpConfig() {
  return {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_APP_PASSWORD || "",
    notificationEmail: process.env.NOTIFICATION_EMAIL || "",
    fromName: process.env.EMAIL_FROM_NAME || "MarsMent Lead Intelligence",
    configured: Boolean(
      process.env.SMTP_USER?.trim() && process.env.SMTP_APP_PASSWORD?.trim()
    ),
  };
}

export function getOllamaConfig() {
  return {
    baseUrl: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
    model: process.env.OLLAMA_MODEL || "llama3.2",
  };
}

export function getN8nConfig() {
  return {
    webhookUrl: process.env.N8N_WEBHOOK_URL || "",
    secret: process.env.N8N_API_SECRET || "marsment-local-secret",
  };
}
