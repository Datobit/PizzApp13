# AGENTS.md — instrukcja uruchomienia dla agentów AI

Projekt: SmartPizzApp13 — aplikacja pizzerii (Next.js + tRPC + Prisma na port 3000,
node http serwer `orders-viewer.cjs` na port 3006: panel zamówień + /kuchnia,
MariaDB 11.2). Konteneryzacja przez Docker Compose, dane startowe w CSV.

Jeśli czytasz ten plik po sklonowaniu repo — poniżej jest wszystko, czego potrzebujesz,
żeby postawić działającą aplikację i nie zepsuć istniejących rozwiązań.

## Szybki start (Docker — ścieżka domyślna)

```bash
docker compose up -d --build     # build + start (pierwszy raz: 3–8 min)
docker compose ps                # smartpizza-mariadb: Healthy, smartpizza-app: Up
docker compose logs app          # weryfikacja: "[APP] Baza zawiera już dane" lub import CSV
```

Weryfikacja HTTP:

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000        # 200 = formularz
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3006        # 200 = panel
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3006/kuchnia # 200 = kuchnia
```

Pierwszy start: MariaDB tworzy bazę (healthcheck `healthcheck.sh --connect
--innodb_initialized`), kontener app czeka na `Healthy`, `docker/start-app.sh` robi
`npx prisma db push` + `prisma generate`, a przy pustej bazie uruchamia
`node import-all-csv.cjs` (import danych) przed startem serwerów.

## Architektura / mapa plików

- `docker-compose.yml` — 2 usługi: `mariadb` (wolumen `mariadb_data`, healthcheck) i `app`
  (Dockerfile, porty 3000+3006, zależny od healthcheck mariadb)
- `Dockerfile` — node:22-alpine, `npm ci`, `prisma generate`, `next build`
- `docker/init-db.sh` — mounted do `/docker-entrypoint-initdb.d/` (czyści bazy systemowe)
- `docker/start-app.sh` — entrypoint app: prisma db push → import (tylko pusta baza) →
  `node orders-viewer.cjs &` (3006) → `npm start` (3000)
- `src/` — Next.js (pages router), tRPC router w `src/server/api/routers/pizza.ts`
  (zapis zamówień raw SQL do tabeli `zamowienia`)
- `orders-viewer.cjs` — panel 3006, czyta `DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME`,
  używa kolumn `zamowienia.status_kuchnia` i `zamowienia.updated_at`
- `prisma/schema.prisma` — modele mapowane @@map na tabele: menu_pizza, skladniki,
  relacja_skladniki, napoje, dzielnice, ulice, pozycje_extra, zamowienia, kierowcy,
  sesje, transakcje
- `PizzApp13 database/` — **źródło prawdy** danych startowych (CSV)

## Baza danych

- MariaDB 11.2, user `smartpizza` / `pizzapass123`, baza `SmartPizzApp13` (domylne,
  nadpisywalne przez `.env`: DB_NAME, DB_USER, DB_PASSWORD, DB_ROOT_PASSWORD, DB_EXPOSE)
- Z poza kontenera: `docker compose exec mariadb mariadb -u smartpizza -ppizzapass123 SmartPizzApp13`
- Schemat zmieniasz w `prisma/schema.prisma` → rebuild obrazu (`docker compose build`
  + `docker compose up -d`) — start-app.sh wykona `prisma db push` automatycznie

## Import danych (import-all-csv.cjs) — WAŻNE pułapki

Importer czyści tabele (TRUNCATE) i ładuje CSV z `PizzApp13 database/`. Trzy rzeczy,
które kosztowały debugging — nie łam ich:

1. **CSV zawiera literał `NULL`** jako string w pustych polach (nie pusty string).
   Używaj `cleanNum()` (zwraca null dla `''`/`'NULL'`/NaN) i sprawdzenia
   `v === 'NULL'` w `cleanVal`/`convertDate`. `parseFloat('NULL')` → NaN →
   MySQL błąd `Unknown column 'NaN' in 'VALUES'`.
2. **CSV zamówień ma nieescapowane cudzysłowy w JSON** (np. `"nazwa":"napoje 0,85"`
   — przecinek w nazwie produktu!, `"isKupony":true}`). Klasyczny parser CSV tego
   nie ogarnia. Obowiązująca strategia w sekcji zamowień: split po `","`;
   `seg[0..2]` (id, telefon, adres) i `seg.slice(-9)` (9 ostatnich pól) są czyste;
   środek (pizze, sosy, napoj, pozycje_extra) sklej i dziel skanerem głębokości
   nawiasów `{}` `[]` na dokładnie 4 pola. Nie podmieniaj tego na prosty split —
   rozbije wiersze z "napoje 0,85".
3. **`zamowienia` wymaga kolumn `status_kuchnia` i `updated_at`** — są w schema.prisma
   (Zamowienie), panel 3006 bez nich nie działa. Zapis z formularza (tRPC) nie
   ustawia ich — DEFAULT `do_przygotowania` wystarcza.

Ręczny re-import (czyści dane i ładuje od zera):

```bash
docker compose exec app node import-all-csv.cjs
```

## Weryfikacja zmian

```bash
npm run lint
npm run build          # wymaga node_modules (npm install) — w kontenerze robi się sam
docker compose build && docker compose up -d
# import od zera do testu: docker compose down -v && docker compose up -d --build
```

Test importu: po `down -v` pierwsze uruchomienie musi w logach app pokazać
`[IMPORT] ... Zaimportowano 163 zamówień / 31 sesji / 111 transakcji / 41 pizz /
43 składników / 13611 ulic` i kończy się `Import zakończony pomyślnie!`.
Błąd ER_BAD_FIELD_ERROR 'NaN' albo Incorrect datetime value = złe parsowanie CSV.

## Znane środowiskowe przypadłości (Omarchy/Arch, host developer)

- Grupa `docker` wymaga świeżej sesji; w starej sesji `docker ps` daje permission
  denied mimo `id` pokazującego grupę. Obejście: `newgrp docker` (nie `sg` — brak
  w shadow 4.20) albo restart.
- Tailscale serve 443→3000 na tym hocie należy do LIVE app — nie ruszać.

## Zasady projektu (nie łam)

- Dane historyczne (sesje, transakcje, zamówienia z CSV) nigdy nie są przepisywane
  ani usuwane — CSV w `PizzApp13 database/` jest częścią projektu.
- Moduł licencji został usunięty (commit fe465f2) — nie przywracaj.
- Hasła bazy są domyślne deweloperskie; nie podmieniaj ich na fikcyjne "bezpieczne"
  bez uzgodnienia — compose i dokumentacje są spójne.
- Porty 3000 (formularz) i 3006 (panel) są konwencją projektu; panel nie jest
  aplikacją Next (to surowy node http) — nie przenoś go do src/.
