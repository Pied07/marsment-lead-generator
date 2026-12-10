"use client";

import { ChangeEvent, useRef, useState } from "react";
import type { ClientRecord } from "@/lib/types";
import type { MeetingTrack } from "@/lib/types";
import { parseCsv, stringifyCsv } from "@/lib/csv";
import { Download, ExternalLink, MapPin, Pencil, Phone, Trash2, Upload } from "lucide-react";

export function ClientsSection({ clients, onClientsUpdated }: { clients: ClientRecord[]; onClientsUpdated: (items: ClientRecord[]) => void }) {
  const [editing, setEditing] = useState<ClientRecord | null>(null);
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  async function save() {
    if (!editing) return;
    const response = await fetch("/api/clients", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(editing) });
    const data = await response.json(); if (!response.ok) { setMessage(data.error || "Could not save client."); return; }
    onClientsUpdated(data.clients); setEditing(null); setMessage("Client updated.");
  }
  async function remove(client: ClientRecord) {
    if (!window.confirm(`Delete ${client.name} from Converted Clients?`)) return;
    const response = await fetch(`/api/clients?id=${encodeURIComponent(client.id)}`, { method: "DELETE" });
    const data = await response.json(); if (response.ok) onClientsUpdated(data.clients); else setMessage(data.error || "Could not delete client.");
  }
  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(clients, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "marsment-clients.json"; anchor.click(); URL.revokeObjectURL(url);
  }
  function exportCsv() {
    const headers = ["name", "mapsLink", "phone", "track", "notes", "meetingId", "convertedAt"];
    const rows = clients.map((client) => headers.map((header) => client[header as keyof ClientRecord] as string | null | undefined));
    const url = URL.createObjectURL(new Blob([stringifyCsv(headers, rows)], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "marsment-clients.csv"; anchor.click(); URL.revokeObjectURL(url);
  }
  function downloadSampleCsv() {
    const sample = [
      "name,mapsLink,phone,track,notes",
      'Sample Client,https://maps.google.com/?q=Sample+Client+Durgapur,9876543210,website_software,"Converted after the website proposal meeting."',
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([sample], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "marsment-clients-sample.csv"; anchor.click(); URL.revokeObjectURL(url);
  }
  async function importData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      const content = await file.text();
      const parsed = file.name.toLowerCase().endsWith(".csv")
        ? parseCsv(content).map((row, index) => {
            const now = new Date().toISOString(); const id = `client-import-${Date.now()}-${index}`;
            return { id, name: row.name || "", mapsLink: row.mapsLink || "", phone: row.phone || null, track: (row.track === "digital_marketing" ? "digital_marketing" : "website_software") as MeetingTrack, notes: row.notes || "", meetingId: row.meetingId || id, convertedAt: row.convertedAt || now, updatedAt: now } satisfies ClientRecord;
          })
        : JSON.parse(content);
      if (!Array.isArray(parsed)) throw new Error("Choose a CSV file or a JSON file containing a clients array.");
      const response = await fetch("/api/clients", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clients: parsed }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Import failed.");
      onClientsUpdated(data.clients); setMessage(`Imported ${data.importedCount} clients.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Import failed."); }
    finally { event.target.value = ""; }
  }
  const inputClass = "rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm text-zinc-100 focus:border-orange-500 focus:outline-none";
  return <div className="space-y-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold text-white">Converted Clients</h2><p className="mt-1 text-sm text-zinc-400">Deals you closed from your meeting pipeline.</p></div><div className="flex flex-wrap gap-2"><button onClick={exportCsv} className="inline-flex items-center gap-2 rounded-lg border border-emerald-800 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-900/50"><Download className="h-3.5 w-3.5"/>Export CSV for Sheets</button><button onClick={exportData} className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-800"><Download className="h-3.5 w-3.5"/>Export JSON</button><button onClick={downloadSampleCsv} className="inline-flex items-center gap-2 rounded-lg border border-sky-800 bg-sky-950/40 px-3 py-2 text-xs text-sky-200 hover:bg-sky-900/50"><Download className="h-3.5 w-3.5"/>Sample CSV</button><button onClick={()=>fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-800"><Upload className="h-3.5 w-3.5"/>Import CSV / JSON</button><input ref={fileRef} type="file" accept="text/csv,.csv,application/json,.json" onChange={importData} className="hidden"/></div></div>{message&&<p role="status" className="text-xs text-zinc-300">{message}</p>}
    {clients.slice().sort((a,b)=>b.convertedAt.localeCompare(a.convertedAt)).map(client=><article key={client.id} className="rounded-xl border border-zinc-800 bg-[#0e1320] p-4"><div className="flex flex-wrap items-start justify-between gap-4"><div className="space-y-2"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-white">{client.name}</h3><span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">{client.track === "website_software" ? "Website / Software" : "Digital Marketing"}</span></div><p className="text-xs text-zinc-500">Converted {new Date(client.convertedAt).toLocaleDateString("en-IN",{dateStyle:"medium"})}</p>{client.phone&&<p className="flex items-center gap-1.5 text-xs text-zinc-400"><Phone className="h-3.5 w-3.5"/>{client.phone}</p>}{client.notes&&<p className="max-w-3xl whitespace-pre-wrap text-sm text-zinc-300">{client.notes}</p>}<a target="_blank" rel="noreferrer" href={client.mapsLink} className="inline-flex items-center gap-1.5 text-xs text-sky-300"><MapPin className="h-3.5 w-3.5"/>Google Maps<ExternalLink className="h-3 w-3"/></a></div><div className="flex gap-2"><button onClick={()=>setEditing(client)} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-800"><Pencil className="h-3.5 w-3.5"/>Edit</button><button onClick={()=>void remove(client)} className="rounded-lg border border-zinc-700 p-2 text-zinc-400 hover:border-red-700 hover:text-red-300" title="Delete client"><Trash2 className="h-3.5 w-3.5"/></button></div></div></article>)}
    {clients.length===0&&<div className="rounded-xl border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-500">No converted clients yet. Move a closed deal from Meeting Organizer to add it here.</div>}
    {editing&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Edit client"><div className="w-full max-w-lg space-y-3 rounded-xl border border-zinc-700 bg-[#0e1320] p-5"><h3 className="font-semibold text-white">Edit client</h3><input className={`${inputClass} w-full`} value={editing.name} onChange={e=>setEditing({...editing,name:e.target.value})} placeholder="Client name"/><input className={`${inputClass} w-full`} value={editing.mapsLink} onChange={e=>setEditing({...editing,mapsLink:e.target.value})} placeholder="Google Maps link"/><input className={`${inputClass} w-full`} value={editing.phone||""} onChange={e=>setEditing({...editing,phone:e.target.value})} placeholder="Phone (optional)"/><textarea className={`${inputClass} w-full`} rows={4} value={editing.notes} onChange={e=>setEditing({...editing,notes:e.target.value})} placeholder="Client notes"/><div className="flex justify-end gap-2"><button onClick={()=>setEditing(null)} className="rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300">Cancel</button><button onClick={()=>void save()} className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white">Save</button></div></div></div>}
  </div>;
}
