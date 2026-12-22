"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMemo, useState } from "react";
import { SOURCE_LABELS, STAGE_LABELS, STAGES, type Stage } from "@/lib/domain";
import { ApplicationForm, type BoardApp } from "./ApplicationForm";

type Columns = Record<Stage, BoardApp[]>;

const COLUMN_ACCENT: Record<Stage, string> = {
  WISHLIST: "border-t-slate-400",
  APPLIED: "border-t-sky-500",
  ASSESSMENT: "border-t-violet-500",
  INTERVIEW: "border-t-amber-500",
  OFFER: "border-t-emerald-500",
  REJECTED: "border-t-rose-400",
};

function group(apps: BoardApp[]): Columns {
  const cols = Object.fromEntries(STAGES.map((s) => [s, [] as BoardApp[]])) as Columns;
  for (const a of apps) cols[a.stage].push(a);
  return cols;
}

function daysAgo(iso: string) {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return d <= 0 ? "today" : d === 1 ? "1 day ago" : `${d} days ago`;
}

function CardBody({ app }: { app: BoardApp }) {
  return (
    <>
      <div className="font-medium leading-tight">{app.company}</div>
      {app.role && <div className="mt-0.5 text-sm text-slate-600">{app.role}</div>}
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        {app.source !== "OTHER" && <span className="rounded bg-slate-100 px-1.5 py-0.5">{SOURCE_LABELS[app.source]}</span>}
        {app.location && <span>{app.location}</span>}
        <span className="ml-auto" suppressHydrationWarning>
          {daysAgo(app.lastActivityAt)}
        </span>
      </div>
    </>
  );
}

function SortableCard({ app, onOpen }: { app: BoardApp; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: app.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      className={`card cursor-grab p-3 active:cursor-grabbing ${isDragging ? "opacity-40" : "hover:border-indigo-300"}`}
    >
      <CardBody app={app} />
    </div>
  );
}

function Column({ stage, apps, onOpen, onAdd }: { stage: Stage; apps: BoardApp[]; onOpen: (a: BoardApp) => void; onAdd: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <section className={`flex w-72 shrink-0 flex-col rounded-lg border-t-4 bg-slate-100 ${COLUMN_ACCENT[stage]} ${isOver ? "ring-2 ring-indigo-300" : ""}`}>
      <header className="flex items-center justify-between px-3 py-2">
        <h2 className="text-sm font-semibold text-slate-700">
          {STAGE_LABELS[stage]} <span className="font-normal text-slate-400">{apps.length}</span>
        </h2>
        <button className="text-lg leading-none text-slate-400 hover:text-slate-700" onClick={onAdd} aria-label={`Add to ${STAGE_LABELS[stage]}`}>
          +
        </button>
      </header>
      <SortableContext items={apps.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-3">
          {apps.map((a) => (
            <SortableCard key={a.id} app={a} onOpen={() => onOpen(a)} />
          ))}
        </div>
      </SortableContext>
    </section>
  );
}

export function Board({ initial }: { initial: BoardApp[] }) {
  const [columns, setColumns] = useState<Columns>(() => group(initial));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<Stage | null>(null);
  const [editing, setEditing] = useState<Partial<BoardApp> | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const all = useMemo(() => STAGES.flatMap((s) => columns[s]), [columns]);
  const active = activeId ? all.find((a) => a.id === activeId) : null;

  const findStage = (id: string): Stage | null => {
    if ((STAGES as readonly string[]).includes(id)) return id as Stage;
    return STAGES.find((s) => columns[s].some((a) => a.id === id)) ?? null;
  };

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
    setDragFrom(findStage(String(e.active.id)));
  }

  // Move the card between columns while hovering so the target column makes room.
  function onDragOver(e: DragOverEvent) {
    const { active, over } = e;
    if (!over) return;
    const from = findStage(String(active.id));
    const to = findStage(String(over.id));
    if (!from || !to || from === to) return;
    setColumns((cols) => {
      const moving = cols[from].find((a) => a.id === active.id);
      if (!moving) return cols;
      const target = cols[to];
      const overIndex = target.findIndex((a) => a.id === over.id);
      const index = overIndex >= 0 ? overIndex : target.length;
      return {
        ...cols,
        [from]: cols[from].filter((a) => a.id !== active.id),
        [to]: [...target.slice(0, index), { ...moving, stage: to }, ...target.slice(index)],
      };
    });
  }

  async function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id);
    const origin = dragFrom;
    setActiveId(null);
    setDragFrom(null);
    const stage = findStage(id);
    if (!stage || !e.over) return;

    let ordered = columns[stage];
    const oldIndex = ordered.findIndex((a) => a.id === id);
    const newIndex = ordered.findIndex((a) => a.id === e.over!.id);
    if (newIndex >= 0 && oldIndex !== newIndex) ordered = arrayMove(ordered, oldIndex, newIndex);
    if (stage === origin && oldIndex === newIndex) return;

    const now = new Date().toISOString();
    const next = { ...columns, [stage]: ordered.map((a) => (a.id === id && stage !== origin ? { ...a, lastActivityAt: now } : a)) };
    const previous = columns;
    setColumns(next);
    const res = await fetch("/api/applications/move", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, stage, orderedIds: ordered.map((a) => a.id) }),
    });
    if (!res.ok) {
      setColumns(previous);
      setError("Could not move the card. Please try again.");
    }
  }

  function upsert(app: BoardApp) {
    setColumns((cols) => {
      const without = Object.fromEntries(STAGES.map((s) => [s, cols[s].filter((a) => a.id !== app.id)])) as Columns;
      const existing = cols[app.stage].findIndex((a) => a.id === app.id);
      const list = [...without[app.stage]];
      if (existing >= 0) list.splice(existing, 0, app);
      else list.push(app);
      return { ...without, [app.stage]: list };
    });
    setEditing(null);
  }

  function remove(id: string) {
    setColumns((cols) => Object.fromEntries(STAGES.map((s) => [s, cols[s].filter((a) => a.id !== id)])) as Columns);
    setEditing(null);
  }

  const q = query.trim().toLowerCase();
  const visible = (s: Stage) => (q ? columns[s].filter((a) => `${a.company} ${a.role}`.toLowerCase().includes(q)) : columns[s]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Applications</h1>
        <span className="text-sm text-slate-500">{all.length} tracked</span>
        <input className="input ml-auto w-64" placeholder="Filter by company or role" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn-primary" onClick={() => setEditing({ stage: "WISHLIST" })}>
          + Add application
        </button>
      </div>
      {error && (
        <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" onClick={() => setError(null)}>
          {error}
        </p>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {STAGES.map((s) => (
            <Column key={s} stage={s} apps={visible(s)} onOpen={(a) => setEditing(a)} onAdd={() => setEditing({ stage: s })} />
          ))}
        </div>
        <DragOverlay>{active ? <div className="card w-72 rotate-2 p-3 shadow-lg"><CardBody app={active} /></div> : null}</DragOverlay>
      </DndContext>
      {editing && <ApplicationForm initial={editing} onClose={() => setEditing(null)} onSaved={upsert} onDeleted={remove} />}
    </div>
  );
}
