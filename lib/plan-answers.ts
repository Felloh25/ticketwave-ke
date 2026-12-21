// Shared by the browser and the server (no Node-only imports here).
export type PlanAnswer = "in" | "maybe" | "out";
export const ANSWERS: { id: PlanAnswer; label: string; emoji: string }[] = [
  { id: "in", label: "I'm in", emoji: "🙌" },
  { id: "maybe", label: "Maybe", emoji: "🤔" },
  { id: "out", label: "Can't make it", emoji: "😢" },
];
