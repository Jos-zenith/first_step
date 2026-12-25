import type { Metadata } from "next";
import { ProgressView } from "@/components/ProgressView";

export const metadata: Metadata = {
  title: "Progress",
  description: "Monthly reviews, emergency fund and goal progress, saved in this browser.",
};

export default function Page() {
  return <ProgressView />;
}
