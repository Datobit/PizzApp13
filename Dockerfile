# Dockerfile dla SmartPizzApp13
# Buduje: aplikację Next.js (port 3000) + panel zamówień orders-viewer (port 3006)
#
# Uwaga: obraz zawiera node_modules z better-sqlite3 (wymaga kompilacji),
# dlatego jest pojedynczy stage — bez kopiowania standalone.

FROM node:22-alpine

WORKDIR /app

# OpenSSL dla Prisma + bash dla skryptów startowych
RUN apk add --no-cache openssl bash

# Zależności (z devDependencies — potrzebne do prisma db push i buildu)
COPY package.json package-lock.json ./
RUN npm ci

# Kod źródłowy
COPY . .

# Prisma Client + build aplikacji
RUN npx prisma generate && npm run build

# Skrypt inicjalizacji bazy (uruchamiany w kontenerze mariadb)
COPY docker/init-db.sh /docker-entrypoint-initdb.d/init-db.sh

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

EXPOSE 3000 3006

CMD ["bash", "docker/start-app.sh"]
