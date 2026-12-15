const events = {};

// limiti calendario
const today = new Date();
const minYear = today.getFullYear();
const minMonth = today.getMonth();

let maxYear = minYear;
let maxMonth = minMonth;

// Fetch CSV
fetch('calendario/eventi.json')
  .then(response => response.text())
  .then(csvText => {
    leggiCSV(csvText, {
      header: true,
      skipEmptyLines: true,
      complete: function(results) {

        results.data.forEach(row => {
          const date = row.Data?.trim();
          const tipo = row.Tipo?.trim() || '';

          if (!date) return;

          if (!events[date]) {
            events[date] = [];
          }

          events[date].push({
            time: row.Orario?.trim(),
            title: row.Titolo?.trim(),
            description: row.Descrizione?.trim(),
            image: row.Immagine?.trim(),
            linkBiglietti: row.linkBiglietti?.trim(),
            trailer: row.Trailer?.trim(),
            tipo
          });
        });

        // calcolo ultimo mese con eventi
        Object.keys(events).forEach(dateStr => {
          const d = new Date(dateStr);
          if (d > new Date(maxYear, maxMonth)) {
            maxYear = d.getFullYear();
            maxMonth = d.getMonth();
          }
        });

        generateJSONLD();
        renderCalendar();
      }
    });
  })
  .catch(error => console.error('Errore CSV:', error));

let currentDate = new Date();
let currentMonth = currentDate.getMonth();
let currentYear = currentDate.getFullYear();

const monthNames = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
const weekdays = ['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato','Domenica'];

function renderCalendar() {
  const eventBox = document.getElementById('event-box');
  eventBox.innerHTML = '<em>Seleziona un giorno</em>';
  eventBox.style.display = 'none';

  const firstDay = new Date(currentYear, currentMonth, 1);
  const lastDay = new Date(currentYear, currentMonth + 1, 0);
  const today = new Date();
  today.setHours(0,0,0,0);

  document.getElementById('calendar-title').textContent =
    `Eventi di ${monthNames[currentMonth]} ${currentYear}`;

  let html = '';

  // header giorni
  weekdays.forEach(d => {
    html += `<div class="day">${d.slice(0,3)}</div>`;
  });

  const firstDayOfWeek = (firstDay.getDay() + 6) % 7;
  for (let i = 0; i < firstDayOfWeek; i++) {
    html += `<div class="day"></div>`;
  }

  for (let day = 1; day <= lastDay.getDate(); day++) {
    const dateStr = `${currentYear}-${(currentMonth+1).toString().padStart(2,'0')}-${day.toString().padStart(2,'0')}`;
    const dateObj = new Date(dateStr);

    const isPast = dateObj < today;
    const hasEvents = !!events[dateStr];

    let classes = 'day';
    let style = '';

    if (isPast) classes += ' past-day';

    if (hasEvents) {
      const tipoColori = {
        'CINEMA': '#FFD300',
        'TEATRO': 'purple',
        'MUSICA': 'orange',
        'JUNIOR': '#4CAF50',
        'DEFAULT': 'lightgray'
      };

      const tipi = events[dateStr].map(e => e.tipo.toUpperCase());
      const unici = [...new Set(tipi)];
      const colori = unici.map(t => tipoColori[t] || tipoColori['DEFAULT']);

      if (colori.length === 1) {
        style = `background:${colori[0]}`;
      } else {
        const step = 100 / colori.length;
        const gradient = colori.map((c,i)=>
          `${c} ${i*step}% ${(i+1)*step}%`
        ).join(',');

        style = `background:linear-gradient(to right, ${gradient})`;
      }
    }

    const clickable = (!isPast && hasEvents) ? `data-date="${dateStr}"` : '';
    const focusable = (!isPast && hasEvents) ? 'tabindex="0" role="button"' : '';
    const aria = (!isPast && hasEvents) ? `aria-label="Eventi il giorno ${day}"` : '';

    html += `<div 
      class="${classes}" 
      style="${style}" 
      ${clickable}
      ${focusable}
      ${aria}
    >${day}</div>`;
  }

  document.getElementById('calendar').innerHTML = html;

  // bottoni mese
  const prevBtn = document.getElementById('prev-month');
  const nextBtn = document.getElementById('next-month');

  prevBtn.disabled = currentYear < minYear || (currentYear === minYear && currentMonth <= minMonth);
  nextBtn.disabled = currentYear > maxYear || (currentYear === maxYear && currentMonth >= maxMonth);
}

function showEvent(date) {
  const dayEvents = events[date];
  const box = document.getElementById('event-box');

  if (!dayEvents) {
    box.innerHTML = 'Nessun evento';
    box.style.display = 'flex';
    return;
  }

  let html = '';

  dayEvents.forEach(ev => {
    html += `
      <div class="event-main">
        <div class="event-left">
          ${ev.image && safeUrl(ev.image) ? `<img src="${esc(safeUrl(ev.image))}" alt="${esc(ev.title)}">` : ''}
        </div>
        <div class="event-right">
          <h3>${esc(ev.title)}</h3>
          <p><strong>${esc(date)}</strong> • ${esc(ev.time)}</p>
<p>${esc(ev.description||'').replace(/\n/g,'<br>')}</p>

${ev.trailer && safeUrl(ev.trailer) ? `<p><a href="${esc(safeUrl(ev.trailer))}" target="_blank" rel="noopener" class="cta-button">▶ Guarda il trailer su YouTube</a></p>` : ''}

${ev.linkBiglietti && safeUrl(ev.linkBiglietti) ? `<a href="${esc(safeUrl(ev.linkBiglietti))}" target="_blank" rel="noopener" class="cta-button">Prenota</a>` : ''}
        </div>
      </div>
    `;
  });

  box.innerHTML = html;
  box.style.display = 'flex';
}

function generateJSONLD() {
  const arr = [];

  Object.keys(events).forEach(d => {
    events[d].forEach(e => {
      arr.push({
        "@type": "Event",
        "name": e.title,
        "startDate": `${d}T${e.time||"20:30"}`
      });
    });
  });

  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.text = JSON.stringify(arr);
  document.head.appendChild(script);
}

document.addEventListener('DOMContentLoaded', () => {
  const cal = document.getElementById('calendar');

  // click
  cal.addEventListener('click', e => {
    if (e.target.dataset.date) {
      document.querySelectorAll('.day').forEach(d => d.classList.remove('selected'));
      e.target.classList.add('selected');
      showEvent(e.target.dataset.date);
    }
  });

  // tastiera (Enter / Space)
  cal.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.date) {
      e.preventDefault();
      e.target.click();
    }
  });

  document.getElementById('prev-month').onclick = () => {
    currentMonth--;
    if (currentMonth < 0) { currentMonth = 11; currentYear--; }
    renderCalendar();
  };

  document.getElementById('next-month').onclick = () => {
    currentMonth++;
    if (currentMonth > 11) { currentMonth = 0; currentYear++; }
    renderCalendar();
  };
});