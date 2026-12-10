import './commerce.js';
import {card, homeSlides, matchingProducts, results, shopLink, shopState} from './pages.js';

// Keep the links shared from the original storefront working.
if (/^#\/(?:shop(?:\?.*)?|about|contact)?$/.test(location.hash)) {
  location.replace(location.hash.slice(1));
}

for (const carousel of document.querySelectorAll('[data-carousel]')) {
  const slides = homeSlides;
  const frame = carousel.querySelector('.hero-image');
  const controls = carousel.querySelector('.hero-control');
  const playback = controls.querySelector('[data-play]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !motion.matches;
  let onscreen = true;
  let index = 0;
  let pending = 0;
  let timer;
  let nextImage;

  const load = index => {
    const image = new Image();
    image.src = slides[index].src;
    image.alt = slides[index].alt;
    return image;
  };

  function schedule() {
    clearTimeout(timer);
    if (playing && onscreen && !document.hidden) {
      timer = setTimeout(() => move(1), 4000);
    }
  }

  async function move(direction) {
    clearTimeout(timer);
    const destination = (index + direction + slides.length) % slides.length;
    const request = ++pending;
    const incoming = direction === 1 && nextImage ? nextImage : load(destination);
    try {
      await incoming.decode();
      if (request !== pending) return;
      frame.replaceChildren(incoming);
      incoming.animate([{opacity:.35}, {opacity:1}], motion.matches ? 0 : 380);
      index = destination;
      carousel.dataset.slideIndex = String(index);
      nextImage = load((index + 1) % slides.length);
    } catch {
      nextImage = null;
    }
    if (request === pending) schedule();
  }

  function setPlayback(enabled) {
    playing = enabled;
    playback.textContent = enabled ? 'Pause' : 'Play';
    playback.setAttribute('aria-label', enabled ? 'Pause slideshow' : 'Play slideshow');
    schedule();
  }

  controls.hidden = false;
  controls.addEventListener('click', event => {
    const step = event.target.closest('[data-slide]');
    if (step) move(Number(step.dataset.slide));
    if (event.target === playback) setPlayback(!playing);
  });
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    schedule();
  }).observe(carousel);
  nextImage = load(1);
  setPlayback(playing);
}

const search = document.querySelector('#search');
if (search) {
  const sort = document.querySelector('#sort');
  const categories = [...document.querySelectorAll('[data-category]')];
  const update = () => {
    const state = shopState(location.search);
    search.value = state.query;
    sort.value = state.sort;
    for (const category of categories) {
      const id = Number(category.dataset.category);
      const active = id === state.category;
      category.href = shopLink({...state, category: id}) + "#gear";
      category.classList.toggle('active', active);
      if (active) category.setAttribute('aria-current', 'page');
      else category.removeAttribute('aria-current');
    }
    document.querySelector('#result-count').textContent = `${matchingProducts(state).length} products`;
    document.querySelector('#results').innerHTML = results(state);
  };
  for (const category of categories) {
    category.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const state = shopState(location.search);
      const next = Number(category.dataset.category);
      if (state.category === next) return;
      history.pushState(null, '', shopLink({...state, category: next}) + location.hash);
      update();
    });
  }
  search.addEventListener('input', () => {
    history.replaceState(null, '', shopLink({...shopState(location.search), query: search.value}) + location.hash);
    update();
  });
  sort.addEventListener('change', () => {
    history.pushState(null, '', shopLink({...shopState(location.search), sort: sort.value}) + location.hash);
    update();
  });
  window.addEventListener('popstate', update);
  update();
}

const contactForm = document.querySelector('#contact-form');
contactForm?.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(contactForm);
  const subject = 'NBSS inquiry from ' + fields.get('name');
  const body = [fields.get('message'), '', fields.get('email'), fields.get('phone')].join('\n');
  location.href = `mailto:help@nbshipsupply.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

const localDate = document.querySelector('[data-local-date]');
const localTime = document.querySelector('[data-local-time]');
const newBedfordDate = new Intl.DateTimeFormat('en-US', {dateStyle:'full', timeZone:'America/New_York'});
const newBedfordTime = new Intl.DateTimeFormat('en-US', {hour:'2-digit', minute:'2-digit', hour12:false, timeZone:'America/New_York'});
function updateClock() {
  const now = new Date();
  localDate.textContent = newBedfordDate.format(now);
  localTime.textContent = newBedfordTime.format(now);
}
updateClock();
setInterval(updateClock, 15000);

const searchPage = document.querySelector('#store-search');
if (searchPage) {
  const query = new URLSearchParams(location.search).get('q')?.trim() || '';
  searchPage.value = query;
  if (query) {
    const matches = matchingProducts({query});
    document.querySelector('#search-page-results').innerHTML = matches.length
      ? `<p class="result-count">${matches.length} products</p><div class="product-grid">${matches.map(card).join('')}</div>`
      : '<p class="result-count">No matching products. Try another search.</p>';
  }
}
