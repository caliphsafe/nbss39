import './commerce.js';
import {card, collectionLabel, matchingProducts, results, shopHeroImage, shopLink, shopState} from './pages.js';

// Keep the links shared from the original storefront working.
if (/^#\/(?:shop(?:\?.*)?|about|contact)?$/.test(location.hash)) {
  location.replace(location.hash.slice(1));
}

const masthead = document.querySelector('.masthead');
function updateNavigation() {
  masthead.classList.toggle('pinned', window.scrollY > 0);
}
updateNavigation();
window.addEventListener('scroll', updateNavigation, {passive:true});
window.addEventListener('pageshow', updateNavigation);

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
      category.href = shopLink({...state, category: id, collection: ''}) + "#gear";
      category.classList.toggle('active', active);
      if (active) category.setAttribute('aria-current', 'page');
      else category.removeAttribute('aria-current');
    }
    document.querySelector('#active-category').textContent = state.category ? categories.find(a => Number(a.dataset.category) === state.category).textContent : collectionLabel(state.collection) || 'Gear';
    document.querySelector('#shop-title').textContent = collectionLabel(state.collection) || (state.category ? categories.find(a => Number(a.dataset.category) === state.category).textContent : 'Shop all');
    const hero = shopHeroImage(state);
    const heroImage = document.querySelector('.collection-hero img');
    if (heroImage.getAttribute('src') !== hero.src) heroImage.src = hero.src;
    heroImage.alt = hero.alt;
    document.querySelector('#result-count').textContent = `${matchingProducts(state).length} products`;
    document.querySelector('#results').innerHTML = results(state);
  };
  for (const category of categories) {
    category.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const state = shopState(location.search);
      const next = Number(category.dataset.category);
      if (state.category === next && !state.collection) return;
      history.pushState(null, '', shopLink({...state, category: next, collection: ''}) + '#gear');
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
  const body = [fields.get('message'), '', fields.get('email')].join('\n');
  location.href = `mailto:help@nbshipsupply.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

const chandleryForm = document.querySelector('#chandlery-form');
chandleryForm?.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(chandleryForm);
  const subject = 'Chandlery inquiry from ' + fields.get('name');
  const body = [
    'Name: ' + fields.get('name'),
    'Email: ' + fields.get('email'),
    'Boat, crew, or business: ' + (fields.get('organization').trim() || 'Not provided'),
    '',
    fields.get('message')
  ].join('\n');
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
