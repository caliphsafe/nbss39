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
  try {
    localStorage.setItem(
      bagKey,
      JSON.stringify(bag)
    );
  } catch {
    // Keep the in-page bag usable.
  }

  const lines = Object.entries(bag);

  const count = lines.reduce(
    (total, [, quantity]) => total + quantity,
    0
  );

  const badge = document.querySelector(
    '[data-bag-count]'
  );

  badge.textContent = count;

  badge.closest('a').setAttribute(
    'aria-label',
    count
      ? `Shopping bag, ${count} items`
      : 'Shopping bag'
  );

  if (!lines.length) {
    bagContent.innerHTML = `
      <p>Your bag is empty.</p>
      <a class="button" href="/shop">
        Explore gear
      </a>
    `;

    return;
  }

  let subtotal = 0;

  let available = true;

  const items = lines.map(([id, quantity]) => {

    const { product, variant } = variants.get(id);

    const max = maximumQuantity(variant);

    const valid = canPurchaseQuantity(
      variant,
      quantity
    );

    subtotal += variant.price * quantity;

    available &&= valid;

    const color = variant.values[
      product.options.findIndex(colorOption)
    ];

    const image =
      colorGallery(
        product,
        color,
        variant.image
      )[0]?.src ||
      variant.image ||
      product.image;

    const stockMessage = max === 0
      ? 'Unavailable'
      : quantity > max
        ? `Only ${max} available`
        : '';

    return `<article
      class="bag-line${valid ? '' : ' is-unavailable'}"
    >

      <a href="${productPath(product)}">

        <img
          src="${esc(image)}"
          alt="${esc(product.name)}"
        >

      </a>

      <div>

        <a href="${productPath(product)}">
          ${esc(product.name)}
        </a>

        <small>
          ${variant.name === 'Default Title'
            ? ''
            : esc(variant.name)
          }
        </small>

        ${stockMessage
          ? `<small class="bag-stock-message">
              ${esc(stockMessage)}
            </small>`
          : ''
        }

        <div class="bag-actions">

          <label>
            Quantity

            <input
              type="number"
              min="1"
              max="${Math.max(1, max)}"
              data-quantity="${esc(id)}"
              value="${quantity}"
              ${max === 0 ? 'disabled' : ''}
            >

          </label>

          <button
            type="button"
            data-remove="${esc(id)}"
          >
            Remove
          </button>

        </div>

      </div>

      <span>
        ${currency.format(
          variant.price * quantity
        )}
      </span>

    </article>`;

  }).join('');

  bagContent.innerHTML = `

    ${items}

    <div class="bag-summary">

      <p>

        <strong>Subtotal</strong>

        <span>
          ${currency.format(subtotal)}
        </span>

      </p>

      ${available
        ? `<button
            class="button"
            type="button"
            data-checkout
          >
            Checkout
          </button>

          <p
            role="status"
            data-checkout-status
          ></p>`
        : `<p class="bag-stock-message">
            Update quantities or remove unavailable
            items to continue.
          </p>`
      }

      <small>
        Shipping and taxes are confirmed at checkout.
      </small>

    </div>`;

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
  const input = event.target.closest(
    '[data-quantity]'
  );

  if (!input) return;

  const id = input.dataset.quantity;

  const entry = variants.get(id);

  if (!entry) return;

  const max = maximumQuantity(
    entry.variant
  );

  if (max === 0) {
    updateBag();
    return;
  }

  const requested =
    Number.parseInt(input.value, 10) || 1;

  bag[id] = Math.min(
    max,
    Math.max(1, requested)
  );

  updateBag();

  bagContent.querySelector(
    `[data-quantity="${id}"]`
  )?.focus();
});

function updateGalleryState(container, index) {
  if (!container) return;

  const photos = [
    ...container.querySelectorAll('.product-detail-image')
  ];

  const thumbs = [
    ...container.querySelectorAll('[data-image]')
  ];

  if (!photos.length) return;

  const activeIndex = Math.max(
    0,
    Math.min(index, photos.length - 1)
  );

  container.dataset.activeGalleryIndex = String(activeIndex);

  photos.forEach((photo, i) => {
    photo.classList.toggle(
      'is-active',
      i === activeIndex
    );
  });

  thumbs.forEach((thumb, i) => {
    const active = i === activeIndex;

    thumb.classList.toggle('is-active', active);

    thumb.setAttribute(
      'aria-pressed',
      String(active)
    );
  });

  const count = container.querySelector(
    '[data-gallery-count]'
  );

  if (count) {
    count.textContent =
      `${activeIndex + 1} / ${photos.length}`;
  }

  const view = container.querySelector(
    '[data-gallery-view]'
  );

  if (view) {
    view.textContent =
      photos[activeIndex].dataset.photoView ||
      'Product view';
  }

  const previous = container.querySelector(
    '[data-gallery-prev]'
  );

  const next = container.querySelector(
    '[data-gallery-next]'
  );

  if (previous) {
    previous.hidden = photos.length <= 1;
    previous.disabled = activeIndex === 0;
  }

  if (next) {
    next.hidden = photos.length <= 1;
    next.disabled = activeIndex === photos.length - 1;
  }

  const counter = container.querySelector(
    '.gallery-counter'
  );

  if (counter) {
    counter.hidden = photos.length <= 1;
  }
}

function showGalleryImage(container, index, smooth = true) {
  if (!container) return;

  const stage = container.querySelector(
    '.gallery-images'
  );

  const photos = [
    ...container.querySelectorAll('.product-detail-image')
  ];

  if (!stage || !photos.length) return;

  const activeIndex = Math.max(
    0,
    Math.min(index, photos.length - 1)
  );

  const selected = photos[activeIndex];

  const reducedMotion = matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  const left =
    selected.getBoundingClientRect().left -
    stage.getBoundingClientRect().left +
    stage.scrollLeft;

  stage.scrollTo({
    left,
    behavior:
      smooth && !reducedMotion
        ? 'smooth'
        : 'instant'
  });

  updateGalleryState(
    container,
    activeIndex
  );
}

function setImage(container, src) {
  if (!container || !src) return;

  const photos = [
    ...container.querySelectorAll('.product-detail-image')
  ];

  const index = photos.findIndex(photo =>
    photo.getAttribute('href').split('?')[0] ===
    src.split('?')[0]
  );

  if (index < 0) return;

  showGalleryImage(container, index);
}


function selectedOptions(form) {
  const values = [];

  for (const field of form.querySelectorAll(
    'select[data-option]:enabled, input[data-option]:checked:enabled'
  )) {
    values[Number(field.dataset.option)] =
      field.value;
  }

  return values;
}

function currentVariant(form, product) {
  if (!product) return null;

  const values = selectedOptions(form);

  return product.variants.find(variant =>
    variant.values.every(
      (value, index) =>
        value === values[index]
    )
  );
}

function refreshPurchaseForm(form, changedField = null) {
  if (!form) return;

  const product = products.get(
    form.dataset.purchase
  );

  if (!product) return;

  const action = form.querySelector(
    '.purchase-button'
  );

  const availableVariants =
    product.variants.filter(
      variant => maximumQuantity(variant) > 0
    );

  if (
    form.dataset.soldOut === 'true' ||
    !availableVariants.length
  ) {
    if (action) {
      action.disabled = true;
      action.textContent = 'Sold out';
    }

    return;
  }

  const si = sizeIndex(product);

  const ci = product.options.findIndex(
    colorOption
  );

  let values = selectedOptions(form);

  const changedIndex = changedField
    ? Number(changedField.dataset.option)
    : -1;

  // When a customer changes colors,
  // choose a compatible combination
  // of any additional product options.

  if (
    ci >= 0 &&
    changedIndex === ci
  ) {
    const matching = availableVariants.filter(
      variant =>
        variant.values[ci] === values[ci]
    );

    const preferred =
      matching.find(variant =>
        variant.values.every(
          (value, index) =>
            index === si ||
            index === ci ||
            value === values[index]
        )
      ) || matching[0];

    if (preferred) {
      for (const select of form.querySelectorAll(
        'select[data-option]'
      )) {
        const index = Number(
          select.dataset.option
        );

        select.value =
          preferred.values[index];
      }
    }

    values = selectedOptions(form);
  }

  // Update additional product option selectors.

  for (const select of form.querySelectorAll(
    'select[data-option]'
  )) {
    const index = Number(
      select.dataset.option
    );

    for (const option of select.options) {
      option.disabled =
        !availableVariants.some(variant =>
          variant.values[index] ===
            option.value &&
          (
            ci < 0 ||
            variant.values[ci] === values[ci]
          )
        );
    }

    if (
      select.selectedIndex < 0 ||
      select.selectedOptions[0]?.disabled
    ) {
      const firstAvailable =
        [...select.options].find(
          option => !option.disabled
        );

      if (firstAvailable) {
        select.value = firstAvailable.value;
      }
    }
  }

  values = selectedOptions(form);

  // Update the sizes for the selected color.

  for (const size of form.querySelectorAll(
    'input[name="size-option"]'
  )) {
    const available =
      availableVariants.some(variant =>
        variant.values[si] === size.value &&
        variant.values.every(
          (value, index) =>
            index === si ||
            value === values[index]
        )
      );

    size.disabled = !available;

    if (!available) {
      size.checked = false;
    }

    size.closest('label')?.classList.toggle(
      'is-unavailable',
      !available
    );

    size.setAttribute(
      'aria-label',
      available
        ? size.value
        : `${size.value} - Sold out`
    );
  }

  values = selectedOptions(form);

  const variant = currentVariant(
    form,
    product
  );

  const needsSize =
    si >= 0 && !values[si];

  const hasSize = Boolean(
    form.querySelector(
      'input[name="size-option"]:enabled'
    )
  );

  const preview =
    variant?.available
      ? variant
      : availableVariants.find(v =>
          v.values.every(
            (value, index) =>
              index === si ||
              value === values[index]
          )
        );

  const quantity = form.querySelector(
    'input[name="quantity"]'
  );

  const remaining = variant?.available
    ? Math.max(
        0,
        maximumQuantity(variant) -
        (bag[variant.id] || 0)
      )
    : 0;

  if (quantity) {
    quantity.disabled =
      !needsSize && remaining === 0;

    quantity.max = needsSize
      ? 99
      : Math.max(1, remaining);

    quantity.value = Math.max(
      1,
      Math.min(
        Number(quantity.max),
        Number.parseInt(quantity.value, 10) || 1
      )
    );
  }

  if (action) {
    action.disabled = needsSize
      ? !hasSize
      : !variant?.available ||
        remaining === 0;

    action.textContent = needsSize
      ? hasSize
        ? 'Choose a size'
        : 'Sold out'
      : !variant?.available
        ? 'Sold out'
        : remaining === 0
          ? 'Maximum in bag'
          : 'Add to bag';
  }

  const status = form.querySelector(
    '.purchase-status'
  );

  if (status) {
    status.textContent =
      !needsSize &&
      variant?.available &&
      remaining === 0
        ? 'All available stock is already in your bag.'
        : '';
  }

  const variantPrice = form.querySelector(
    '.variant-price'
  );

  if (variantPrice) {
    variantPrice.textContent = preview
      ? currency.format(preview.price)
      : '';

    variantPrice.hidden =
      !preview ||
      Boolean(
        form.closest('.product-order') &&
        preview.price === product.price
      );
  }

  // Update the selected variant price.

  const displayPrice = preview
    ? currency.format(preview.price)
    : (product.from ? 'From ' : '') +
      currency.format(product.price);

  const productLayout = form.closest(
    '.product-detail-layout'
  );

  const variantPrice = form.querySelector(
    '.variant-price'
  );

  const mainPrice = productLayout?.querySelector(
    '[data-product-display-price]'
  );

  if (mainPrice) {
    mainPrice.textContent = displayPrice;
  }

  if (variantPrice) {
    variantPrice.textContent = preview
      ? currency.format(preview.price)
      : '';

    variantPrice.hidden =
      !preview || Boolean(mainPrice);
  }

  // Update the mobile purchase bar.

  const stickyButton = productLayout?.querySelector(
    '[data-mobile-purchase]'
  );

  const mobilePrice = productLayout?.querySelector(
    '[data-mobile-product-price]'
  );

  if (mobilePrice) {
    mobilePrice.textContent = displayPrice;
  }

  if (stickyButton && action) {
    const waitingForSize =
      needsSize &&
      form.dataset.soldOut !== 'true';

    stickyButton.textContent = waitingForSize
      ? 'Choose a size'
      : action.textContent;

    stickyButton.disabled = waitingForSize
      ? false
      : action.disabled;
  }


  // Update the selected color name.

  const color = ci >= 0
    ? values[ci] || ''
    : '';

  const colorName = form.querySelector(
    '[data-selected-color]'
  );

  if (colorName) {
    colorName.textContent = color;
  }

  // Update the product gallery.

    // Update the color-specific product gallery.

  const gallery = form.closest(
    '.product-detail-layout'
  )?.querySelector('[data-gallery]');

  if (
    gallery &&
    gallery.dataset.galleryColor !== color
  ) {
    const photos = colorGallery(
      product,
      color,
      preview?.image
    );

    const stage = gallery.querySelector(
      '.gallery-images'
    );

    const thumbnails = gallery.querySelector(
      '.gallery-thumbs'
    );

    gallery.dataset.galleryColor = color;

    gallery.dataset.activeGalleryIndex = '0';

    if (stage) {
      stage.innerHTML = galleryMarkup(photos);

      stage.scrollTo({
        left: 0,
        behavior: 'instant'
      });
    }

    if (thumbnails) {
      thumbnails.innerHTML = galleryThumbs(photos);
      thumbnails.scrollLeft = 0;
    }

    updateGalleryState(gallery, 0);

  } else if (gallery && !color && preview?.image) {

    setImage(gallery, preview.image);

  }


  // Update the quick-shop product image.

  const quickImage = form.closest(
    '#quick-panel'
  )?.querySelector('.quick-product img');

  if (quickImage) {
    quickImage.src =
      colorGallery(
        product,
        color,
        preview?.image
      )[0]?.src ||
      product.image;
  }
}

document.addEventListener('change', event => {
  const field = event.target.closest(
    '[data-option]'
  );

  if (!field) return;

  const form = field.closest(
    '[data-purchase]'
  );

  refreshPurchaseForm(form, field);
});

for (const form of document.querySelectorAll(
  '[data-purchase]'
)) {
  refreshPurchaseForm(form);
}

const productAction = document.querySelector(
  '.product-order .purchase-button'
);

const mobilePurchase = document.querySelector(
  '.mobile-purchase'
);

if (productAction && mobilePurchase) {

  function updateMobilePurchase() {

    const mobile = matchMedia(
      '(max-width: 767px)'
    ).matches;

    const rect = productAction.getBoundingClientRect();

    const actionVisible =
      rect.bottom > 0 &&
      rect.top < window.innerHeight;

    const dialogOpen = Boolean(
      document.querySelector('dialog[open]')
    );

    mobilePurchase.hidden =
      !mobile ||
      actionVisible ||
      dialogOpen;

    document.body.classList.toggle(
      'has-mobile-purchase',
      !mobilePurchase.hidden
    );
  }

  window.addEventListener(
    'scroll',
    updateMobilePurchase,
    {passive: true}
  );

  window.addEventListener(
    'resize',
    updateMobilePurchase
  );

  for (const dialog of document.querySelectorAll('dialog')) {

    dialog.addEventListener(
      'close',
      updateMobilePurchase
    );

    new MutationObserver(
      updateMobilePurchase
    ).observe(dialog, {
      attributes: true,
      attributeFilter: ['open']
    });
  }

  updateMobilePurchase();

  mobilePurchase.querySelector(
    '[data-mobile-purchase]'
  ).addEventListener('click', () => {

    const form = productAction.form;

    if (!form) return;

    const size = form.querySelector(
      'input[name="size-option"]:enabled'
    );

    const selectedSize = form.querySelector(
      'input[name="size-option"]:checked:enabled'
    );

    if (size && !selectedSize) {

      form.scrollIntoView({
        block: 'center',
        behavior: matchMedia(
          '(prefers-reduced-motion: reduce)'
        ).matches ? 'instant' : 'smooth'
      });

      size.focus({
        preventScroll: true
      });

      return;
    }

    if (!productAction.disabled) {
      form.requestSubmit(productAction);
    }

  });
}


for (const gallery of document.querySelectorAll('[data-gallery]')) {

  const stage = gallery.querySelector(
    '.gallery-images'
  );

  if (!stage) continue;

  updateGalleryState(gallery, 0);

  let scrollFrame = null;

  stage.addEventListener('scroll', () => {

    if (scrollFrame !== null) return;

    scrollFrame = requestAnimationFrame(() => {

      scrollFrame = null;

      const photos = [
        ...gallery.querySelectorAll('.product-detail-image')
      ];

      if (!photos.length || !stage.clientWidth) return;

      const stageLeft =
        stage.getBoundingClientRect().left;

      let nearestIndex = 0;
      let nearestDistance = Infinity;

      photos.forEach((photo, index) => {

        const distance = Math.abs(
          photo.getBoundingClientRect().left -
          stageLeft
        );

        if (distance < nearestDistance) {

          nearestDistance = distance;
          nearestIndex = index;

        }
      });

      updateGalleryState(
        gallery,
        nearestIndex
      );

    });

  }, {passive: true});

  gallery.addEventListener('click', event => {

    const previous = event.target.closest(
      '[data-gallery-prev]'
    );

    const next = event.target.closest(
      '[data-gallery-next]'
    );

    if (!previous && !next) return;

    const index = Number(
      gallery.dataset.activeGalleryIndex || 0
    );

    showGalleryImage(
      gallery,
      index + (next ? 1 : -1)
    );

  });

  gallery.addEventListener('keydown', event => {

    if (
      event.key !== 'ArrowLeft' &&
      event.key !== 'ArrowRight'
    ) return;

    if (
      event.target.matches(
        'input, select, textarea'
      )
    ) return;

    event.preventDefault();

    const index = Number(
      gallery.dataset.activeGalleryIndex || 0
    );

    showGalleryImage(
      gallery,
      index + (
        event.key === 'ArrowRight' ? 1 : -1
      )
    );

  });

}


document.addEventListener('submit', event => {
  const form = event.target.closest(
    '[data-purchase]'
  );

  if (!form) return;

  event.preventDefault();

  if (form.dataset.soldOut === 'true') {
    return;
  }

  const product = products.get(
    form.dataset.purchase
  );

  if (!product) return;

  const status = form.querySelector(
    '.purchase-status'
  );

  const variant = currentVariant(
    form,
    product
  );

  const quantity = Number(
    form.elements.quantity?.value
  );

  if (!variant?.available) {
    if (status) {
      status.textContent =
        'Please choose an available option.';
    }

    return;
  }

  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 99
  ) {
    if (status) {
      status.textContent =
        'Please enter a valid quantity.';
    }

    return;
  }

  const existing = bag[variant.id] || 0;

  const total = existing + quantity;

  const max = maximumQuantity(variant);

  if (!canPurchaseQuantity(variant, total)) {
    const remaining = Math.max(
      0,
      max - existing
    );

    if (status) {
      status.textContent = remaining > 0
        ? `Only ${remaining} more available.`
        : 'All available stock is already in your bag.';
    }

    return;
  }

  bag[variant.id] = total;

  updateBag();

  const trigger = form.closest('#quick-panel')
    ? opener
    : form.querySelector('.purchase-button');

  open('bag-panel', trigger);

  refreshPurchaseForm(form);
});

document.addEventListener('click', event => {

  const button = event.target.closest(
    '[data-open]'
  );

  if (
    button &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey
  ) {
    event.preventDefault();

    open(
      button.dataset.open,
      button
    );
  }

  const quick = event.target.closest(
    '[data-quick]'
  );

  if (quick && !quick.disabled) {
    const product = products.get(
      quick.dataset.quick
    );

    if (!product) return;

    const variant = defaultVariant(product);

    if (
      !variant ||
      !product.variants.some(
        v => maximumQuantity(v) > 0
      )
    ) {
      return;
    }

    const content = document.querySelector(
      '#quick-content'
    );

    content.innerHTML = `
      <div class="quick-product">

        <img
          src="${esc(product.image)}"
          alt="${esc(product.name)}"
        >

        <h3>${esc(product.name)}</h3>

      </div>
    ` + purchaseControls(
      product,
      variant
    );

    refreshPurchaseForm(
      content.querySelector(
        '[data-purchase]'
      )
    );

    open('quick-panel', quick);
  }

  const thumb = event.target.closest(
    '[data-image]'
  );

  if (thumb) {

    setImage(
      thumb.closest('[data-gallery]'),
      thumb.dataset.image
    );

  }

  const productPhoto = event.target.closest(
    '.product-detail-v2 .product-detail-image'
  );

  if (
    productPhoto &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey
  ) {

    event.preventDefault();

    const gallery = productPhoto.closest(
      '[data-gallery]'
    );

    const photos = [
      ...gallery.querySelectorAll(
        '.product-detail-image'
      )
    ];

    let activeIndex = photos.indexOf(
      productPhoto
    );

    if (activeIndex < 0) return;

    const existing = document.querySelector(
      '#product-image-viewer'
    );

    if (existing) {
      if (existing.open) existing.close();
      existing.remove();
    }

    const viewer = document.createElement(
      'dialog'
    );

    viewer.id = 'product-image-viewer';

    viewer.className = 'product-image-viewer';

    viewer.setAttribute(
      'aria-label',
      'Product image viewer'
    );

    viewer.innerHTML = `
      <div class="product-viewer-header">

        <span data-viewer-label>
          Product image
        </span>

        <button
          type="button"
          data-viewer-close
          aria-label="Close image viewer"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path d="m6 6 12 12M18 6 6 18"/>
          </svg>
        </button>

      </div>

      <div class="product-viewer-stage">

        <button
          type="button"
          class="viewer-arrow viewer-previous"
          data-viewer-prev
          aria-label="Previous image"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path d="m15 5-7 7 7 7"/>
          </svg>
        </button>

        <img
          data-viewer-image
          alt="Product photograph"
        >

        <button
          type="button"
          class="viewer-arrow viewer-next"
          data-viewer-next
          aria-label="Next image"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path d="m9 5 7 7-7 7"/>
          </svg>
        </button>

      </div>

      <div class="product-viewer-footer">

        <span data-viewer-count></span>

        <button
          type="button"
          data-viewer-zoom
          aria-pressed="false"
        >
          Zoom in
        </button>

      </div>
    `;

    document.body.appendChild(viewer);

    const image = viewer.querySelector(
      '[data-viewer-image]'
    );

    const stage = viewer.querySelector(
      '.product-viewer-stage'
    );

    const zoom = viewer.querySelector(
      '[data-viewer-zoom]'
    );

    function resetZoom() {

      viewer.classList.remove('is-zoomed');

      zoom.textContent = 'Zoom in';

      zoom.setAttribute(
        'aria-pressed',
        'false'
      );

      stage.scrollTop = 0;
      stage.scrollLeft = 0;
    }

    function renderViewer() {

      const selected = photos[activeIndex];

      if (!selected) return;

      const originalImage = selected.querySelector(
        'img'
      );

      const source = new URL(
        selected.getAttribute('href'),
        window.location.origin
      );

      source.searchParams.set('width', '2000');

      image.src = source.href;

      image.alt =
        originalImage?.alt ||
        'Product photograph';

      viewer.querySelector(
        '[data-viewer-label]'
      ).textContent =
        selected.dataset.photoView ||
        'Product image';

      viewer.querySelector(
        '[data-viewer-count]'
      ).textContent =
        `${activeIndex + 1} / ${photos.length}`;

      const previous = viewer.querySelector(
        '[data-viewer-prev]'
      );

      const next = viewer.querySelector(
        '[data-viewer-next]'
      );

      previous.hidden = photos.length <= 1;
      next.hidden = photos.length <= 1;

      previous.disabled = activeIndex === 0;

      next.disabled =
        activeIndex === photos.length - 1;

      resetZoom();
    }

    function moveViewer(direction) {

      activeIndex = Math.max(
        0,
        Math.min(
          activeIndex + direction,
          photos.length - 1
        )
      );

      renderViewer();
    }

    function toggleZoom() {

      const zoomed = viewer.classList.toggle(
        'is-zoomed'
      );

      zoom.textContent = zoomed
        ? 'Zoom out'
        : 'Zoom in';

      zoom.setAttribute(
        'aria-pressed',
        String(zoomed)
      );

      if (!zoomed) {
        stage.scrollTop = 0;
        stage.scrollLeft = 0;
      }
    }

    viewer.querySelector(
      '[data-viewer-close]'
    ).addEventListener('click', () => {

      viewer.close();

    });

    viewer.querySelector(
      '[data-viewer-prev]'
    ).addEventListener('click', () => {

      moveViewer(-1);

    });

    viewer.querySelector(
      '[data-viewer-next]'
    ).addEventListener('click', () => {

      moveViewer(1);

    });

    zoom.addEventListener(
      'click',
      toggleZoom
    );

    image.addEventListener(
      'click',
      toggleZoom
    );

    viewer.addEventListener('keydown', e => {

      if (e.key === 'ArrowLeft') {

        e.preventDefault();

        moveViewer(-1);

      }

      if (e.key === 'ArrowRight') {

        e.preventDefault();

        moveViewer(1);

      }

    });

    viewer.addEventListener('close', () => {

      document.body.classList.remove(
        'product-viewer-open'
      );

      viewer.remove();

      showGalleryImage(
        gallery,
        activeIndex,
        false
      );

      productPhoto.focus({
        preventScroll: true
      });

      window.dispatchEvent(
        new Event('resize')
      );

    });

    renderViewer();

    viewer.showModal();

    document.body.classList.add(
      'product-viewer-open'
    );

    window.dispatchEvent(
      new Event('resize')
    );

  }


  const remove = event.target.closest(
    '[data-remove]'
  );

  if (remove) {
    delete bag[remove.dataset.remove];

    updateBag();

    document.querySelector(
      '#bag-panel [data-close]'
    )?.focus();
  }

  for (const form of document.querySelectorAll(
    '[data-purchase]'
  )) {
    if (remove) {
      refreshPurchaseForm(form);
    }
  }

});

bagContent.addEventListener('change', () => {
  for (const form of document.querySelectorAll(
    '[data-purchase]'
  )) {
    refreshPurchaseForm(form);
  }
});
