import type { Metadata } from "next";
import { Suspense } from "react";
import { RecipeList } from "@/components/recipes/recipe-list";

export const metadata: Metadata = { title: "Rezepte" };

export default function RecipesPage() {
  return (
    <Suspense>
      <RecipeList />
    </Suspense>
  );
}
