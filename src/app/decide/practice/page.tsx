import type { Metadata } from "next";
import { PracticeView } from "@/components/PracticeView";

export const metadata: Metadata = {
  title: "Practise a choice",
  description: "A hypothetical choice with fictional options. No real money moves.",
};

export default function Page() {
  return <PracticeView />;
}
