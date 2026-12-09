"use client";

import { ChangeEvent, useMemo, useRef, useState } from "react";
import type { MeetingKind, MeetingRecord, MeetingStatus, MeetingTrack } from "@/lib/types";
import { parseCsv } from "@/lib/csv";
import { CalendarDays, Check, Clock3, Download, ExternalLink, MapPin, Pencil, Phone, Plus, Trash2, Upload, Users, X } from "lucide-react";

interface Props { meetings: MeetingRecord[]; initialTrack: MeetingTrack; onMeetingsUpdated: (items: MeetingRecord[]) => void; onClientsUpdated: (items: import("@/lib/types").ClientRecord[]) => void; }
const emptyForm = (track: MeetingTrack) => ({ name: "", mapsLink: "", phone: "", date: "", time: "", kind: "call" as MeetingKind, track, notes: "" });
const kinds: { id: MeetingKind; label: string }[] = [{ id: "call", label: "Call meeting" }, { id: "face_to_face", label: "Face to face" }, { id: "video_call", label: "Video call" }];

export function MeetingsSection({ meetings, initialTrack, onMeetingsUpdated, onClientsUpdated }: Props) {
  const track = initialTrack;
  const [form, setForm] = useState(emptyForm(initialTrack));
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const list = useMemo(() => meetings.filter((m) => m.track === track).slice().sort((a, b) => {
    const aTime = new Date(`${a.date}T${a.time}`).getTime(); const bTime = new Date(`${b.date}T${b.time}`).getTime();
    const aScheduled = a.status === "scheduled"; const bScheduled = b.status === "scheduled";
    return aScheduled !== bScheduled ? (aScheduled ? -1 : 1) : aTime - bTime;
  }), [meetings, track]);

  function beginEdit(meeting: MeetingRecord) {
    setEditing(meeting.id);
    setForm({ name: meeting.name, mapsLink: meeting.mapsLink, phone: meeting.phone || "", date: meeting.date, time: meeting.time, kind: meeting.kind, track: meeting.track, notes: meeting.notes || "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function resetForm() { setEditing(null); setForm(emptyForm(track)); }

  async function saveMeeting(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setMessage("");
    try {
      const prior = meetings.find((m) => m.id === editing);
      const response = await fetch("/api/meetings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, id: editing || undefined, status: prior?.status || "scheduled", createdAt: prior?.createdAt }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not save meeting.");
      onMeetingsUpdated(data.meetings); setMessage(editing ? "Meeting updated." : "Meeting added."); resetForm();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save meeting."); }
    finally { setSaving(false); }
  }

  async function updateStatus(meeting: MeetingRecord, status: MeetingStatus) {
    const response = await fetch("/api/meetings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...meeting, status }) });
    const data = await response.json(); if (!response.ok) { setMessage(data.error || "Could not update meeting."); return; }
    onMeetingsUpdated(data.meetings);
  }

  async function convert(meeting: MeetingRecord) {
    const response = await fetch("/api/meetings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ convertId: meeting.id }) });
    const data = await response.json(); if (!response.ok) { setMessage(data.error || "Could not convert meeting."); return; }
    onMeetingsUpdated(data.meetings); onClientsUpdated(data.clients); setMessage(`${meeting.name} moved to Converted Clients.`);
  }

  async function remove(meeting: MeetingRecord) {
    if (!window.confirm(`Delete the meeting with ${meeting.name}?`)) return;
    const response = await fetch(`/api/meetings?id=${encodeURIComponent(meeting.id)}`, { method: "DELETE" });
    const data = await response.json(); if (response.ok) onMeetingsUpdated(data.meetings); else setMessage(data.error || "Could not delete meeting.");
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(list, null, 2)], { type: "application/json" }); const href = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = href; a.download = `marsment-meetings-${track}.json`; a.click(); URL.revokeObjectURL(href);
  }
  function downloadSampleCsv() {
    const sample = [
      "name,mapsLink,phone,date,time,kind,track,notes,status",
      'Sample Coaching Centre,https://maps.google.com/?q=Sample+Coaching+Durgapur,9876543210,2026-12-15,14:30,face_to_face,website_software,"Discuss website redesign, enquiry form, and budget.",scheduled',
    ].join("\r\n");
    const href = URL.createObjectURL(new Blob([sample], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = href; a.download = "marsment-meetings-sample.csv"; a.click(); URL.revokeObjectURL(href);
  }
  async function importData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      const content = await file.text();
      const parsed = file.name.toLowerCase().endsWith(".csv")
        ? parseCsv(content).map((row, index) => {
            const now = new Date().toISOString();
            const validKinds: MeetingKind[] = ["call", "face_to_face", "video_call"];
            const validStatuses: MeetingStatus[] = ["scheduled", "completed", "converted", "cancelled"];
            return {
              id: `meeting-import-${Date.now()}-${index}`, name: row.name || "", mapsLink: row.mapsLink || "", phone: row.phone || null,
              date: row.date || "", time: row.time || "", kind: validKinds.includes(row.kind as MeetingKind) ? row.kind as MeetingKind : "call",
              track: (row.track === "digital_marketing" ? "digital_marketing" : "website_software") as MeetingTrack,
              notes: row.notes || "", status: validStatuses.includes(row.status as MeetingStatus) ? row.status as MeetingStatus : "scheduled",
              createdAt: now, updatedAt: now,
            } satisfies MeetingRecord;
          })
        : JSON.parse(content);
      if (!Array.isArray(parsed)) throw new Error("Choose a CSV file or a JSON file containing a meetings array.");
      const response = await fetch("/api/meetings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ meetings: parsed }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Import failed.");
      onMeetingsUpdated(data.meetings); setMessage(`Imported ${data.importedCount} meetings.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Import failed."); }
    finally { event.target.value = ""; }
  }

  const inputClass = "w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none";
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold text-white">Meeting Organizer</h2><p className="mt-1 text-sm text-zinc-400">Schedule prospect meetings, keep notes, and convert closed deals into clients.</p></div><div className="flex flex-wrap gap-2"><button onClick={exportData} className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-800"><Download className="h-3.5 w-3.5"/>Export JSON</button><button onClick={downloadSampleCsv} className="inline-flex items-center gap-2 rounded-lg border border-sky-800 bg-sky-950/40 px-3 py-2 text-xs text-sky-200 hover:bg-sky-900/50"><Download className="h-3.5 w-3.5"/>Sample CSV</button><button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-800"><Upload className="h-3.5 w-3.5"/>Import CSV / JSON</button><input ref={fileRef} type="file" accept="text/csv,.csv,application/json,.json" onChange={importData} className="hidden"/></div></div>
    <form onSubmit={saveMeeting} className="rounded-xl border border-zinc-800 bg-[#0e1320] p-4 space-y-3"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-white">{editing ? "Edit meeting" : "Add a meeting"}</h3>{editing && <button type="button" onClick={resetForm} className="text-zinc-400 hover:text-white"><X className="h-4 w-4"/></button>}</div><div className="grid gap-3 md:grid-cols-2"><input required className={inputClass} placeholder="Business / contact name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/><input required type="url" className={inputClass} placeholder="Google Maps link" value={form.mapsLink} onChange={e=>setForm({...form,mapsLink:e.target.value})}/><input type="tel" className={inputClass} placeholder="Phone (optional)" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/><select className={inputClass} value={form.kind} onChange={e=>setForm({...form,kind:e.target.value as MeetingKind})}>{kinds.map(k=><option key={k.id} value={k.id}>{k.label}</option>)}</select><input required type="date" className={inputClass} value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/><input required type="time" className={inputClass} value={form.time} onChange={e=>setForm({...form,time:e.target.value})}/></div><textarea rows={2} className={inputClass} placeholder="Notes or meeting description (optional)" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/><div className="flex flex-wrap items-center gap-3"><button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50"><Plus className="h-4 w-4"/>{saving ? "Saving..." : editing ? "Save changes" : "Add meeting"}</button>{message && <span role="status" className="text-xs text-zinc-300">{message}</span>}</div></form>
    <div className="space-y-3">{list.map(meeting=><article key={meeting.id} className="rounded-xl border border-zinc-800 bg-[#0e1320] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="space-y-2"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-white">{meeting.name}</h3><span className={`rounded-full border px-2 py-0.5 text-[10px] uppercase ${meeting.status === "converted" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : meeting.status === "scheduled" ? "border-blue-500/40 bg-blue-500/10 text-blue-300" : "border-zinc-700 bg-zinc-800 text-zinc-400"}`}>{meeting.status === "converted" ? "Client" : meeting.status}</span></div><div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400"><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-orange-400"/>{new Date(`${meeting.date}T${meeting.time}`).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}</span><span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5"/>{kinds.find(k=>k.id===meeting.kind)?.label}</span>{meeting.phone && <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5"/>{meeting.phone}</span>}</div>{meeting.notes && <p className="max-w-3xl whitespace-pre-wrap text-sm text-zinc-300">{meeting.notes}</p>}<a target="_blank" rel="noreferrer" href={meeting.mapsLink} className="inline-flex items-center gap-1.5 text-xs text-sky-300 hover:text-sky-200"><MapPin className="h-3.5 w-3.5"/>Google Maps<ExternalLink className="h-3 w-3"/></a></div><div className="flex flex-wrap items-center gap-1.5"><button title="Edit" onClick={()=>beginEdit(meeting)} className="rounded-lg border border-zinc-700 p-2 text-zinc-300 hover:bg-zinc-800"><Pencil className="h-3.5 w-3.5"/></button>{meeting.status !== "completed" && meeting.status !== "converted" && <button onClick={()=>void updateStatus(meeting,"completed")} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-2.5 py-2 text-xs text-zinc-200 hover:bg-zinc-800"><Check className="h-3.5 w-3.5"/>Done</button>}{meeting.status !== "converted" && <button onClick={()=>void convert(meeting)} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/60 bg-emerald-900/20 px-2.5 py-2 text-xs text-emerald-300 hover:bg-emerald-900/40"><Users className="h-3.5 w-3.5"/>Move to clients</button>}<button title="Delete" onClick={()=>void remove(meeting)} className="rounded-lg border border-zinc-700 p-2 text-zinc-400 hover:border-red-700 hover:text-red-300"><Trash2 className="h-3.5 w-3.5"/></button></div></div></article>)}{list.length===0&&<div className="rounded-xl border border-dashed border-zinc-800 p-10 text-center text-sm text-zinc-500">No meetings in this category yet. Add one above.</div>}</div>
  </div>;
}
