const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

// Funkcja do konwersji daty z ISO do MySQL format
function convertDate(isoDate) {
  if (!isoDate || isoDate === 'NULL') return null;
  // Usuń 'Z' i zamień 'T' na spację
  return isoDate.replace('Z', '').replace('T', ' ');
}

// Pola CSV z eksportu mogą zawierać literał 'NULL' zamiast pustej wartości
function cleanNum(val) {
  if (val === undefined || val === null || val === '' || val === 'NULL') return null;
  const n = parseFloat(val);
  return isNaN(n) ? null : n;
}

async function importCSV() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'mariadb',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'smartpizza',
    password: process.env.DB_PASSWORD || 'pizzapass123',
    database: process.env.DB_NAME || 'SmartPizzApp13',
    multipleStatements: true
  });

  try {
    console.log('[CONNECT] Połączono z bazą danych\n');

    // Wyłącz foreign key checks
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');

    // Wyczyść istniejące dane
    console.log('[CLEAN] Czyszczenie tabel...');
    await connection.query('TRUNCATE TABLE zamowienia');
    await connection.query('TRUNCATE TABLE transakcje');
    await connection.query('TRUNCATE TABLE sesje');
    await connection.query('TRUNCATE TABLE relacja_skladniki');
    await connection.query('TRUNCATE TABLE menu_pizza');
    await connection.query('TRUNCATE TABLE skladniki');
    await connection.query('TRUNCATE TABLE napoje');
    await connection.query('TRUNCATE TABLE pozycje_extra');
    await connection.query('TRUNCATE TABLE ulice');
    await connection.query('TRUNCATE TABLE dzielnice');
    await connection.query('TRUNCATE TABLE kierowcy');
    console.log(' Tabele wyczyszczone\n');

    // Dane źródłowe pizzerii (katalog z danymi startowymi)
    const csvDir = path.join(__dirname, 'PizzApp13 database');
    console.log(' Zródło danych: ' + csvDir);

    // 1. Importuj dzielnice
    console.log('[IMPORT] Importowanie dzielnic...');
    const dzielnice = fs.readFileSync(path.join(csvDir, 'dzielnice.csv'), 'utf-8')
      .split('\n')
      .slice(1)
      .filter(line => line.trim())
      .map(line => {
        const [id, cena] = line.replace(/"/g, '').split(',');
        return [parseInt(id), parseFloat(cena)];
      });
    
    for (const [id, cena] of dzielnice) {
      await connection.query('INSERT INTO dzielnice (id, cena_dzielnica) VALUES (?, ?)', [id, cena]);
    }
    console.log(` Zaimportowano ${dzielnice.length} dzielnic\n`);

    // 2. Importuj kierowców
    console.log('[IMPORT] Importowanie kierowców...');
    const kierowcy = fs.readFileSync(path.join(csvDir, 'kierowcy.csv'), 'utf-8')
      .split('\n')
      .slice(1)
      .filter(line => line.trim())
      .map(line => {
        const [id, nazwa] = line.replace(/"/g, '').split(',');
        return [parseInt(id), nazwa];
      });
    
    for (const [id, nazwa] of kierowcy) {
      await connection.query('INSERT INTO kierowcy (id, nazwa) VALUES (?, ?)', [id, nazwa]);
    }
    console.log(` Zaimportowano ${kierowcy.length} kierowców\n`);

    // 3. Importuj ulice
    console.log('[IMPORT] Importowanie ulic...');
    const uliceContent = fs.readFileSync(path.join(csvDir, fs.existsSync(path.join(csvDir, 'ulice.csv')) ? 'ulice.csv' : 'ulica.csv'), 'utf-8');
    const uliceLines = uliceContent.split('\n').slice(1).filter(line => line.trim());
    
    let uliceCount = 0;
    for (const line of uliceLines) {
      const match = line.match(/"([^"]*)","([^"]*)","([^"]*)","([^"]*)","([^"]*)","([^"]*)","([^"]*)","([^"]*)"/);
      if (match) {
        const [_, id, miejscowosc, ulica, numer, x, y, id_dzielnica, dzielnica_nazwa] = match;
        await connection.query(
          'INSERT INTO ulice (id, miejscowosc, ulica, numer, x, y, id_dzielnica, dzielnica_nazwa) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [
            parseInt(id) || null,
            miejscowosc || null,
            ulica || null,
            numer || null,
            x ? parseInt(x) : null,
            y ? parseInt(y) : null,
            id_dzielnica ? parseInt(id_dzielnica) : null,
            dzielnica_nazwa || null
          ]
        );
        uliceCount++;
      }
    }
    console.log(` Zaimportowano ${uliceCount} ulic\n`);

    // 4. Importuj pizze
    console.log('[IMPORT] Importowanie pizz...');
    const pizze = fs.readFileSync(path.join(csvDir, 'menu_pizza.csv'), 'utf-8')
      .split('\n')
      .slice(1)
      .filter(line => line.trim())
      .map(line => {
        const [id, nazwa, cena_mala, cena_srednia, cena_duza] = line.replace(/"/g, '').split(',');
        return [parseInt(id), nazwa, parseFloat(cena_mala), parseFloat(cena_srednia), parseFloat(cena_duza)];
      });
    
    for (const [id, nazwa, cena_mala, cena_srednia, cena_duza] of pizze) {
      await connection.query(
        'INSERT INTO menu_pizza (id, nazwa, cena_mala, cena_srednia, cena_duza) VALUES (?, ?, ?, ?, ?)',
        [id, nazwa, cena_mala, cena_srednia, cena_duza]
      );
    }
    console.log(` Zaimportowano ${pizze.length} pizz\n`);

    // 5. Importuj składniki
    console.log('[IMPORT] Importowanie składników...');
    const skladniki = fs.readFileSync(path.join(csvDir, 'skladniki.csv'), 'utf-8')
      .split('\n')
      .slice(1)
      .filter(line => line.trim())
      .map(line => {
        const [id, nazwa, cena_srednia, cena_duza] = line.replace(/"/g, '').split(',');
        return [parseInt(id), nazwa, parseFloat(cena_srednia), parseFloat(cena_duza)];
      });
    
    for (const [id, nazwa, cena_srednia, cena_duza] of skladniki) {
      await connection.query(
        'INSERT INTO skladniki (id, nazwa, cena_srednia, cena_duza) VALUES (?, ?, ?, ?)',
        [id, nazwa, cena_srednia, cena_duza]
      );
    }
    console.log(` Zaimportowano ${skladniki.length} składników\n`);

    // 6. Importuj relacje pizza-składnik
    console.log('[IMPORT] Importowanie relacji pizza-składnik...');
    const pizzaSkladnik = fs.readFileSync(path.join(csvDir, fs.existsSync(path.join(csvDir, 'relacja_skladniki.csv')) ? 'relacja_skladniki.csv' : 'pizza_skladnik.csv'), 'utf-8')
      .split('\n')
      .slice(1)
      .filter(line => line.trim())
      .map(line => {
        const [id_pizza, id_skladnik] = line.replace(/"/g, '').split(',');
        return [parseInt(id_pizza), parseInt(id_skladnik)];
      });
    
    for (const [id_pizza, id_skladnik] of pizzaSkladnik) {
      await connection.query(
        'INSERT INTO relacja_skladniki (id_pizza, id_skladnik) VALUES (?, ?)',
        [id_pizza, id_skladnik]
      );
    }
    console.log(` Zaimportowano ${pizzaSkladnik.length} relacji pizza-składnik\n`);

    // 7. Importuj napoje
    console.log('[IMPORT] Importowanie napojów...');
    const napoje = fs.readFileSync(path.join(csvDir, 'napoje.csv'), 'utf-8')
      .split('\n')
      .slice(1)
      .filter(line => line.trim())
      .map(line => {
        const [id, nazwa, cena] = line.replace(/"/g, '').split(',');
        return [parseInt(id), nazwa, parseFloat(cena)];
      });
    
    for (const [id, nazwa, cena] of napoje) {
      await connection.query(
        'INSERT INTO napoje (id, nazwa, cena) VALUES (?, ?, ?)',
        [id, nazwa, cena]
      );
    }
    console.log(` Zaimportowano ${napoje.length} napojów\n`);

    // 8. Importuj pozycje extra
    console.log('[IMPORT] Importowanie pozycji extra...');
    await connection.query('TRUNCATE TABLE pozycje_extra'); // Wyczyść wcześniej dodane
    const pozycjeExtra = fs.readFileSync(path.join(csvDir, 'pozycje_extra.csv'), 'utf-8')
      .split('\n')
      .slice(1)
      .filter(line => line.trim())
      .map(line => {
        const [id, nazwa, cena] = line.replace(/"/g, '').split(',');
        return [parseInt(id), nazwa, parseFloat(cena)];
      });
    
    for (const [id, nazwa, cena] of pozycjeExtra) {
      await connection.query(
        'INSERT INTO pozycje_extra (id, nazwa, cena) VALUES (?, ?, ?)',
        [id, nazwa, cena]
      );
    }
    console.log(` Zaimportowano ${pozycjeExtra.length} pozycji extra\n`);

    // 9. Importuj sesje
    console.log('[IMPORT] Importowanie sesji...');
    const sesjeContent = fs.readFileSync(path.join(csvDir, 'sesje.csv'), 'utf-8');
    const sesjeLines = sesjeContent.split('\n').slice(1).filter(line => line.trim());
    
    let sesjeCount = 0;
    for (const line of sesjeLines) {
      // Parsowanie z uwzględnieniem podwójnych cudzysłowów w polach
      const parts = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        const nextChar = line[i + 1];
        
        if (char === '"') {
          if (inQuotes && nextChar === '"') {
            current += '"';
            i++; // Pomiń następny cudzysłów
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === ',' && !inQuotes) {
          parts.push(current);
          current = '';
        } else {
          current += char;
        }
      }
      parts.push(current);
      
      if (parts.length >= 6) {
        const [id, kierowca_id, data_otwarcia, data_zamkniecia, saldo_koncowe, status] = parts;
        await connection.query(
          'INSERT INTO sesje (id, kierowca_id, data_otwarcia, data_zamkniecia, saldo_koncowe, status) VALUES (?, ?, ?, ?, ?, ?)',
          [
            parseInt(id),
            parseInt(kierowca_id),
            convertDate(data_otwarcia),
            convertDate(data_zamkniecia),
            cleanNum(saldo_koncowe),
            status
          ]
        );
        sesjeCount++;
      }
    }
    console.log(` Zaimportowano ${sesjeCount} sesji\n`);

    // 10. Importuj transakcje
    console.log('[IMPORT] Importowanie transakcji...');
    const transakcjeContent = fs.readFileSync(path.join(csvDir, 'transakcje.csv'), 'utf-8');
    const transakcjeLines = transakcjeContent.split('\n').slice(1).filter(line => line.trim());
    
    let transakcjeCount = 0;
    for (const line of transakcjeLines) {
      const parts = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        const nextChar = line[i + 1];
        
        if (char === '"') {
          if (inQuotes && nextChar === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === ',' && !inQuotes) {
          parts.push(current);
          current = '';
        } else {
          current += char;
        }
      }
      parts.push(current);
      
      if (parts.length >= 6) {
        const [id, sesja_id, typ, kwota, forma_platnosci, opis, data_utworzenia] = parts;
        // CSV z pełnej bazy ma kolumnę forma_platnosci; starszy CSV jej nie ma
        const hasForma = parts.length >= 7;
        const opisVal = hasForma ? opis : forma_platnosci;
        const dataVal = hasForma ? data_utworzenia : opis;
        await connection.query(
          'INSERT INTO transakcje (id, sesja_id, typ, kwota, forma_platnosci, opis, data_utworzenia) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [
            parseInt(id),
            parseInt(sesja_id),
            typ,
            cleanNum(kwota),
            hasForma ? (forma_platnosci || 'manualny') : 'manualny',
            opisVal || null,
            convertDate(dataVal)
          ]
        );
        transakcjeCount++;
      }
    }
    console.log(` Zaimportowano ${transakcjeCount} transakcji\n`);

    // 11. Importuj zamówienia
    console.log('[IMPORT] Importowanie zamówień...');
    const zamowieniaContent = fs.readFileSync(path.join(csvDir, 'zamowienia.csv'), 'utf-8');
    const zamowieniaLines = zamowieniaContent.split('\n').slice(1).filter(line => line.trim());
    
    let zamowieniaCount = 0;
    // Parser obsługujący oba formaty CSV:
    //  - format A (klasyczny, RFC): cudzysłowy escapowane podwójnie (""), pola ujęte w "..."
    //  - format B (uszkodzony eksport): nieescapowane cudzysłowy w JSON ("nazwa":"napoje 0,85") —
    //    split po '","', środka (pizze/sosy/napoj/pozycje_extra) nie da się tak rozdzielić,
    //    dlatego rekonstrukcja przez liczenie głębokości nawiasów {} [].
    // Wykrywanie formatu: klasyczny parser testujemy pierwszy — weryfikujemy, że JSON-y parsują.
    function parseLineClassic(line) {
      const parts = []; let cur = ''; let q = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i], n = line[i + 1];
        if (c === '"') {
          if (q && n === '"') { cur += '"'; i++; } else q = !q;
        } else if (c === ',' && !q) { parts.push(cur); cur = ''; }
        else cur += c;
      }
      parts.push(cur);
      return parts;
    }
    for (const line of zamowieniaLines) {
      let parts = parseLineClassic(line);
      let formatOk = parts.length === 16;
      if (formatOk) {
        // walidacja: pola JSON muszą się parsować, inaczej to format B (uszkodzony eksport)
        try {
          if (parts[3] && parts[3] !== 'NULL') JSON.parse(parts[3]);
          if (parts[4] && parts[4] !== 'NULL') JSON.parse(parts[4]);
          if (parts[6] && parts[6] !== 'NULL') JSON.parse(parts[6]);
        } catch (e) { formatOk = false; }
      }
      if (!formatOk) {
        // --- format B: eksport z nieescapowanymi cudzysłowami w JSON ---
        const raw = line.replace(/^"/, '').replace(/"$/, '');
        const seg = raw.split('","');
        if (seg.length < 14) continue;
        const idB = seg[0];
        const tailB = seg.slice(-9);
        const midSegs = seg.slice(3, seg.length - 9);
        const mid = midSegs.join('","');
        const fields = [];
        let cur = ''; let depth = 0;
        for (let i = 0; i < mid.length; i++) {
          if (depth === 0 && mid.slice(i, i + 3) === '","') {
            fields.push(cur); cur = ''; i += 2; continue;
          }
          const c = mid[i];
          cur += c;
          if (c === '{' || c === '[') depth++;
          else if (c === '}' || c === ']') depth--;
        }
        fields.push(cur);
        if (fields.length !== 4) {
          console.log(` [WARN] Zamówienie id=${idB}: środek ma ${fields.length} pól (oczekiwano 4) — pomijam`);
          continue;
        }
        parts = [idB, seg[1], seg[2], fields[0], fields[1], fields[2], fields[3], ...tailB];
      }
      if (parts.length !== 16) continue;
      const [id, telefon, adres, pizze, sosy, napoj, pozycje_extra, platnosc, cena_calkowita, created_at, is_kupony, typ_zamowienia, skladniki, sesja_id, status_kuchnia, updated_at] = parts;
      const cleanVal = (v) => (v === 'NULL' || v === '' || v === undefined ? null : v);

      await connection.query(
        'INSERT INTO zamowienia (id, telefon, adres, pizze, sosy, napoj, pozycje_extra, platnosc, cena_calkowita, created_at, is_kupony, typ_zamowienia, skladniki, sesja_id, status_kuchnia, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          parseInt(id),
          cleanVal(telefon),
          cleanVal(adres),
          cleanVal(pizze),
          cleanVal(sosy),
          cleanVal(napoj),
          cleanVal(pozycje_extra),
          cleanVal(platnosc),
          cleanNum(cena_calkowita),
          convertDate(cleanVal(created_at)),
          is_kupony ? parseInt(is_kupony) : 0,
          cleanVal(typ_zamowienia),
          cleanVal(skladniki),
          sesja_id && sesja_id !== 'NULL' ? parseInt(sesja_id) : null,
          cleanVal(status_kuchnia) || 'do_przygotowania',
          convertDate(cleanVal(updated_at)) || new Date()
        ]
      );
      zamowieniaCount++;
    }
    console.log(` Zaimportowano ${zamowieniaCount} zamówień\n`);

    // Włącz z powrotem foreign key checks
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log(' Import zakończony pomyślnie!');
    console.log('\n[STATS] Podsumowanie:');
    console.log(`- Dzielnice: ${dzielnice.length}`);
    console.log(`- Kierowcy: ${kierowcy.length}`);
    console.log(`- Ulice: ${uliceCount}`);
    console.log(`- Pizze: ${pizze.length}`);
    console.log(`- Składniki: ${skladniki.length}`);
    console.log(`- Pizza-składnik: ${pizzaSkladnik.length}`);
    console.log(`- Napoje: ${napoje.length}`);
    console.log(`- Pozycje extra: ${pozycjeExtra.length}`);
    console.log(`- Sesje: ${sesjeCount}`);
    console.log(`- Transakcje: ${transakcjeCount}`);
    console.log(`- Zamówienia: ${zamowieniaCount}`);

  } catch (error) {
    console.error(' Błąd podczas importu:', error);
  } finally {
    await connection.end();
  }
}

importCSV();
