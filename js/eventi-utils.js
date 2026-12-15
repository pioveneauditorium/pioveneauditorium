/* =========================================================
   Funzioni condivise per le pagine con gli eventi.
   Sostituisce la libreria PapaParse (che veniva caricata da un CDN esterno).
   I dati degli eventi stanno nel file calendario/eventi.json (modificabile con Pages CMS), ospitato sul sito.
   Il lettore accetta anche il vecchio formato CSV.
========================================================= */

// Legge un testo CSV (con virgolette, virgole e a capo dentro i campi) e
// restituisce un elenco di oggetti, uno per riga, con le colonne dell'intestazione.
function parseCSV(text) {
  // Se il file è in formato JSON (calendario/eventi.json, gestito con Pages CMS) lo legge direttamente.
  if (/^\s*[\[{]/.test(String(text).replace(/^\uFEFF/, ''))) {
    let dati = JSON.parse(String(text).replace(/^\uFEFF/, ''));
    if (!Array.isArray(dati)) dati = Array.isArray(dati && dati.eventi) ? dati.eventi : [];
    return dati.filter(function (r) { return r && typeof r === 'object'; }).map(function (r) {
      const o = {};
      Object.keys(r).forEach(function (k) { o[k] = r[k] === null || r[k] === undefined ? '' : String(r[k]); });
      return o;
    });
  }
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  text = String(text).replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }

  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }

  const header = (rows.shift() || []).map(h => h.trim());

  return rows
    .filter(r => r.some(cell => cell.trim() !== ''))
    .map(r => {
      const obj = {};
      header.forEach((h, i) => { obj[h] = r[i] !== undefined ? r[i] : ''; });
      return obj;
    });
}

// Stessa forma d'uso di prima: leggiCSV(testo, { complete, error })
function leggiCSV(text, opts) {
  opts = opts || {};
  try {
    const data = parseCSV(text);
    if (opts.complete) opts.complete({ data: data });
    return { data: data };
  } catch (err) {
    if (opts.error) opts.error(err);
    else console.error('Errore lettura CSV:', err);
  }
}

// Rende "innocuo" un testo prima di inserirlo in una pagina (evita che venga letto come codice HTML)
function esc(value) {
  return String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// Accetta solo indirizzi http/https (blocca per esempio "javascript:..."); altrimenti restituisce ''
function safeUrl(value) {
  try {
    const url = new URL(String(value || '').trim(), window.location.href);
    return /^https?:$/.test(url.protocol) ? url.href : '';
  } catch (err) {
    return '';
  }
}

// Estrae l'identificativo di un video YouTube da un indirizzo (watch?v=... oppure youtu.be/...)
function youtubeId(value) {
  const m = String(value || '').match(/(?:youtu\.be\/|youtube\.com\/watch\?v=)([\w-]{6,})/);
  return m ? m[1] : '';
}
