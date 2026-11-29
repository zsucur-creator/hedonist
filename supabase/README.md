# Supabase

- Projekt: `hedonist` (Ref `rseucggduruzwnjwueqn`), Region **eu-central-2 (Zürich)**, Organisation «Privat».
- Migrationen in `migrations/` entsprechen der Migrationshistorie des Projekts (Dateinamen = Versionsnummern).
- Eingespielt über die Supabase Management API am 29.11.2026.
- `tests/rls_test.sql` lief erfolgreich sowohl lokal (PostgreSQL 16 + Shim) als auch gegen das Live-Projekt
  (PostgreSQL 17, innerhalb einer Transaktion mit Rollback – keine Testdaten zurückgeblieben).
- Das Datenbank-Passwort wurde zufällig erzeugt und nicht gespeichert; bei Bedarf im Supabase-Dashboard
  unter *Project Settings → Database* zurücksetzen. Die App benötigt es nicht.
