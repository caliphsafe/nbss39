import shopify from './shopify-config.js';
import {checkoutUrl} from './shopify.js';
import catalog from './catalog.js';
import {currency, esc, productPath, purchaseControls, sizeIndex, colorGallery, galleryMarkup, galleryThumbs} from './pages.js';
import {colorOption,defaultVariant} from './photo-labels.js';

const products = new Map(catalog.map(product => [product.handle, product]));
const variants = new Map(catalog.flatMap(product => product.variants.map(variant => [variant.id, {product, variant}])));
const bagKey = 'nbss-shopping-bag';
let bag;
try { bag = JSON.parse(localStorage.getItem(bagKey) || '{}'); } catch { bag = {}; }
if (!bag || typeof bag !== 'object' || Array.isArray(bag)) bag = {};
bag = Object.fromEntries(
  Object.entries(bag).filter(([id, quantity]) =>
    variants.has(id) &&
    Number.isInteger(quantity) &&
    quantity > 0 &&
    quantity <= 99
  )
);

function maximumQuantity(variant) {
  if (!variant?.available) {
    return 0;
  }

  if (variant.quantityAvailable == null) {
    return 99;
  }

  const quantity = Number(
    variant.quantityAvailable
  );

  if (!Number.isFinite(quantity)) {
    return 99;
  }

  return Math.max(
    0,
    Math.min(99, Math.floor(quantity))
  );
}

function canPurchaseQuantity(variant, quantity) {
  return (
    Number.isInteger(quantity) &&
    quantity > 0 &&
    quantity <= maximumQuantity(variant)
  );
}

let opener;
function open(id, trigger) {
  for (const panel of document.querySelectorAll('dialog[open]')) panel.close();
  const panel = document.getElementById(id);
  opener = trigger || opener;
  panel.showModal();
  const field = panel.querySelector('input[name="size-option"]:enabled, input[name="color-option"]:checked, select[data-option]') || panel.querySelector('.drawer-bar [data-close]');
  field?.focus();
}
for (const panel of document.querySelectorAll('dialog')) {
  panel.addEventListener('click', event => {
    if (event.target === panel || event.target.closest('[data-close]')) panel.close();
  });
  panel.addEventListener('close', () => {
    if (!document.querySelector('dialog[open]')) opener?.focus();
  });
}

const bagContent = document.querySelector('#bag-content');
function updateBag() {
  try { localStorage.setItem(bagKey, JSON.stringify(bag)); } catch { /* Keep the in-page bag usable. */ }
  const lines = Object.entries(bag);
  const count = lines.reduce((total, [, quantity]) => total + quantity, 0);
  const badge = document.querySelector('[data-bag-count]');
  badge.textContent = count;
  badge.closest('a').setAttribute('aria-label', count ? `Shopping bag, ${count} items` : 'Shopping bag');
  if (!lines.length) {
    bagContent.innerHTML = '<p>Your bag is empty.</p><a class="button" href="/shop">Explore gear</a>';
    return;
  }
  let subtotal = 0;
  let available = true;
  const items = lines.map(([id, quantity]) => {
    const {product, variant} = variants.get(id);
    subtotal += variant.price * quantity;
    available &&= variant.available;
    return `<article class="bag-line"><a href="${productPath(product)}"><img src="${esc(colorGallery(product,variant.values[product.options.findIndex(colorOption)],variant.image)[0]?.src||variant.image||product.image)}" alt=""></a>
      <div><a href="${productPath(product)}">${esc(product.name)}</a>
        <small>${variant.name === 'Default Title' ? '' : esc(variant.name)}${variant.available ? '' : ' · Unavailable'}</small>
        <div class="bag-actions">
          <label>Quantity<input type="number" min="1" max="99" data-quantity="${id}" value="${quantity}"></label>
          <button type="button" data-remove="${id}">Remove</button>
        </div>
      </div>
      <span>${currency.format(variant.price * quantity)}</span></article>`;
  }).join('');
  bagContent.innerHTML = `${items}<div class="bag-summary"><p><strong>Subtotal</strong> <span>${currency.format(subtotal)}</span></p>
    ${available ? '<button class="button" type="button" data-checkout>Checkout</button><p role="status" data-checkout-status></p>' : '<p>Remove unavailable items to continue.</p>'}
    <small>Shipping and taxes are confirmed at checkout.</small></div>`;
}
updateBag();
bagContent.addEventListener('click', async event => {
  const button = event.target.closest('[data-checkout]');
  if (!button || button.disabled) return;
  const entries = Object.entries(bag);
  const status = bagContent.querySelector('[data-checkout-status]');
  button.disabled = true;
  status.textContent = 'Opening Shopify checkout…';
  try {
    const url = await checkoutUrl(shopify, entries);
    if (button.isConnected) location.assign(url);
  } catch (error) {
    status.textContent = `Unable to open checkout. ${error.message}`;
  } finally {
    button.disabled = false;
  }
});
bagContent.addEventListener('change', event => {
  const input = event.target.closest('[data-quantity]');
  if (!input) return;
  bag[input.dataset.quantity] = Math.min(99, Math.max(1, Number.parseInt(input.value, 10) || 1));
  updateBag();
  bagContent.querySelector(`[data-quantity="${input.dataset.quantity}"]`).focus();
});

function setImage(container, src) {
  if (!container || !src) return;
  const photos = [...container.querySelectorAll('.product-detail-image')];
  const selected = photos.find(photo => photo.getAttribute('href').split('?')[0] === src.split('?')[0]);
  if (!selected) return;
  const stage = container.querySelector('.gallery-images');
  if (stage.scrollWidth > stage.clientWidth) {
    stage.scrollTo({left:selected.offsetLeft, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  } else {
    for (const photo of photos) photo.style.order = photo === selected ? '-1' : '';
  }
  for (const thumb of container.querySelectorAll('[data-image]')) {
    thumb.setAttribute('aria-pressed', String(thumb.dataset.image === selected.getAttribute('href')));
  }
}

function selectedOptions(form) {
  const values = [];
  for (const field of form.querySelectorAll('select[data-option], input[data-option]:checked')) {
    values[Number(field.dataset.option)] = field.value;
  }
  return values;
}

function currentVariant(form, product) {
  const values = selectedOptions(form);
  return product.variants.find(variant => variant.values.every((value, index) => value === values[index]));
}

document.addEventListener('change', event => {
  const field = event.target.closest('[data-option]');
  if (!field) return;
  const form = field.closest('[data-purchase]');
  const product = products.get(form.dataset.purchase);
  const index = sizeIndex(product);
  const values = selectedOptions(form);
  for (const size of form.querySelectorAll('input[name="size-option"]')) {
    size.disabled = !product.variants.some(variant => variant.available &&
      variant.values[index] === size.value &&
      variant.values.every((value, n) => n === index || value === values[n]));
    if (size.disabled) size.checked = false;
  }
  const variant = currentVariant(form, product);
  const needsSize = index >= 0 && !selectedOptions(form)[index];
  const hasSize = form.querySelector('input[name="size-option"]:enabled');
  const action = form.querySelector('.purchase-button');
  action.disabled = needsSize ? !hasSize : !variant?.available;
  action.textContent = action.disabled ? 'Sold out' : needsSize ? 'Choose a size' : 'Add to bag';
  const variantPrice = form.querySelector('.variant-price');
  variantPrice.textContent = variant ? currency.format(variant.price) : '';
  variantPrice.hidden = !variant || (form.closest('.product-order') && variant.price === product.price);
  const stickyButton = form.parentElement.querySelector('[data-mobile-purchase]');
  if (stickyButton) {
    stickyButton.textContent = action.textContent;
    stickyButton.disabled = action.disabled;
    stickyButton.previousElementSibling.textContent = variant ? currency.format(variant.price) :
      (product.from ? 'From ' : '') + currency.format(product.price);
  }
  const preview = variant || product.variants.find(v =>
    v.available && v.values.every((value, n) => n === index || value === values[n]));
  const color=values[product.options.findIndex(colorOption)]||'';
  const gallery=form.closest('.product-detail-layout')?.querySelector('[data-gallery]');
  if(gallery&&gallery.dataset.galleryColor!==color){
    const photos=colorGallery(product,color,preview?.image);
    gallery.dataset.galleryColor=color;
    const stage=gallery.querySelector('.gallery-images');
    stage.innerHTML=galleryMarkup(photos);stage.scrollLeft=0;
    gallery.querySelector('.gallery-thumbs').innerHTML=galleryThumbs(photos);
    gallery.querySelector('.gallery-counter').hidden=photos.length<=1;
    gallery.querySelector('[data-gallery-count]').textContent=`1 / ${photos.length}`;
  }else if(!color&&preview?.image)setImage(gallery,preview.image);
  const quickImage=form.closest('#quick-panel')?.querySelector('.quick-product img');
  if(quickImage)quickImage.src=colorGallery(product,color,preview?.image)[0]?.src||product.image;
});

const productAction = document.querySelector('.product-order .purchase-button');
const mobilePurchase = document.querySelector('.mobile-purchase');
if (productAction && mobilePurchase) {
  function updateMobilePurchase() {
    mobilePurchase.hidden = productAction.getBoundingClientRect().top <= innerHeight ||
      Boolean(document.querySelector('dialog[open]'));
  }
  window.addEventListener('scroll', updateMobilePurchase, {passive:true});
  window.addEventListener('resize', updateMobilePurchase);
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('close', updateMobilePurchase);
  }
  updateMobilePurchase();
  mobilePurchase.querySelector('button').addEventListener('click', () => {
    const form = productAction.form;
    const size = form.querySelector('input[name="size-option"]:enabled');
    if (size && !form.querySelector('input[name="size-option"]:checked')) {
      form.scrollIntoView({block:'center'});
      size.focus({preventScroll:true});
      return;
    }
    form.requestSubmit(productAction);
  });
}

for (const gallery of document.querySelectorAll('[data-gallery]')) {
  const stage = gallery.querySelector('.gallery-images');
  const count = gallery.querySelector('[data-gallery-count]');
  if (!count) continue;
  stage.addEventListener('scroll', () => {
    if (!stage.clientWidth) return;
    const thumbs=[...gallery.querySelectorAll('[data-image]')];
    const index = Math.min(thumbs.length - 1, Math.round(stage.scrollLeft / stage.clientWidth));
    count.textContent = `${index + 1} / ${thumbs.length}`;
    for (const [n, thumb] of thumbs.entries()) thumb.setAttribute('aria-pressed', String(n === index));
  }, {passive:true});
}

document.addEventListener('submit', event => {
  const form = event.target.closest('[data-purchase]');
  if (!form) return;
  event.preventDefault();
  const variant = currentVariant(form, products.get(form.dataset.purchase));
  const quantity = Number(form.elements.quantity.value);
  if (!variant?.available || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) return;
  if ((bag[variant.id] || 0) + quantity > 99) {
    form.querySelector('.purchase-status').textContent = 'A maximum of 99 may be added per option.';
    return;
  }
  bag[variant.id] = (bag[variant.id] || 0) + quantity;
  updateBag();
  const trigger = form.closest('#quick-panel') ? opener : form.querySelector('.purchase-button');
  open('bag-panel', trigger);
});

document.addEventListener('click', event => {
  const button = event.target.closest('[data-open]');
  if (button && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
    event.preventDefault();
    open(button.dataset.open, button);
  }
  const quick = event.target.closest('[data-quick]');
  if (quick) {
    const product = products.get(quick.dataset.quick);
    const variant=defaultVariant(product);
    if (!variant) return;
    document.querySelector('#quick-content').innerHTML =
      `<div class="quick-product"><img src="${product.image}" alt=""><h3>${esc(product.name)}</h3></div>` + purchaseControls(product, variant);
    open('quick-panel', quick);
  }
  const thumb = event.target.closest('[data-image]');
  if (thumb) setImage(thumb.closest('[data-gallery]'), thumb.dataset.image);
  const remove = event.target.closest('[data-remove]');
  if (remove) {
    delete bag[remove.dataset.remove];
    updateBag();
    document.querySelector('#bag-panel [data-close]').focus();
  }
});
