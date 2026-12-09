#!/bin/sh
# Inicjalizacja bazy SmartPizzApp13 w kontenerze MariaDB.
# Uruchamiane automatycznie przez mariadb:11.2 przy PIERWSZYM starcie
# (katalog /docker-entrypoint-initdb.d).
#
# Baza i użytkownik są już utworzone przez zmienne środowiskowe MariaDB.
# Tutaj tworzymy tabele przez prisma db push (na BUILD-time schema),
# a dane importujemy z katalogu 'PizzApp13 database'/*.csv.

set -e
echo "[INIT] Tworzenie struktury tabel (prisma db push)..."
npx prisma db push --skip-generate --accept-data-loss

echo "[INIT] Import danych z CSV..."
node import-all-csv.cjs

echo "[INIT] Baza gotowa."
