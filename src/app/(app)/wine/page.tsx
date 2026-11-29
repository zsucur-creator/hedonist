import type { Metadata } from "next";
import { Suspense } from "react";
import { WineList } from "@/components/wine/wine-list";

export const metadata: Metadata = { title: "Meine Weinwelt" };

export default function WinePage() {
  return (
    <Suspense>
      <WineList />
    </Suspense>
  );
}
