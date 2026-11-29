import type { Metadata } from "next";
import { PlannedModule } from "@/components/shell/planned-module";

export const metadata: Metadata = { title: "Recipe Studio" };

export default function Page() {
  return <PlannedModule moduleKey="studio" />;
}
