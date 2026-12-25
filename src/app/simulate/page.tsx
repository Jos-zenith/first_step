import type { Metadata } from "next";
import { SimulateView } from "@/components/SimulateView";

export const metadata: Metadata = {
  title: "Simulate",
  description: "Hypothetical shocks to your income, costs and investments, in rupees.",
};

export default function Page() {
  return <SimulateView />;
}
