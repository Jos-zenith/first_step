import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/PageStates";
import { UnderstandWizard } from "@/components/UnderstandWizard";

export const metadata: Metadata = {
  title: "Understand",
  description: "Enter your income, spending, debts and savings.",
};

export default function Page() {
  return (
    <Suspense fallback={<LoadingState />}>
      <UnderstandWizard />
    </Suspense>
  );
}
