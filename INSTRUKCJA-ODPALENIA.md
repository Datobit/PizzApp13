# Instrukcja odpalenia aplikacji (dla promotora / recenzenta)

To jest kompletne oprogramowanie dla pizzerii: terminal zamówień, panel obsługi,
panel kuchni i baza danych. Wszystko jest zapakowane w tzw. kontenery — to znaczy,
że nie musisz niczego instalować poza jednym programem: **Docker**. Reszta zrobi się sama.

Cała procedura to: zainstaluj Docker → pobierz projekt → wpisz jedną komendę. 15 minut.

---

## Krok 1. Zainstaluj Docker

Docker to program, który uruchamia aplikację w odizolowanym "pudełku" razem z wszystkim,
czego potrzebuje (bazą danych itd.). Dzięki temu nie instalujesz osobno Node.js, bazy ani
niczego innego.

**Windows:**
1. Wejdź na https://www.docker.com/products/docker-desktop/ i pobierz "Docker Desktop for Windows".
2. Uruchom pobrany instalator, klikaj Dalej (domyślne opcje są dobre). Przy końcu może
   poprosić o włączenie WSL2 i restart komputera — zgódź się.
3. Po restarcie uruchom Docker Desktop z menu Start. Ikona wieloryba w pasku zadań
   powinna być statyczna (nie "starting") — to znak, że jest gotowy.

**Mac:**
1. Ta sama strona: https://www.docker.com/products/docker-desktop/ — pobierz wersję dla
   swojego komputera (Apple Silicon = nowsze Maki z chipem M1/M2/M3/M4, Intel = starsze).
2. Otwórz pobrany plik .dmg i przeciągnij ikonę Docker do folderu Applications.
3. Uruchom Docker z Launchpada, zaakceptuj umowę. Wieloryb w pasku menu = gotowe.

**Linux:**
Zainstaluj Docker Engine + Compose według instrukcji swojej dystrybucji
(dla Ubuntu/Debian: https://docs.docker.com/engine/install/ubuntu/).
Jeśli przy dalszych krokach wyskoczy "permission denied" przy komendach docker,
wykonaj `sudo usermod -aG docker $USER`, wyloguj się, zaloguj ponownie i spróbuj dalej.

---

## Krok 2. Pobierz projekt

Potrzebujesz programu **Git** (do pobierania kodu z GitHuba):

- **Windows:** pobierz i zainstaluj https://git-scm.com/download/win
  (przez całą instalację klikaj Next — domyślne opcje są dobre).
- **Mac:** git już jest — przy pierwszym użyciu system sam poprosi o jego doinstalowanie.
- **Linux:** zwykle jest preinstalowany; jak nie, to `sudo apt install git` (Ubuntu/Debian).

Teraz pobierz projekt. Otwórz terminal:

- **Windows:** menu Start → wpisz "Git Bash" → Enter (albo PowerShell).
- **Mac:** Launchpad → "Terminal".

Wpisz po kolei (każdą linię zatwierdź Enterem):

```
git clone https://github.com/Datobit/PizzApp13.git
cd PizzApp13
```

Jeśli repozytorium jest prywatne, GitHub poprosi o login i hasło — skontaktuj się z autorem
aplikacji, żeby nadał Ci dostęp, albo poproś o spakowany folder projektu i rozpakuj go
(nie musisz wtedy używać gita — po prostu wejdź do rozpakowanego folderu w terminalu).

---

## Krok 3. Uruchom aplikację

W tym samym oknie terminala wpisz:

```
docker compose up -d --build
```

To jedyna komenda, którą musisz znać. Skrót myślowy: "pobierz wszystko, zbuduj, odpal".

**Pierwsze uruchomienie potrwa kilka minut** (3–8, zależnie od internetu i komputera) —
terminal pobierze i zbuduje aplikację. To normalne, zobaczysz dużo przewijającego się
tekstu. Za kolejnym razem start trwa sekundy.

Gdy komenda skończy (wróci zachęta do wpisywania), aplikacja już działa.

**Co się dzieje w tle (dla ciekawych):** przy pierwszym starcie baza danych sama się
tworzy i sama importuje dane pizzerii — menu, składniki, ulice, dzielnice, kierowców,
historyczne sesje i zamówienia. Nie musisz nic konfigurować.

---

## Krok 4. Sprawdź, że działa

Otwórz w przeglądarce (Chrome/Firefox/Edge — dowolna):

| Co | Adres |
|---|---|
| Formularz zamówień | http://localhost:3000 |
| Panel obsługi zamówień | http://localhost:3006 |
| Panel kuchni | http://localhost:3006/kuchnia |

Jeśli każda z tych stron się otwiera — wszystko działa.

Możesz też wrócić do terminala i wpisać `docker compose ps` — powinieneś zobaczyć dwa
wpisy ze statusem "Up" lub "Healthy".

---

## Na co dzień: uruchamianie, zatrzymywanie, reset

Wszystkie komendy wpisujesz w terminalu **w folderze projektu** (ten z plikiem
docker-compose.yml — czyli po `cd SmartPizzApp13`):

```
docker compose stop           # zatrzymaj aplikację (dane zostają)
docker compose start          # uruchom ponownie (szybko, bez budowania)
docker compose logs app       # zobacz logi aplikacji (przydatne gdy coś nie działa)
docker compose down -v        # KASOWANIE wszystkich danych i start od zera
```

Ostatnia komenda czyści bazę całkowicie — przy kolejnym uruchomieniu dane z plików CSV
zaimportują się od nowa, jak przy pierwszym starcie.

---

## Gdyby coś nie działało

1. **Wieloryb Docker nie uruchomiony** — jeśli komendy docker wypisują błąd połączenia,
   uruchom aplikację Docker Desktop i poczekaj, aż ikona przestanie się kręcić.
2. **Strony się nie otwierają** — poczekaj minutę i odśwież; przy pierwszym starcie
   aplikacja jeszcze importuje dane. Możesz podejrzeć postęp: `docker compose logs -f app`
   (wyjście przerwiesz Ctrl+C).
3. **Port zajęty** — błąd o "port already in use" oznacza, że coś innego używa portu 3000
   lub 3006. Zamknij program, który go zajmuje, albo poproś autora o zmianę portów.
4. **Drukarka paragonów** — aplikacja działa bez niej; drukarka termiczna USB (Xprinter)
   to opcja. Jak ją podłączysz, autor pokaże, gdzie w konfiguracji ją włączyć.
5. Nadal nie działa? Wyślij autorowi wynik komendy `docker compose logs app` — tam
   widać przyczynę.

---

## Krótkie podsumowanie (ściąga)

```
git clone https://github.com/Datobit/PizzApp13.git
cd PizzApp13
docker compose up -d --build
```

Potem: http://localhost:3000 — i to wszystko.
