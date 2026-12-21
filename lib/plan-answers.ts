import type { IconType } from "react-icons";
import { FiHelpCircle, FiThumbsDown, FiThumbsUp } from "react-icons/fi";
// Shared by the browser and the server (no Node-only imports here).
export type PlanAnswer = "in" | "maybe" | "out";
export const ANSWERS: { id: PlanAnswer; label: string; icon: IconType }[] = [
  { id: "in", label: "I'm in", icon: FiThumbsUp },
  { id: "maybe", label: "Maybe", icon: FiHelpCircle },
  { id: "out", label: "Can't make it", icon: FiThumbsDown },
];
