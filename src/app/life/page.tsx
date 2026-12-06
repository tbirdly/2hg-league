import { connection } from "next/server";
import { firstName, loadLeague, pairingOptions } from "@/lib/league";
import { LifeTracker } from "./tracker";

export const metadata = { title: "Life counter" };

export default async function LifePage({ searchParams }: PageProps<"/life">) {
  await connection();
  const data = await loadLeague();
  const players = data.players.map((p) => ({ id: p.id, name: firstName(p.name) }));
  // Teams can come from the Pairings page (?a=1,2&b=3,4); otherwise suggest tonight's split.
  const { a, b } = await searchParams;
  const ids = (v: unknown) =>
    (typeof v === "string" ? v.split(",") : []).map(Number).filter((id) => players.some((p) => p.id === id)).slice(0, 2);
  let teamA = ids(a);
  let teamB = ids(b);
  const fromLink = teamA.length === 2 && teamB.length === 2;
  if (!fromLink) {
    const best = data.players.length === 4 ? pairingOptions(data, data.players)[0] : undefined;
    teamA = best ? best.teamA.map((p) => p.id) : [];
    teamB = best ? best.teamB.map((p) => p.id) : [];
  }
  return <LifeTracker players={players} suggestedA={teamA} suggestedB={teamB} fromLink={fromLink} />;
}
