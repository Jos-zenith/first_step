import type { Metadata } from "next";
import { DecideView } from "@/components/DecideView";

export const metadata: Metadata = {
  title: "Decide",
  description: "Your financial readiness assessment and the reasons behind it.",
};

export default function Page() {
  return <DecideView />;
}
