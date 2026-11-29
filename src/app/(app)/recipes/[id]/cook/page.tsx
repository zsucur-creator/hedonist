import { Suspense } from "react";
import { CookMode } from "@/components/recipes/cook-mode";

export default function CookPage() {
  return (
    <Suspense>
      <CookMode />
    </Suspense>
  );
}
