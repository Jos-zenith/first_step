import type { Metadata } from "next";
import { PlanView } from "@/components/PlanView";

export const metadata: Metadata = {
  title: "Plan",
  description: "Where your money goes each month, and what is free to invest.",
};

export default function Page() {
  return <PlanView />;
}
