import './commerce.js';
import {card, collectionLabel, matchingProducts, results, shopLink, shopState} from './pages.js';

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
  const size = document.querySelector('#size-filter');
  const categories = [...document.querySelectorAll('[data-collection]')];
  const update = () => {
    const state = shopState(location.search);
    search.value = state.query;
    sort.value = state.sort;
    size.value = state.size;
    for(const key of ['color','stock','max'])document.querySelector('#'+key+'-filter').value=state[key];
    for (const link of categories) {
      const collection = link.dataset.collection;
      const active = collection === state.collection;
      link.href = shopLink({...state, collection}) + '#gear';
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    document.querySelector('#active-category').textContent = collectionLabel(state.collection) || 'All Gear';
    document.querySelector('#result-count').textContent = `${matchingProducts(state).length} products`;
    document.querySelector('#results').innerHTML = results(state);
  };
  for (const link of categories) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const state = shopState(location.search);
      const collection = state.collection === link.dataset.collection ? '' : link.dataset.collection;
      history.pushState(null, '', shopLink({...state, collection}) + '#gear');
      update();
      if (link.classList.contains('category-tile')) document.querySelector('#gear').scrollIntoView();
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
  size.addEventListener('change', () => {
    history.pushState(null, '', shopLink({...shopState(location.search), size:size.value}) + '#gear');
    update();
  });
  for(const key of ['color','stock','max'])document.querySelector('#'+key+'-filter').addEventListener('change',event=>{history.pushState(null,'',shopLink({...shopState(location.search),[key]:event.target.value})+'#gear');update();});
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
  const renderSearch=()=>{
    const query=searchPage.value.trim();
    const matches = query?matchingProducts({query}):[];
    document.querySelector('#search-page-results').innerHTML = matches.length
      ? `<p class="result-count">${matches.length} products</p><div class="product-grid">${matches.map(card).join('')}</div>`
      : query?'<p class="result-count">No matching products. Try another search.</p>':'';
  };searchPage.addEventListener('input',renderSearch);renderSearch();
}

// Delegated controls also work on dynamically filtered product grids.
document.addEventListener('click',event=>{const b=event.target.closest('[data-card-color]');if(b){const card=b.closest('.product-card');card.querySelector('.product-image img').src=b.dataset.cardSrc;const secondary=card.querySelector('.secondary-photo');if(secondary)secondary.src=b.dataset.cardSecondary;card.querySelectorAll('[data-card-color]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}for(const d of document.querySelectorAll('.desktop-nav details[open]'))if(!d.contains(event.target))d.open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.desktop-nav details[open]').forEach(d=>d.open=false);});
