document.addEventListener("DOMContentLoaded", () => {

  // ---------------------------
  // UTIL: LOAD HTML (header/footer)
  // ---------------------------
  function loadHTML(containerId, url, callback) {
    const container = document.getElementById(containerId);
    if (!container) return;

    fetch(url)
      .then(res => res.text())
      .then(html => {
        container.innerHTML = html;
        if (callback) callback();
      })
      .catch(err => console.error(`Errore nel caricamento ${url}:`, err));
  }

  // ---------------------------
  // HEADER + MENU (ACCESSIBILE)
  // Funziona sia con l'header scritto nella pagina (home)
  // sia con l'header caricato da header.html (altre pagine).
  // ---------------------------
  function initHeader() {
    const hamburger = document.querySelector('.hamburger');
    const navMenu = document.getElementById('nav-menu');

    if (!hamburger || !navMenu || hamburger.dataset.ready) return;
    hamburger.dataset.ready = 'true';

    const focusableSelector = 'a, button';

    const setMenu = (open) => {
      navMenu.classList.toggle('active', open);
      hamburger.classList.toggle('active', open);
      hamburger.setAttribute('aria-expanded', String(open));
      hamburger.setAttribute('aria-label', open ? 'Chiudi menu' : 'Apri menu');
    };

    // click sul cartello MENU
    hamburger.addEventListener('click', () => {
      setMenu(!navMenu.classList.contains('active'));
    });

    // click su un link -> chiude il menu
    navMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => setMenu(false));
    });

    // ESC chiude il menu
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setMenu(false);
    });

    // FOCUS TRAP (TAB dentro il menu aperto)
    document.addEventListener('keydown', (e) => {
      if (!navMenu.classList.contains('active')) return;
      if (e.key !== 'Tab') return;

      const focusable = navMenu.querySelectorAll(focusableSelector);
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    // Evidenzia nel menu la pagina in cui ci si trova (aria-current="page")
    const here = location.pathname.split('/').pop() || 'index.html';
    navMenu.querySelectorAll('a').forEach(link => {
      const href = (link.getAttribute('href') || '').split('#')[0];
      if (href && href === here) link.setAttribute('aria-current', 'page');
    });
  }

  if (document.getElementById('header-container')) {
    loadHTML('header-container', 'header.html', initHeader);
  } else {
    initHeader();
  }

  // ---------------------------
  // FOOTER
  // ---------------------------
  loadHTML('footer-container', 'footer.html');

  // ---------------------------
  // CAROSELLO (slide statiche scritte nell'HTML)
  // ---------------------------
  const carousel = document.querySelector('.carousel');
  const track = document.querySelector('.carousel-track');

  if (carousel && track) {
    const slides = Array.from(track.children);
    const prevButton = document.querySelector('.carousel-controls .prev');
    const nextButton = document.querySelector('.carousel-controls .next');
    const dotsBox = document.querySelector('.carousel-dots');
    let currentIndex = 0;

    // puntini di navigazione
    const dots = dotsBox
      ? slides.map((slide, i) => {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'carousel-dot';
          dot.setAttribute('aria-label', `Vai all’evento ${i + 1} di ${slides.length}`);
          dot.addEventListener('click', () => goTo(i));
          dotsBox.appendChild(dot);
          return dot;
        })
      : [];

    function goTo(index) {
      currentIndex = (index + slides.length) % slides.length;
      track.style.transform = `translateX(-${currentIndex * 100}%)`;

      slides.forEach((slide, i) => {
        const active = i === currentIndex;
        // le slide non visibili non si raggiungono con Tab e non vengono lette
        slide.toggleAttribute('inert', !active);
        slide.setAttribute('aria-hidden', String(!active));
      });

      dots.forEach((dot, i) => {
        dot.setAttribute('aria-current', String(i === currentIndex));
      });
    }

    if (prevButton) prevButton.addEventListener('click', () => goTo(currentIndex - 1));
    if (nextButton) nextButton.addEventListener('click', () => goTo(currentIndex + 1));

    // frecce della tastiera quando il focus è nel carosello
    carousel.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') goTo(currentIndex - 1);
      if (e.key === 'ArrowRight') goTo(currentIndex + 1);
    });

    // swipe con il dito (solo movimenti orizzontali)
    let startX = 0;
    let startY = 0;

    carousel.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });

    carousel.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        goTo(dx < 0 ? currentIndex + 1 : currentIndex - 1);
      }
    }, { passive: true });

    goTo(0);

    // "Scopri di più" apre il popup della slide
    track.querySelectorAll('.slide-more').forEach(button => {
      button.addEventListener('click', () => openEventModal(button.closest('.slide')));
    });
  }

  // ---------------------------
  // POPUP EVENTO
  // Il contenuto viene copiato dalla slide (testo completo in .slide-full).
  // ---------------------------
  const modal = document.getElementById('event-modal');
  const modalBody = document.getElementById('event-modal-body');
  const modalClose = modal ? modal.querySelector('.event-modal-close') : null;
  let lastFocused = null;

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function openEventModal(slide) {
    if (!modal || !modalBody || !slide) return;

    lastFocused = document.activeElement;
    modalBody.replaceChildren();

    const layout = makeEl('div', 'ev-modal-layout');

    // locandina
    const media = makeEl('div', 'ev-modal-media');
    const stick = makeEl('div', 'ev-modal-stick');
    media.appendChild(stick);
    const bg = slide.querySelector('.slide-bg');
    const poster = slide.querySelector('.slide-poster');
    if (bg) {
      const bgClone = bg.cloneNode(true);
      bgClone.className = 'ev-modal-bg';
      bgClone.loading = 'eager';
      stick.appendChild(bgClone);
    }
    if (poster) {
      const posterClone = poster.cloneNode(true);
      posterClone.className = 'ev-modal-poster';
      posterClone.loading = 'eager';
      stick.appendChild(posterClone);
    }

    // testi
    const text = makeEl('div', 'ev-modal-text');

    if (slide.dataset.category) {
      text.appendChild(makeEl('span', 'ev-chip', slide.dataset.category));
    }

    const title = slide.querySelector('.slide-title');
    const heading = makeEl('h3', '', title ? title.textContent : '');
    heading.id = 'event-modal-title';
    text.appendChild(heading);

    const sub = slide.querySelector('.slide-sub');
    if (sub) text.appendChild(makeEl('p', 'ev-sub', sub.textContent));

    const when = slide.querySelector('.slide-when');
    if (when) {
      const whenClone = when.cloneNode(true);
      whenClone.className = 'ev-when';
      text.appendChild(whenClone);
    }

    const full = slide.querySelector('.slide-full');
    if (full) {
      const fullClone = full.cloneNode(true);
      fullClone.removeAttribute('hidden');
      fullClone.className = 'ev-full';
      text.appendChild(fullClone);
    }

    layout.appendChild(media);
    layout.appendChild(text);
    modalBody.appendChild(layout);

    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('modal-open');

    const content = modal.querySelector('.event-modal-content');
    if (content) content.scrollTop = 0;
    if (modalClose) modalClose.focus();
  }

  function closeModal() {
    if (!modal || !modal.classList.contains('active')) return;

    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('modal-open');

    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);

  if (modal) {
    // clic fuori dalla finestra = chiude
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (!modal || !modal.classList.contains('active')) return;

    // ESC chiude il popup
    if (e.key === 'Escape') {
      closeModal();
      return;
    }

    // il focus resta dentro il popup
    if (e.key === 'Tab') {
      const focusable = modal.querySelectorAll('a[href], button:not([disabled])');
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // ---------------------------
  // COOKIE BANNER
  // ---------------------------
  const banner = document.getElementById('cookie-banner');
  const acceptBtn = document.getElementById('accept-cookies');
  const rejectBtn = document.getElementById('reject-cookies');

  let cookieChoice = null;
  try {
    cookieChoice = localStorage.getItem('cookieConsent');
  } catch (err) {
    // localStorage non disponibile (es. navigazione privata): il banner si mostra comunque
  }

  const saveChoice = (value) => {
    try {
      localStorage.setItem('cookieConsent', value);
    } catch (err) {
      // niente da fare: la scelta vale solo per questa visita
    }
    if (banner) banner.style.display = 'none';
  };

  if (!cookieChoice && banner) banner.style.display = 'flex';
  if (acceptBtn) acceptBtn.addEventListener('click', () => saveChoice('accepted'));
  if (rejectBtn) rejectBtn.addEventListener('click', () => saveChoice('rejected'));

  // ---------------------------
  // VIDEO CLICK PLAY/PAUSE
  // ---------------------------
  const video = document.getElementById('slide-video');

  if (video) {
    video.addEventListener('click', () => {
      video.paused ? video.play() : video.pause();
    });
  }

  // ---------------------------
  // ANIMAZIONI IMMAGINI
  // ---------------------------
  const images = document.querySelectorAll(".paragraph-image");

  if (images.length && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.3 });

    images.forEach(img => observer.observe(img));
  } else {
    images.forEach(img => img.classList.add("in-view"));
  }
});
