import type { Metadata } from "next";
import { ShoppingView } from "@/components/kitchen/shopping-view";

export const metadata: Metadata = { title: "Einkaufsliste" };

export default function ShoppingPage() {
  return <ShoppingView />;
}
