# PizzApp13

> Kompletne oprogramowanie do obsługi pizzerii: terminal zamówień z ekranem dotykowym,
> panel kuchni w czasie rzeczywistym, zarządzanie sesjami kierowców, rozliczenia
> i statystyki klientów. Jedna komenda uruchamia całość w Dockerze.

[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![tRPC](https://img.shields.io/badge/tRPC-10-2596BE)](https://trpc.io/)
[![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma)](https://www.prisma.io/)
[![MariaDB](https://img.shields.io/badge/MariaDB-11.2-003545?logo=mariadb&logoColor=white)](https://mariadb.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## Widok aplikacji

![Formularz zamówień](docs/screenshots/formularz-zamowien.png)

*Terminal zamówień: wybór typu (na miejscu / na wynos / dowóz), virtualna klawiatura
z polskimi znakami dla ekranów dotykowych, cenami dowozu zależnymi od dzielnicy,
konfigurator pizz z modyfikacjami składników, sosy i napoje, płatność (gotówka/karta/online)
oraz druk paragonu na drukarce termicznej.*

## Funkcje

**Terminal zamówień** (Next.js + tRPC, port 3000)
- Zamówienia na miejscu, na wynos i z dowozem; cena dowozu zależna od dzielnicy
- Konfigurator pizz: rozmiary, modyfikacje składników (+/-), kupony
- Sosy i napoje z licznikami, pozycje ekstra
- Wbudowana klawiatura ekranowa (pełne polskie znaki) — gotowe na kiosk dotykowy
- Walidacja adresu z bazą ulic i przypisaniem do dzielnic
- Druk paragonu na drukarce termicznej USB (ESC/POS) lub zapis do bazy bez druku

**Panel obsługi / POS** (Node.js, port 3006)
- Podgląd zamówień w czasie rzeczywistym z edycją i anulowaniem
- Sesje kierowców: otwarcie/zamknięcie zmiany, wpływy i wydatki, saldo na żywo
- Rozliczenia dzienne, statystyki klientów z wyszukiwaniem po numerze telefonu
- Panel kuchni (`/kuchnia`): kolejka `do przygotowania → w trakcie → gotowe`
- Obsługa drukarki paragonów Xprinter (USB)

**Backend**
- tRPC z walidacją Zod, Prisma ORM na MariaDB
- 11 tabel: menu, składniki, relacje, napoje, dzielnice, ulice (13k+ rekordów),
  pozycje ekstra, zamówienia, kierowcy, sesje, transakcje
- Automatyczna inicjalizacja bazy i import danych startowych przy pierwszym starcie

## Szybki start

Wymagany wyłącznie Docker ([Docker Desktop](https://www.docker.com/products/docker-desktop/)
/ Docker Engine + Compose v2).

```bash
git clone https://github.com/Datobit/PizzApp13.git
cd PizzApp13
docker compose up -d --build
```

Pierwsze uruchomienie buduje obrazy (kilka minut) i automatycznie tworzy schemat bazy
oraz importuje dane demonstracyjne. Po starcie:

| Usługa | Adres |
|---|---|
| Terminal zamówień | http://localhost:3000 |
| Panel obsługi (POS) | http://localhost:3006 |
| Panel kuchni | http://localhost:3006/kuchnia |
| Sesje i rozliczenia | http://localhost:3006/sesja |

Szczegółowa instrukcja krok po kroku (także dla systemów Windows i macOS):
[INSTRUKCJA-ODPALENIA.md](INSTRUKCJA-ODPALENIA.md).

## Architektura

```
┌────────────────────┐   ┌─────────────────────────┐
│  Terminal zamówień │   │  Panel POS / Kuchnia    │
│  Next.js 14 + tRPC │   │  Node.js (orders-viewer)│
│  port 3000         │   │  port 3006              │
└─────────┬──────────┘   └───────────┬─────────────┘
          │        Prisma ORM        │  mysql2
          └────────────┬─────────────┘
                       │
              ┌────────▼────────┐
              │  MariaDB 11.2   │
              │  wolumen Docker │
              └─────────────────┘
```

- **Next.js 14** (Pages Router) — formularz zamówień, React Query, Tailwind CSS, shadcn/ui
- **tRPC 10** — end-to-end typowane API z walidacją Zod
- **orders-viewer.cjs** — lekki serwer Node.js bez frameworka: panel POS, kuchnia, rozliczenia
- **Prisma 5** — schemat i migracje (`prisma db push` przy starcie kontenera)
- **MariaDB 11.2** — dane produkcyjne, healthcheck, wolumen trwały
- **docker/start-app.sh** — orkiestracja startu: oczekiwanie na bazę → migracja →
  warunkowy import danych → oba serwery

Dane demonstracyjne (4 miesiące ruchu: 2409 zamówień, 54 sesje, 1562 transakcje)
są w pełni zanonimizowane — projekt nie zawiera żadnych danych rzeczywistych klientów.

## Struktura projektu

```
├── src/                    # Next.js: formularz zamówień (React, tRPC, Tailwind)
│   ├── pages/              # UI terminala
│   └── server/api/routers/ # logika biznesowa (tRPC)
├── orders-viewer.cjs       # panel POS/kuchnia (Node.js, port 3006)
├── prisma/schema.prisma    # schemat bazy (11 modeli)
├── import-all-csv.cjs      # importer danych startowych (2 formaty CSV)
├── PizzApp13 database/     # dane demonstracyjne (CSV)
├── docker/                 # skrypty startowe kontenerów
├── docker-compose.yml      # mariadb + app, healthcheck, wolumeny
├── Dockerfile              # node:22-alpine, npm ci, next build
└── INSTRUKCJA-ODPALENIA.md # instrukcja dla nietechnicznych
```

## Konfiguracja

Wszystkie zmienne mają rozsądne domyślne wartości; nadpisz je plikiem `.env`
obok `docker-compose.yml`:

| Zmienna | Domyślnie | Opis |
|---|---|---|
| `APP_PORT` | `3000` | port terminala zamówień |
| `ORDERS_PORT` | `3006` | port panelu POS/kuchni |
| `DB_NAME` | `SmartPizzApp13` | nazwa bazy |
| `DB_USER` / `DB_PASSWORD` | `smartpizza` / `pizzapass123` | użytkownik bazy |
| `DB_EXPOSE` | `3306` | wystawienie portu bazy na host |
| `PRINTER_PORT` | `/dev/usb/lp0` | urządzenie drukarki termicznej |

Drukarka paragonów jest opcjonalna — włącza się ją odkomentowaniem bloku `devices`
w `docker-compose.yml` (szczegóły w komentarzu w pliku).

## Zarządzanie danymi

```bash
docker compose stop            # zatrzymanie (dane zostają)
docker compose start           # ponowny start
docker compose logs -f app     # logi aplikacji
docker compose exec app node import-all-csv.cjs   # re-import danych startowych
docker compose down -v         # pełny reset bazy do stanu z CSV
```

Import czyści tabele i ładuje dane z katalogu `PizzApp13 database/` — wyłącznie
przy pierwszym starcie (pusta baza), więc własne dane przetrwają restart.
Importer obsługuje dwa formaty CSV: standardowy RFC 4180 (pola escapowane `""`)
oraz eksporty z nieescapowanymi cudzysłowami wewnątrz pól JSON.

Dostosowanie menu, cen dowozu czy ulic: podmień pliki CSV w `PizzApp13 database/`
i wykonaj re-import, albo edytuj dane z poziomu panelu POS.

## Rozwój lokalny (bez pełnego Dockera)

```bash
npm install
docker compose up -d mariadb          # tylko baza w kontenerze
export DATABASE_URL="mysql://smartpizza:pizzapass123@localhost:3306/SmartPizzApp13"
npx prisma db push
npm run dev                # terminal zamówień (port 3000)
npm run orders-viewer      # panel POS (port 3006)
```

## Licencja

[MIT](LICENSE) — możesz używać, modyfikować i wdrażać komercyjnie.
Autor chętnie wspiera wdrożenia i adaptacje: [kontakt](https://github.com/Datobit).

## Autor

**Tobiasz Szala** — [Datobit](https://github.com/Datobit)

Projekt powstał jako system produkcyjny dla pizzerii, a następnie został
udostępniony jako otwarta wersja referencyjna z zanonimizowanymi danymi.
