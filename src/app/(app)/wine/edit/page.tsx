import type { Metadata } from "next";
import { Suspense } from "react";
import { WineEditor } from "@/components/wine/wine-editor";

export const metadata: Metadata = { title: "Wein bearbeiten" };

export default function WineEditPage() {
  return (
    <Suspense>
      <WineEditor />
    </Suspense>
  );
}
