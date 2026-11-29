import type { Metadata } from "next";
import { PlannedModule } from "@/components/shell/planned-module";

export const metadata: Metadata = { title: "Culinary Inspiration" };

export default function Page() {
  return <PlannedModule moduleKey="inspiration" />;
}
