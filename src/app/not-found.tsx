import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="eyebrow">404</p>
      <h1 className="display text-5xl">Dieser Gang steht nicht auf der Karte.</h1>
      <Link href="/" className="text-accent-ink underline underline-offset-4">
        Zurück zum Dashboard
      </Link>
    </main>
  );
}
