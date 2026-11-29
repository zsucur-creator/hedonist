import type { Metadata } from "next";
import { HedonistKi } from "@/components/ai/hedonist-ki";

export const metadata: Metadata = { title: "HEDONIST KI" };

export default function AiPage() {
  return <HedonistKi />;
}
