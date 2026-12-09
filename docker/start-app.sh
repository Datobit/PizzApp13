#!/bin/bash
# Start kontenera aplikacji:
# 1. Czeka aż MariaDB będzie osiągalna
# 2. Tworzy tabele (prisma db push) jeśli trzeba
# 3. Importuje dane z CSV jeśli baza jest pusta
# 4. Startuje orders-viewer (port 3006) i Next.js (port 3000)

set -e

DB_HOST="${DB_HOST:-mariadb}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-smartpizza}"
DB_PASSWORD="${DB_PASSWORD:-pizzapass123}"
DB_NAME="${DB_NAME:-SmartPizzApp13}"

export DATABASE_URL="mysql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}"

echo "[APP] Czekam na bazę danych ${DB_HOST}:${DB_PORT}..."
until node -e "
const net = require('net');
const s = net.connect(${DB_PORT}, '${DB_HOST}');
s.on('connect', () => process.exit(0));
s.on('error', () => process.exit(1));
setTimeout(() => process.exit(1), 2000);
" 2>/dev/null; do
  echo "[APP] Baza jeszcze nie gotowa — ponawiam za 3 s..."
  sleep 3
done
echo "[APP] Baza osiągalna."

echo "[APP] Synchronizuję strukturę tabel (prisma db push)..."
npx prisma db push --skip-generate --accept-data-loss

# Import danych tylko raz — przy pierwszym uruchomieniu (gdy menu_pizza jest puste)
NEED_IMPORT=$(node -e "
const mysql = require('mysql2/promise');
(async () => {
  try {
    const c = await mysql.createConnection({host:'${DB_HOST}',port:${DB_PORT},user:'${DB_USER}',password:'${DB_PASSWORD}',database:'${DB_NAME}'});
    const [rows] = await c.query('SELECT COUNT(*) as n FROM menu_pizza');
    console.log(rows[0].n === 0 ? 'yes' : 'no');
    await c.end();
  } catch (e) { console.log('yes'); }
})();
")
if [ "$NEED_IMPORT" = "yes" ]; then
  echo "[APP] Baza pusta — importuję dane startowe..."
  node import-all-csv.cjs
else
  echo "[APP] Baza zawiera już dane — pomijam import."
fi

echo "[APP] Startuję orders-viewer (port 3006)..."
node orders-viewer.cjs &
ORDERS_PID=$!

echo "[APP] Startuję Next.js (port 3000)..."
npx next start -p 3000 &
NEXT_PID=$!

trap 'kill $ORDERS_PID $NEXT_PID 2>/dev/null' TERM INT
wait -n $ORDERS_PID $NEXT_PID
