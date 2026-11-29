import type { Metadata } from "next";
import { PlannedModule } from "@/components/shell/planned-module";

export const metadata: Metadata = { title: "HEDONIST AI" };

export default function Page() {
  return <PlannedModule moduleKey="ai" />;
}
