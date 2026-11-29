import type { Metadata } from "next";
import { PlannedModule } from "@/components/shell/planned-module";

export const metadata: Metadata = { title: "Meine Weinwelt" };

export default function WinePage() {
  return <PlannedModule moduleKey="wine" />;
}
