import type { Metadata } from "next";
import { Suspense } from "react";
import { MemberView } from "@/components/members/member-view";

export const metadata: Metadata = { title: "Mitglied" };

export default function MemberPage() {
  return (
    <Suspense>
      <MemberView />
    </Suspense>
  );
}
