import type { Metadata } from "next";
import { ProtectView } from "@/components/ProtectView";

export const metadata: Metadata = {
  title: "Protect",
  description: "Your emergency fund: cover today, target, gap and time to reach it.",
};

export default function Page() {
  return <ProtectView />;
}
