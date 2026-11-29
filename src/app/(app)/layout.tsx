import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Suspense: the shell reads the URL (active navigation), which is request
  // data on dynamic routes such as /recipes/[id].
  return (
    <Suspense>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
