import type { Metadata } from "next";
import { CookingIndex } from "@/components/recipes/cooking-index";

export const metadata: Metadata = { title: "Cooking Mode" };

export default function CookingPage() {
  return <CookingIndex />;
}
