import nodemailer from "nodemailer";
import { getSmtpConfig } from "./env";
import { Lead } from "./types";

function createTransporter() {
  const smtp = getSmtpConfig();
  if (!smtp.configured) {
    throw new Error(
      "SMTP email is not configured yet. Add SMTP_USER and SMTP_APP_PASSWORD in .env.local."
    );
  }

  return nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });
}

export async function sendOutreachEmail(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<{ messageId: string }> {
  const smtp = getSmtpConfig();
  const transporter = createTransporter();

  const info = await transporter.sendMail({
    from: `"${smtp.fromName}" <${smtp.user}>`,
    to: params.to,
    subject: params.subject,
    text: params.body,
  });

  return { messageId: info.messageId };
}

export async function sendDailyLeadNotification(leads: Lead[]): Promise<{
  sent: boolean;
  reason?: string;
  messageId?: string;
}> {
  const smtp = getSmtpConfig();
  if (!smtp.configured || !smtp.notificationEmail) {
    return {
      sent: false,
      reason:
        "Add SMTP_USER, SMTP_APP_PASSWORD, and NOTIFICATION_EMAIL in .env.local to enable email notifications.",
    };
  }

  const hotLeads = leads.filter((l) => l.priority === "hot");
  const warmLeads = leads.filter((l) => l.priority === "warm");

  const topList = [...hotLeads, ...warmLeads]
    .slice(0, 10)
    .map(
      (l, idx) =>
        `${idx + 1}. ${l.name} (${l.city}) — Score: ${l.score}/100 [${l.priority.toUpperCase()}]\n   Service: ${l.suggestedService}\n   Contact: ${l.email || l.phone || "No public email/phone listed"}`
    )
    .join("\n\n");

  const transporter = createTransporter();
  const info = await transporter.sendMail({
    from: `"${smtp.fromName}" <${smtp.user}>`,
    to: smtp.notificationEmail,
    subject: `[MarsMent Lead Generator] ${hotLeads.length} Hot & ${warmLeads.length} Warm Leads Ready`,
    text: `MarsMent Lead Intelligence Summary\n\nHot Leads (80-100): ${hotLeads.length}\nWarm Leads (50-79): ${warmLeads.length}\nTotal Saved Leads: ${leads.length}\n\nTop Priority Prospects:\n\n${topList || "No qualified leads yet."}\n\nOpen your MarsMent Lead Generator dashboard to review & approve outreach.`,
  });

  return { sent: true, messageId: info.messageId };
}
