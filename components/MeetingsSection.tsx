"use client";

import { ChangeEvent, useMemo, useRef, useState } from "react";
import type { MeetingKind, MeetingRecord, MeetingStatus, MeetingTrack } from "@/lib/types";
import { parseCsv } from "@/lib/csv";
import { MeetingDatePicker, MeetingTimePicker } from "@/components/MeetingDateTimePicker";
import { Check, Download, ExternalLink, MapPin, Pencil, Plus, Settings, Trash2, Upload, Users, X } from "lucide-react";

interface Props { meetings: MeetingRecord[]; initialTrack: MeetingTrack; onMeetingsUpdated: (items: MeetingRecord[]) => void; onClientsUpdated: (items: import("@/lib/types").ClientRecord[]) => void; }
const emptyForm = (track: MeetingTrack) => ({ name: "", mapsLink: "", address: "", phone: "", date: "", time: "", kind: "call" as MeetingKind, track, notes: "" });
const kinds: { id: MeetingKind; label: string }[] = [{ id: "call", label: "Call meeting" }, { id: "face_to_face", label: "Face to face" }, { id: "video_call", label: "Video call" }];
const formatMeetingTime = (time: string) => time
  ? new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(`2000-01-01T${time}:00`))
  : "Not set";

function MeetingActions({ meeting, onEdit, onDone, onConvert, onDelete }: {
  meeting: MeetingRecord;
  onEdit: () => void;
  onDone: () => void;
  onConvert: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuItem = "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800";
  return <div className="relative inline-block">
    <button type="button" aria-label={`Meeting actions for ${meeting.name}`} aria-expanded={open} onClick={() => setOpen(!open)} className="rounded-lg border border-zinc-700 p-2 text-zinc-300 hover:bg-zinc-800"><Settings className="h-4 w-4"/></button>
    {open && <><button type="button" aria-label="Close actions menu" className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)}/><div role="menu" className="absolute right-0 top-full z-30 mt-1 min-w-36 rounded-lg border border-zinc-700 bg-[#111725] p-1 shadow-xl shadow-black/40">
      <button type="button" role="menuitem" className={menuItem} onClick={() => { setOpen(false); onEdit(); }}><Pencil className="h-3.5 w-3.5"/>Edit</button>
      {meeting.status !== "completed" && meeting.status !== "converted" && <button type="button" role="menuitem" className={menuItem} onClick={() => { setOpen(false); onDone(); }}><Check className="h-3.5 w-3.5"/>Done</button>}
      {meeting.status !== "converted" && <button type="button" role="menuitem" className={menuItem} onClick={() => { setOpen(false); onConvert(); }}><Users className="h-3.5 w-3.5"/>Convert to client</button>}
      <button type="button" role="menuitem" className={`${menuItem} text-red-300 hover:bg-red-950/40`} onClick={() => { setOpen(false); onDelete(); }}><Trash2 className="h-3.5 w-3.5"/>Delete</button>
    </div></>}
  </div>;
}

export function MeetingsSection({ meetings, initialTrack, onMeetingsUpdated, onClientsUpdated }: Props) {
  const track = initialTrack;
  const [form, setForm] = useState(emptyForm(initialTrack));
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [todayOnly, setTodayOnly] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const otherTrackCount = meetings.filter((meeting) => meeting.track !== track).length;
  const list = useMemo(() => meetings.filter((m) => m.track === track).filter((m) => {
    const term = search.trim().toLowerCase();
    return (!term || [m.name, m.phone || "", m.address || "", m.notes || "", m.mapsLink].some((v) => v.toLowerCase().includes(term))) && (!todayOnly || m.date === new Date().toLocaleDateString("en-CA")) && (!fromDate || m.date >= fromDate) && (!toDate || m.date <= toDate) && (!statusFilter || m.status === statusFilter);
  }).slice().sort((a, b) => {
    const aTime = new Date(`${a.date}T${a.time || "00:00"}`).getTime(); const bTime = new Date(`${b.date}T${b.time || "00:00"}`).getTime();
    const aScheduled = a.status === "scheduled"; const bScheduled = b.status === "scheduled";
    return aScheduled !== bScheduled ? (aScheduled ? -1 : 1) : aTime - bTime;
  }), [meetings, track, search, fromDate, toDate, statusFilter, todayOnly]);

  function beginEdit(meeting: MeetingRecord) {
    setEditing(meeting.id);
    setForm({ name: meeting.name, mapsLink: meeting.mapsLink, address: meeting.address || "", phone: meeting.phone || "", date: meeting.date, time: meeting.time, kind: meeting.kind, track: meeting.track, notes: meeting.notes || "" });
    setModalOpen(true);
  }
  function resetForm() { setEditing(null); setForm(emptyForm(track)); setModalOpen(false); }

  async function saveMeeting(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    if (!form.date) { setMessage("Choose a meeting date first."); return; }
    setSaving(true);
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
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold text-white">Meeting Organizer</h2><p className="mt-1 text-sm text-zinc-400">Schedule prospect meetings, keep notes, and convert closed deals into clients.</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>{setEditing(null);setForm(emptyForm(track));setModalOpen(true);}} className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-500"><Plus className="h-3.5 w-3.5"/>Add meetings</button><a href={`/api/meetings/export?track=${track}`} className="inline-flex items-center gap-2 rounded-lg border border-emerald-800 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-900/50"><Download className="h-3.5 w-3.5"/>Export XLSX</a><button onClick={downloadSampleCsv} className="inline-flex items-center gap-2 rounded-lg border border-sky-800 bg-sky-950/40 px-3 py-2 text-xs text-sky-200 hover:bg-sky-900/50"><Download className="h-3.5 w-3.5"/>Sample CSV</button><button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-800"><Upload className="h-3.5 w-3.5"/>Import CSV / JSON</button><input ref={fileRef} type="file" accept="text/csv,.csv,application/json,.json" onChange={importData} className="hidden"/></div></div>
    <div className="grid gap-2 rounded-xl border border-zinc-800 bg-[#0e1320] p-3 sm:grid-cols-2 xl:grid-cols-5"><input aria-label="Search meetings" className={inputClass} placeholder="Search name, phone, address, notes..." value={search} onChange={e=>setSearch(e.target.value)}/><input aria-label="From date" type="date" className={inputClass} value={fromDate} onChange={e=>setFromDate(e.target.value)}/><input aria-label="To date" type="date" className={inputClass} value={toDate} onChange={e=>setToDate(e.target.value)}/><select aria-label="Filter by status" className={inputClass} value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">All statuses</option>{["scheduled","completed","converted","cancelled"].map(s=><option key={s} value={s}>{s}</option>)}</select><button type="button" onClick={()=>{setTodayOnly(!todayOnly);setFromDate("");setToDate("");}} className={`rounded-lg border px-3 py-2 text-sm ${todayOnly?"border-orange-500 bg-orange-500/15 text-orange-300":"border-zinc-700 text-zinc-300 hover:bg-zinc-800"}`}>{todayOnly?"Showing today":"Today"}</button></div>
    {message && !modalOpen && <p role="status" className="text-xs text-zinc-300">{message}</p>}
    {modalOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={editing?"Edit meeting":"Add meeting"} onMouseDown={e=>{if(e.target===e.currentTarget)resetForm();}}><form onSubmit={saveMeeting} className="my-auto max-h-[94vh] w-full max-w-2xl space-y-3 overflow-y-auto rounded-xl border border-zinc-700 bg-[#0e1320] p-4 sm:p-6"><div className="flex items-center justify-between"><h3 className="text-base font-semibold text-white">{editing ? "Edit meeting" : "Add a meeting"}</h3><button type="button" onClick={resetForm} aria-label="Close" className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"><X className="h-4 w-4"/></button></div><p className="rounded-lg border border-blue-900/70 bg-blue-950/30 px-3 py-2 text-xs text-blue-200">A 2-hour buffer is kept between meetings. Meetings less than 2 hours apart are blocked.</p><div className="grid gap-3 sm:grid-cols-2"><input required className={inputClass} placeholder="Business / contact name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/><input required type="url" className={inputClass} placeholder="Google Maps link" value={form.mapsLink} onChange={e=>setForm({...form,mapsLink:e.target.value})}/><input className={`${inputClass} sm:col-span-2`} placeholder="Address (optional)" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/><input type="tel" className={inputClass} placeholder="Phone (optional)" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/><select className={inputClass} value={form.kind} onChange={e=>setForm({...form,kind:e.target.value as MeetingKind})}>{kinds.map(k=><option key={k.id} value={k.id}>{k.label}</option>)}</select><MeetingDatePicker value={form.date} onChange={(date)=>setForm({...form,date})}/><MeetingTimePicker value={form.time} onChange={(time)=>setForm({...form,time})}/></div><textarea rows={3} className={inputClass} placeholder="Notes or meeting description (optional)" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/><div className="flex flex-wrap items-center gap-3"><button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50"><Plus className="h-4 w-4"/>{saving ? "Saving..." : editing ? "Save changes" : "Add meeting"}</button>{message && <span role="status" className="text-xs text-zinc-300">{message}</span>}</div></form></div>}
    <div className="max-h-[calc(100vh-19rem)] space-y-3 overflow-y-auto overscroll-contain pr-1 lg:hidden">
      {list.map((meeting) => <article key={meeting.id} className="rounded-xl border border-zinc-800 bg-[#0e1320] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><h3 className="break-words font-semibold text-white">{meeting.name}</h3>{meeting.address && <p className="mt-1 break-words text-xs text-zinc-400">{meeting.address}</p>}<a target="_blank" rel="noreferrer" href={meeting.mapsLink} className="mt-1 inline-flex items-center gap-1 text-xs text-sky-300"><MapPin className="h-3 w-3"/>Google Maps<ExternalLink className="h-3 w-3"/></a></div>
          <span className={`shrink-0 rounded-full border px-2 py-1 text-[10px] uppercase ${meeting.status === "converted" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : meeting.status === "scheduled" ? "border-blue-500/40 bg-blue-500/10 text-blue-300" : "border-zinc-700 bg-zinc-800 text-zinc-400"}`}>{meeting.status === "converted" ? "Client" : meeting.status}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          <div><span className="text-zinc-500">Date</span><p className="mt-0.5 text-zinc-200">{new Date(`${meeting.date}T00:00:00`).toLocaleDateString("en-IN", { dateStyle: "medium" })}</p></div>
          <div><span className="text-zinc-500">Time</span><p className="mt-0.5 text-zinc-200">{formatMeetingTime(meeting.time)}</p></div>
          <div><span className="text-zinc-500">Meeting</span><p className="mt-0.5 text-zinc-200">{kinds.find((kind) => kind.id === meeting.kind)?.label || meeting.kind}</p></div>
          <div><span className="text-zinc-500">Phone</span><p className="mt-0.5 break-all text-zinc-300">{meeting.phone || "—"}</p></div>
        </div>
        {meeting.notes && <p className="mt-3 whitespace-pre-wrap break-words text-xs text-zinc-400">{meeting.notes}</p>}
        <div className="mt-4 flex items-center justify-end border-t border-zinc-800 pt-3"><MeetingActions meeting={meeting} onEdit={() => beginEdit(meeting)} onDone={() => void updateStatus(meeting, "completed")} onConvert={() => void convert(meeting)} onDelete={() => void remove(meeting)}/></div>
      </article>)}
      {list.length === 0 && <div className="rounded-xl border border-zinc-800 bg-[#0e1320] px-4 py-10 text-center text-sm text-zinc-500">No meetings saved under {track === "website_software" ? "Website / Software" : "Digital Marketing"}.{otherTrackCount > 0 && <span className="mt-1 block text-zinc-400">There {otherTrackCount === 1 ? "is" : "are"} {otherTrackCount} meeting{otherTrackCount === 1 ? "" : "s"} in the other subtab.</span>}</div>}
    </div>
    <div className="hidden max-h-[calc(100vh-20rem)] overflow-auto overscroll-contain rounded-xl border border-zinc-800 bg-[#0e1320] lg:block">
      <table className="w-full min-w-[980px] text-left text-sm">
        <thead className="sticky top-0 z-10 border-b border-zinc-800 bg-[#111725] text-[11px] uppercase tracking-wide text-zinc-500">
          <tr><th className="px-4 py-3">Business</th><th className="px-4 py-3">Address</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Time</th><th className="px-4 py-3">Meeting</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Notes</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr>
        </thead>
        <tbody className="divide-y divide-zinc-800/80">
          {list.map((meeting) => <tr key={meeting.id} className="align-top hover:bg-zinc-900/30">
            <td className="px-4 py-3"><div className="font-medium text-white">{meeting.name}</div><a target="_blank" rel="noreferrer" href={meeting.mapsLink} className="mt-1 inline-flex items-center gap-1 text-xs text-sky-300 hover:text-sky-200"><MapPin className="h-3 w-3"/>Google Maps<ExternalLink className="h-3 w-3"/></a></td>
            <td className="max-w-[240px] px-4 py-3 text-xs text-zinc-400">{meeting.address || "—"}</td>
            <td className="whitespace-nowrap px-4 py-3 text-zinc-300">{new Date(`${meeting.date}T00:00:00`).toLocaleDateString("en-IN", { dateStyle: "medium" })}</td>
            <td className="whitespace-nowrap px-4 py-3 text-zinc-300">{meeting.time ? formatMeetingTime(meeting.time) : <span className="text-zinc-600">Not set</span>}</td>
            <td className="whitespace-nowrap px-4 py-3 text-zinc-300">{kinds.find((kind) => kind.id === meeting.kind)?.label || meeting.kind}</td>
            <td className="whitespace-nowrap px-4 py-3 text-zinc-400">{meeting.phone || "—"}</td>
            <td className="max-w-[240px] px-4 py-3 text-xs text-zinc-400"><span className="line-clamp-3 whitespace-pre-wrap">{meeting.notes || "—"}</span></td>
            <td className="px-4 py-3"><span className={`rounded-full border px-2 py-1 text-[10px] uppercase ${meeting.status === "converted" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : meeting.status === "scheduled" ? "border-blue-500/40 bg-blue-500/10 text-blue-300" : "border-zinc-700 bg-zinc-800 text-zinc-400"}`}>{meeting.status === "converted" ? "Client" : meeting.status}</span></td>
            <td className="px-4 py-3"><MeetingActions meeting={meeting} onEdit={() => beginEdit(meeting)} onDone={() => void updateStatus(meeting, "completed")} onConvert={() => void convert(meeting)} onDelete={() => void remove(meeting)}/></td>
          </tr>)}
          {list.length === 0 && <tr><td colSpan={9} className="px-4 py-12 text-center text-sm text-zinc-500">No meetings saved under {track === "website_software" ? "Website / Software" : "Digital Marketing"}.{otherTrackCount > 0 && <span className="mt-1 block text-zinc-400">There {otherTrackCount === 1 ? "is" : "are"} {otherTrackCount} meeting{otherTrackCount === 1 ? "" : "s"} in the other subtab.</span>}</td></tr>}
        </tbody>
      </table>
    </div>
  </div>;
}
