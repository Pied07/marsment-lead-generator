import { NextResponse } from "next/server";
import { sendDailyLeadNotification, sendOutreachEmail } from "@/lib/mailer";
import { readLeads, readOutreach, writeLeads, writeOutreach } from "@/lib/storage";
import { OutreachRecord } from "@/lib/types";

export async function GET() {
  try {
    const records = await readOutreach();
    return NextResponse.json({ records });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load outreach." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action: "queue" | "approve_and_send" | "mark_replied" | "send_digest";
      leadId?: string;
      outreachId?: string;
      channel?: "email" | "whatsapp" | "call";
      subject?: string;
      messageBody?: string;
      recipientEmail?: string;
    };

    if (body.action === "send_digest") {
      const leads = await readLeads();
      const result = await sendDailyLeadNotification(leads);
      return NextResponse.json(result);
    }

    const leads = await readLeads();
    const records = await readOutreach();

    if (body.action === "queue") {
      const lead = leads.find((l) => l.id === body.leadId);
      if (!lead) {
        return NextResponse.json({ error: "Lead not found." }, { status: 404 });
      }
      if (lead.optedOut) {
        return NextResponse.json(
          { error: "This lead has opted out of outreach." },
          { status: 400 }
        );
      }

      const record: OutreachRecord = {
        id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        leadId: lead.id,
        leadName: lead.name,
        recipientEmail: body.recipientEmail || lead.email,
        channel: body.channel || "email",
        subject: body.subject || lead.pitchSubject,
        body: body.messageBody || lead.pitchBody,
        status: "pending_approval",
        createdAt: new Date().toISOString(),
        sentAt: null,
      };
      records.unshift(record);
      await writeOutreach(records);
      return NextResponse.json({ record, records });
    }

    if (body.action === "approve_and_send") {
      let target = records.find((r) => r.id === body.outreachId);

      // Allow direct approve-and-send from lead
      if (!target && body.leadId) {
        const lead = leads.find((l) => l.id === body.leadId);
        if (!lead) {
          return NextResponse.json({ error: "Lead not found." }, { status: 404 });
        }
        target = {
          id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          leadId: lead.id,
          leadName: lead.name,
          recipientEmail: body.recipientEmail || lead.email,
          channel: body.channel || "email",
          subject: body.subject || lead.pitchSubject,
          body: body.messageBody || lead.pitchBody,
          status: "approved",
          createdAt: new Date().toISOString(),
          sentAt: null,
        };
        records.unshift(target);
      }

      if (!target) {
        return NextResponse.json(
          { error: "Outreach record not found." },
          { status: 404 }
        );
      }

      const leadIdx = leads.findIndex((l) => l.id === target!.leadId);
      if (leadIdx >= 0 && leads[leadIdx].optedOut) {
        return NextResponse.json(
          { error: "Cannot send: lead opted out." },
          { status: 400 }
        );
      }

      if (target.channel === "email") {
        if (!target.recipientEmail) {
          return NextResponse.json(
            {
              error:
                "No public email address available for this lead. Add a verified email or use WhatsApp/Call.",
            },
            { status: 400 }
          );
        }
        try {
          await sendOutreachEmail({
            to: target.recipientEmail,
            subject: target.subject,
            body: target.body,
          });
          target.status = "sent";
          target.sentAt = new Date().toISOString();
          target.errorMessage = undefined;
        } catch (err) {
          target.status = "failed";
          target.errorMessage =
            err instanceof Error ? err.message : "Failed to send email";
          await writeOutreach(records);
          return NextResponse.json(
            { error: target.errorMessage, record: target, records },
            { status: 400 }
          );
        }
      } else {
        target.status = "sent";
        target.sentAt = new Date().toISOString();
      }

      if (leadIdx >= 0 && leads[leadIdx].crmStage === "qualified") {
        leads[leadIdx].crmStage = "contacted";
        leads[leadIdx].updatedAt = new Date().toISOString();
        await writeLeads(leads);
      }

      await writeOutreach(records);
      return NextResponse.json({ record: target, records, leads });
    }

    if (body.action === "mark_replied") {
      const idx = records.findIndex((r) => r.id === body.outreachId);
      if (idx < 0) {
        return NextResponse.json(
          { error: "Outreach record not found." },
          { status: 404 }
        );
      }
      records[idx].status = "replied";
      const leadIdx = leads.findIndex((l) => l.id === records[idx].leadId);
      if (leadIdx >= 0) {
        leads[leadIdx].crmStage = "replied";
        leads[leadIdx].updatedAt = new Date().toISOString();
        await writeLeads(leads);
      }
      await writeOutreach(records);
      return NextResponse.json({ record: records[idx], records, leads });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Outreach action failed" },
      { status: 500 }
    );
  }
}
