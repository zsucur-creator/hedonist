/** Supabase auth errors in Swiss German. */
export function authErrorMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-Mail oder Passwort ist falsch.";
  if (m.includes("already registered") || m.includes("already been registered")) return "Für diese E-Mail-Adresse besteht bereits ein Konto.";
  if (m.includes("password should be") || m.includes("weak")) return "Das Passwort muss mindestens 10 Zeichen lang sein und Buchstaben sowie Zahlen enthalten.";
  if (m.includes("rate limit")) return "Zu viele Versuche. Bitte warte einen Moment.";
  if (m.includes("invalid email") || m.includes("unable to validate email")) return "Bitte gib eine gültige E-Mail-Adresse ein.";
  if (m.includes("same password")) return "Das neue Passwort muss sich vom bisherigen unterscheiden.";
  if (m.includes("failed to fetch") || m.includes("network")) return "Keine Verbindung. Bitte prüfe deine Internetverbindung.";
  return message;
}
