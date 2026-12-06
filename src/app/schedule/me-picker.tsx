"use client";

import { useState, useTransition } from "react";
import { chooseMeAction } from "./actions";

/**
 * "I'm ___" picker. Switches as soon as a name is picked, so the days below always belong to the
 * name shown (before, picking a name without pressing Switch saved the days to the previous person).
 */
export function MePicker({
  players,
  meId,
  week,
}: {
  players: { id: number; name: string }[];
  meId: number | null;
  week: string;
}) {
  const [value, setValue] = useState(meId ? String(meId) : "");
  const [pending, startTransition] = useTransition();
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      <label className="text-muted" htmlFor="me">
        I&apos;m
      </label>
      <select
        id="me"
        name="playerId"
        className="field w-auto"
        value={value}
        disabled={pending}
        onChange={(e) => {
          setValue(e.target.value);
          const fd = new FormData();
          fd.set("playerId", e.target.value);
          fd.set("weekStart", week);
          startTransition(() => chooseMeAction(fd));
        }}
      >
        <option value="" disabled>
          Pick your name
        </option>
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {pending && <span className="text-muted">Switching…</span>}
    </div>
  );
}
