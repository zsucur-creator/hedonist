import type { Metadata } from "next";
import { Suspense } from "react";
import { RecipeEditor } from "@/components/recipes/recipe-editor";

export const metadata: Metadata = { title: "Rezept bearbeiten" };

export default function EditRecipePage() {
  return (
    <Suspense>
      <RecipeEditor />
    </Suspense>
  );
}
