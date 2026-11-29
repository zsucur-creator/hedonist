import { Wordmark } from "@/components/shell/wordmark";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col px-5 py-8 md:px-10">
      <Wordmark withClaim />
      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-12">{children}</main>
    </div>
  );
}
