"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const START_LIFE = 30;
const STORAGE_KEY = "league_life_v1";

type Side = "A" | "B";
type Player = { id: number; name: string };
type Game = { winner: Side; lifeA: number; lifeB: number };
type State = {
  teams: Record<Side, number[]>;
  life: Record<Side, number>;
  games: Game[];
  /** Earlier life totals in this game, for Undo. */
  history: Record<Side, number>[];
  started: boolean;
};

const fresh = (teams: Record<Side, number[]>): State => ({
  teams,
  life: { A: START_LIFE, B: START_LIFE },
  games: [],
  history: [],
  started: false,
});

function load(): State | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as State) : null;
  } catch {
    return null;
  }
}

function save(s: State) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {}
}

export function LifeTracker({
  players,
  suggestedA,
  suggestedB,
  fromLink,
}: {
  players: Player[];
  suggestedA: number[];
  suggestedB: number[];
  /** True when the teams came from a link (e.g. the Pairings page), which wins over a saved match with other teams. */
  fromLink: boolean;
}) {
  const [state, setState] = useState<State>(() => fresh({ A: suggestedA, B: suggestedB }));
  const [loaded, setLoaded] = useState(false);
  const [choosingTeams, setChoosingTeams] = useState(false);

  // Pick up a game in progress (e.g. after the phone locks or the page reloads).
  useEffect(() => {
    const saved = load();
    const sameTeams = (x: number[], y: number[]) => [...x].sort().join() === [...y].sort().join();
    const linkMatches = saved && sameTeams(saved.teams.A, suggestedA) && sameTeams(saved.teams.B, suggestedB);
    // Restored after mount so the server render and first client render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved?.started && (!fromLink || linkMatches)) setState(saved);
    setLoaded(true);
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // Only a started match is saved, so opening a link for other teams leaves a saved match alone until Start.
    if (loaded && state.started) save(state);
  }, [state, loaded]);

  // Keep the screen awake while the counter is open.
  useEffect(() => {
    if (!state.started || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    const grab = () => navigator.wakeLock.request("screen").then((l) => (lock = l)).catch(() => {});
    grab();
    const onVisible = () => document.visibilityState === "visible" && grab();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, [state.started]);

  const names = (side: Side) =>
    state.teams[side].map((id) => players.find((p) => p.id === id)?.name ?? "?").join(" & ") || `Team ${side}`;

  if (!state.started || choosingTeams) {
    return (
      <Setup
        players={players}
        initialTeams={state.teams}
        inProgress={state.started}
        onStart={(teams) => {
          // Fixing who's on which team keeps the life totals and games; Start over clears them.
          setState((s) => (s.started ? { ...s, teams } : { ...fresh(teams), started: true }));
          setChoosingTeams(false);
        }}
        onStartOver={(teams) => {
          setState({ ...fresh(teams), started: true });
          setChoosingTeams(false);
        }}
        onCancel={() => setChoosingTeams(false)}
      />
    );
  }

  const wins = { A: state.games.filter((g) => g.winner === "A").length, B: state.games.filter((g) => g.winner === "B").length };
  const matchOver = wins.A === 2 || wins.B === 2;
  const gameNumber = state.games.length + 1;

  const change = (side: Side, by: number) =>
    setState((s) => ({
      ...s,
      history: [...s.history, s.life].slice(-200),
      life: { ...s.life, [side]: Math.max(-999, Math.min(999, s.life[side] + by)) },
    }));
  // Undo steps back through life changes, then back into the previous game if a winner was tapped by mistake.
  const undo = () =>
    setState((s) => {
      if (s.history.length) return { ...s, life: s.history.at(-1)!, history: s.history.slice(0, -1) };
      const last = s.games.at(-1);
      return last ? { ...s, games: s.games.slice(0, -1), life: { A: last.lifeA, B: last.lifeB } } : s;
    });
  const canUndo = state.history.length > 0 || state.games.length > 0;
  const endGame = (winner: Side) =>
    setState((s) => ({
      ...s,
      games: [...s.games, { winner, lifeA: s.life.A, lifeB: s.life.B }],
      life: { A: START_LIFE, B: START_LIFE },
      history: [],
    }));

  const logHref =
    `/admin/matches/new?a=${state.teams.A.join(",")}&b=${state.teams.B.join(",")}` +
    `&g=${state.games.map((g) => `${g.winner}.${g.lifeA}.${g.lifeB}`).join(",")}`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg select-none">
      <TeamPanel
        side="A"
        name={names("A")}
        life={state.life.A}
        wins={wins.A}
        onChange={(by) => change("A", by)}
        disabled={matchOver}
        flipped
      />

      <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-y border-line bg-card px-3 py-2 text-sm">
        {matchOver ? (
          <>
            <span className="font-semibold text-accent">{names(wins.A === 2 ? "A" : "B")} win {Math.max(wins.A, wins.B)}–{Math.min(wins.A, wins.B)}!</span>
            <Link href={logHref} className="btn">
              Log this match
            </Link>
            <button className="btn-ghost" onClick={undo}>
              Undo
            </button>
            <button className="btn-ghost" onClick={() => setState({ ...fresh(state.teams), started: true })}>
              New match
            </button>
          </>
        ) : (
          <>
            <span className="num text-muted">
              Game {gameNumber} · {wins.A}–{wins.B}
            </span>
            <button className="btn-ghost" onClick={undo} disabled={!canUndo}>
              Undo
            </button>
            <span className="text-muted">Winner:</span>
            <button className="btn-ghost" onClick={() => endGame("A")}>
              Top
            </button>
            <button className="btn-ghost" onClick={() => endGame("B")}>
              Bottom
            </button>
          </>
        )}
        <button className="btn-ghost" onClick={() => setChoosingTeams(true)}>
          Teams
        </button>
        <Link href="/" className="btn-ghost" aria-label="Close">
          ✕
        </Link>
      </div>

      <TeamPanel
        side="B"
        name={names("B")}
        life={state.life.B}
        wins={wins.B}
        onChange={(by) => change("B", by)}
        disabled={matchOver}
      />
    </div>
  );
}

function TeamPanel({
  side,
  name,
  life,
  wins,
  onChange,
  disabled,
  flipped,
}: {
  side: Side;
  name: string;
  life: number;
  wins: number;
  onChange: (by: number) => void;
  disabled: boolean;
  flipped?: boolean;
}) {
  // Show the running total of quick taps ("−3") so everyone can see what just happened.
  const [delta, setDelta] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tap = (by: number) => {
    if (disabled) return;
    onChange(by);
    setDelta((d) => d + by);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDelta(0), 1500);
  };
  const low = life <= 5;
  return (
    <section
      className={`relative flex flex-1 flex-col items-center justify-center gap-2 p-3 ${flipped ? "rotate-180" : ""} ${
        side === "A" ? "bg-[#1b1526]" : "bg-[#13181f]"
      }`}
    >
      <div className="text-sm font-semibold text-muted">
        {name} <span className="num text-accent">{"●".repeat(wins)}</span>
      </div>
      <div className="flex w-full max-w-md items-center justify-between gap-2">
        <button
          onClick={() => tap(-1)}
          className="h-24 flex-1 rounded-2xl bg-card-2 text-4xl font-bold text-loss active:brightness-125"
          aria-label={`${name} lose 1 life`}
        >
          −
        </button>
        <div className="relative w-36 text-center">
          <div className={`num text-7xl font-bold sm:text-8xl ${life <= 0 ? "text-loss" : low ? "text-accent" : "text-text"}`}>{life}</div>
          {delta !== 0 && (
            <div className={`num absolute inset-x-0 -bottom-6 text-lg font-semibold ${delta > 0 ? "text-win" : "text-loss"}`}>
              {delta > 0 ? `+${delta}` : `−${-delta}`}
            </div>
          )}
        </div>
        <button
          onClick={() => tap(1)}
          className="h-24 flex-1 rounded-2xl bg-card-2 text-4xl font-bold text-win active:brightness-125"
          aria-label={`${name} gain 1 life`}
        >
          +
        </button>
      </div>
      <div className="mt-4 flex gap-2">
        {[-5, -3, 3, 5].map((n) => (
          <button
            key={n}
            onClick={() => tap(n)}
            className={`num h-11 w-14 rounded-xl border border-line text-base font-semibold ${n < 0 ? "text-loss" : "text-win"}`}
          >
            {n > 0 ? `+${n}` : `−${-n}`}
          </button>
        ))}
      </div>
    </section>
  );
}

function Setup({
  players,
  initialTeams,
  inProgress,
  onStart,
  onStartOver,
  onCancel,
}: {
  players: Player[];
  initialTeams: Record<Side, number[]>;
  inProgress: boolean;
  onStart: (teams: Record<Side, number[]>) => void;
  onStartOver: (teams: Record<Side, number[]>) => void;
  onCancel: () => void;
}) {
  const [teams, setTeams] = useState(initialTeams);
  const pick = (side: Side, slot: number, id: number) =>
    setTeams((t) => {
      const next = { A: [...t.A], B: [...t.B] };
      next[side][slot] = id;
      return next;
    });
  const all = [...teams.A, ...teams.B].filter(Boolean);
  const ready = teams.A.length === 2 && teams.B.length === 2 && new Set(all).size === 4 && all.length === 4;
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Life counter</h1>
        <p className="mt-1 text-sm text-muted">
          Each team shares {START_LIFE} life. Put the phone between the teams: the top half faces the far side.
        </p>
      </div>
      {(["A", "B"] as const).map((side) => (
        <fieldset key={side} className="space-y-2 rounded-xl border border-line bg-card p-4">
          <legend className="px-1 text-sm font-semibold">{side === "A" ? "Top team" : "Bottom team"}</legend>
          {[0, 1].map((slot) => (
            <select
              key={slot}
              className="field"
              value={teams[side][slot] ?? ""}
              onChange={(e) => pick(side, slot, Number(e.target.value))}
            >
              <option value="" disabled>
                Choose player
              </option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ))}
        </fieldset>
      ))}
      <button className="btn w-full py-3 text-base" disabled={!ready} onClick={() => onStart(teams)}>
        {inProgress ? "Save teams" : "Start"}
      </button>
      {!ready && <p className="text-center text-xs text-muted">Pick four different players.</p>}
      {inProgress && (
        <div className="space-y-2">
          <p className="text-center text-xs text-muted">Saving keeps the life totals and games won so far.</p>
          <div className="flex gap-2">
            <button className="btn-ghost flex-1 py-2" onClick={onCancel}>
              Back to game
            </button>
            <button
              className="btn-ghost flex-1 py-2 text-loss"
              disabled={!ready}
              onClick={() => window.confirm("Start a new match? This clears the life totals and games.") && onStartOver(teams)}
            >
              Start over
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
