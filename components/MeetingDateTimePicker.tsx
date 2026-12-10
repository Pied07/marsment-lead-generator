"use client";

import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, X } from "lucide-react";

const pad = (value: number) => String(value).padStart(2, "0");
const dateValue = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const monthLabel = (year: number, month: number) => new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(new Date(year, month, 1));
const prettyDate = (value: string) => {
  if (!value) return "Choose a date";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(year, month - 1, day));
};

export function MeetingDatePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<{ year: number; index: number } | null>(null);
  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const cells = month ? (() => {
    const firstDay = new Date(month.year, month.index, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const count = new Date(month.year, month.index + 1, 0).getDate();
    return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, index) => index + 1)];
  })() : [];

  function showCalendar() {
    const selected = value ? new Date(`${value}T12:00:00`) : new Date();
    setMonth({ year: selected.getFullYear(), index: selected.getMonth() });
    setOpen((current) => !current);
  }
  function moveMonth(delta: number) {
    if (!month) return;
    const next = new Date(month.year, month.index + delta, 1);
    setMonth({ year: next.getFullYear(), index: next.getMonth() });
  }

  return <div className="relative">
    <span className="mb-1 block text-xs text-zinc-400">Meeting date</span>
    <button type="button" onClick={showCalendar} aria-expanded={open} className="flex w-full items-center justify-between rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-left text-sm text-zinc-100 hover:border-orange-500 focus:border-orange-500 focus:outline-none">
      <span className={value ? "text-zinc-100" : "text-zinc-500"}>{prettyDate(value)}</span><CalendarDays className="h-4 w-4 text-orange-400"/>
    </button>
    {open && month && <div className="absolute left-0 top-full z-40 mt-2 w-[320px] max-w-[calc(100vw-3rem)] rounded-2xl border border-zinc-700 bg-[#111827] p-4 shadow-2xl shadow-black/50">
      <div className="mb-4 flex items-center justify-between"><button type="button" onClick={() => moveMonth(-1)} className="rounded-lg p-2 text-zinc-300 hover:bg-zinc-800" aria-label="Previous month"><ChevronLeft className="h-4 w-4"/></button><div className="font-semibold text-white">{monthLabel(month.year, month.index)}</div><button type="button" onClick={() => moveMonth(1)} className="rounded-lg p-2 text-zinc-300 hover:bg-zinc-800" aria-label="Next month"><ChevronRight className="h-4 w-4"/></button></div>
      <div className="grid grid-cols-7 gap-1 text-center">{weekdays.map((day) => <div key={day} className="py-1 text-[10px] font-semibold uppercase text-zinc-500">{day}</div>)}{cells.map((day, index) => {
        if (day === null) return <span key={`blank-${index}`}/>;
        const selected = value === `${month.year}-${pad(month.index + 1)}-${pad(day)}`;
        return <button key={day} type="button" onClick={() => { onChange(`${month.year}-${pad(month.index + 1)}-${pad(day)}`); setOpen(false); }} className={`h-9 rounded-lg text-sm transition-colors ${selected ? "bg-orange-600 font-semibold text-white" : "text-zinc-200 hover:bg-zinc-800"}`}>{day}</button>;
      })}</div>
      <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-3"><button type="button" onClick={() => { onChange(""); setOpen(false); }} className="text-xs text-zinc-400 hover:text-white">Clear date</button><button type="button" onClick={() => { const today = dateValue(new Date()); onChange(today); setOpen(false); }} className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700">Today</button></div>
    </div>}
  </div>;
}

export function MeetingTimePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [part, setPart] = useState<"hour" | "minute">("hour");
  const [meridiem, setMeridiem] = useState<"AM" | "PM">("AM");
  const [hour, minute] = value ? value.split(":").map(Number) : [9, 0];
  const shownHour = (hour % 12) || 12;
  const shownMeridiem = value ? (hour >= 12 ? "PM" : "AM") : meridiem;
  const minuteMarks = Array.from({ length: 12 }, (_, index) => index * 5);
  const selected = part === "hour" ? shownHour : Math.floor(minute / 5) * 5;

  function chooseHour(selectedHour: number) {
    const hour24 = (selectedHour % 12) + (shownMeridiem === "PM" ? 12 : 0);
    onChange(`${pad(hour24)}:${pad(minute || 0)}`);
    setPart("minute");
  }
  function chooseMinute(selectedMinute: number) {
    const hour24 = value ? hour : (shownMeridiem === "PM" ? 21 : 9);
    onChange(`${pad(hour24)}:${pad(selectedMinute)}`);
    setOpen(false);
  }

  return <div className="relative">
    <span className="mb-1 block text-xs text-zinc-400">Time (optional)</span>
    <button type="button" onClick={() => { setPart("hour"); setOpen((current) => !current); }} aria-expanded={open} className="flex w-full items-center justify-between rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-left text-sm text-zinc-100 hover:border-orange-500 focus:border-orange-500 focus:outline-none">
      <span className={value ? "text-zinc-100" : "text-zinc-500"}>{value ? new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(`2000-01-01T${value}:00`)) : "Choose a time"}</span><Clock3 className="h-4 w-4 text-orange-400"/>
    </button>
    {open && <div className="absolute left-0 top-full z-40 mt-2 w-[300px] max-w-[calc(100vw-2rem)] rounded-2xl border border-zinc-700 bg-[#111827] p-3 shadow-2xl shadow-black/50 sm:p-4">
      <div className="mb-3 flex items-center justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Select {part}</p><div className="mt-1 flex items-baseline gap-1"><button type="button" onClick={() => setPart("hour")} className={`rounded-md px-1.5 text-2xl font-semibold ${part === "hour" ? "text-orange-300" : "text-zinc-400"}`}>{pad(shownHour)}</button><span className="text-2xl text-zinc-500">:</span><button type="button" onClick={() => setPart("minute")} className={`rounded-md px-1.5 text-2xl font-semibold ${part === "minute" ? "text-orange-300" : "text-zinc-400"}`}>{pad(minute)}</button><span className="ml-1 text-xs text-zinc-400">{shownMeridiem}</span></div></div><button type="button" aria-label="Close time picker" onClick={() => setOpen(false)} className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"><X className="h-4 w-4"/></button></div>
      <div className="relative mx-auto h-[232px] w-[232px] rounded-full border border-zinc-700 bg-zinc-950/70 shadow-inner shadow-black/50">
        <div className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-400"/>
        {(part === "hour" ? Array.from({ length: 12 }, (_, index) => index + 1) : minuteMarks).map((number, index, values) => {
          const angle = (index / values.length) * Math.PI * 2 - Math.PI / 2;
          const radius = 88;
          const isSelected = number === selected;
          return <button key={number} type="button" onClick={() => part === "hour" ? chooseHour(number) : chooseMinute(number)} className={`absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-medium transition-colors ${isSelected ? "bg-orange-600 text-white shadow-lg shadow-orange-950" : "text-zinc-200 hover:bg-zinc-800"}`} style={{ left: `calc(50% + ${Math.cos(angle) * radius}px)`, top: `calc(50% + ${Math.sin(angle) * radius}px)` }}>{part === "minute" ? pad(number) : number}</button>;
        })}
      </div>
      <label className="mt-3 flex items-center justify-center gap-2 text-xs text-zinc-400">Exact minute
        <input type="number" min={0} max={59} aria-label="Exact minute" value={pad(minute)} onChange={(event) => {
          const nextMinute = Math.min(59, Math.max(0, Number(event.target.value) || 0));
          const hour24 = value ? hour : (shownMeridiem === "PM" ? 21 : 9);
          onChange(`${pad(hour24)}:${pad(nextMinute)}`);
        }} className="w-16 rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-center text-sm text-white focus:border-orange-500 focus:outline-none"/>
      </label>
      <div className="mt-3 flex items-center justify-between"><div className="inline-flex rounded-lg bg-zinc-950 p-1"><button type="button" onClick={() => { setMeridiem("AM"); if (value) onChange(`${pad(hour % 12)}:${pad(minute)}`); }} className={`rounded-md px-3 py-1.5 text-xs ${shownMeridiem === "AM" ? "bg-zinc-700 text-white" : "text-zinc-400"}`}>AM</button><button type="button" onClick={() => { setMeridiem("PM"); if (value) onChange(`${pad((hour % 12) + 12)}:${pad(minute)}`); }} className={`rounded-md px-3 py-1.5 text-xs ${shownMeridiem === "PM" ? "bg-zinc-700 text-white" : "text-zinc-400"}`}>PM</button></div><button type="button" onClick={() => setPart(part === "hour" ? "minute" : "hour")} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800">{part === "hour" ? "Choose minutes" : "Choose hour"}</button></div>
      <div className="mt-3 flex justify-end border-t border-zinc-800 pt-3"><button type="button" onClick={() => { onChange(""); setOpen(false); }} className="text-xs text-zinc-400 hover:text-white">Clear time</button></div>
    </div>}
  </div>;
}
