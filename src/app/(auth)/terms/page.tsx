import type { Metadata } from "next";
import Link from "next/link";
import { TERMS_VERSION } from "@/lib/legal/terms";

export const metadata: Metadata = { title: "Nutzungsbedingungen" };

const SECTIONS: [string, string[]][] = [
  ["Zweck", [
    "HEDONIST ist eine private Anwendung für Rezepte, Kochen, Restaurants und kulinarische Inspiration. Sie wird nicht kommerziell betrieben.",
  ]],
  ["Zugang", [
    "Jede Registrierung wird vom Administrator geprüft. Ein Anspruch auf Freischaltung besteht nicht.",
    "Der Administrator kann einen Zugang jederzeit sperren. Gesperrte Konten haben keinen Zugriff mehr auf ihre Daten in der Anwendung.",
  ]],
  ["Einsicht durch den Administrator", [
    "Der Administrator kann alle Inhalte aller Mitglieder einsehen, insbesondere Rezepte, Rezeptversionen, Kochnotizen, Restaurants, Restaurantbesuche inklusive Begleitung und Ausgaben, Inspirationen, Menüs und hochgeladene Bilder.",
    "Der Administrator kann diese Inhalte nur lesen, nicht verändern oder löschen.",
    "Andere Mitglieder sehen deine Inhalte nicht.",
  ]],
  ["Speicherort und Sicherheit", [
    "Die Daten werden bei Supabase in einem Rechenzentrum in Zürich (Schweiz) gespeichert. Die Verbindung ist verschlüsselt, der Zugriff ist pro Konto in der Datenbank abgesichert.",
    "Erstelle bei Bedarf eigene Sicherungskopien über den Export in den Einstellungen.",
  ]],
  ["Künstliche Intelligenz", [
    "Wenn du KI-Funktionen nutzt, werden die dafür nötigen Inhalte an den KI-Anbieter Anthropic übermittelt und dort verarbeitet. KI-Antworten können Fehler enthalten und ersetzen keine fachliche Prüfung, insbesondere bei Lebensmittelsicherheit.",
  ]],
  ["Löschung", [
    "Du kannst deine Inhalte in den Einstellungen jederzeit löschen. Für die Löschung des gesamten Kontos wende dich an den Administrator.",
  ]],
];

export default function TermsPage() {
  return (
    <article className="animate-fade-up">
      <p className="eyebrow">Version {TERMS_VERSION.split("-").reverse().join(".")}</p>
      <h1 className="display mt-2 text-5xl">Nutzungsbedingungen</h1>
      <div className="mt-8 flex flex-col gap-7">
        {SECTIONS.map(([title, paragraphs]) => (
          <section key={title}>
            <h2 className="display text-2xl">{title}</h2>
            {paragraphs.map((p) => (
              <p key={p} className="mt-2 text-[14px] leading-relaxed text-muted">
                {p}
              </p>
            ))}
          </section>
        ))}
      </div>
      <Link href="/register" className="mt-10 inline-block text-[13.5px] text-accent-ink hover:underline">
        Zurück zur Registrierung
      </Link>
    </article>
  );
}
