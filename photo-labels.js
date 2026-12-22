export const views = ['Front', 'Back', 'Detail'];

export const colorOption = name =>
  /^colou?r$/i.test(name || '');

export const photoLabel = (title, color, view) =>
  color || view
    ? `${title} | Color: ${color || 'General'} | View: ${view || 'Detail'}`
    : title;

export function parsePhotoLabel(alt = '') {
  const value = String(alt || '').trim();

  const match =
    /\s*\|\s*Color:\s*(.*?)\s*\|\s*View:\s*(Front|Back|Detail)\s*$/i.exec(value);

  if (!match) {
    return {
      color: '',
      view: ''
    };
  }

  const rawColor = match[1].trim();

  const color =
    rawColor.toLowerCase() === 'general'
      ? ''
      : rawColor;

  const view = views.find(
    item =>
      item.toLowerCase() ===
      match[2].toLowerCase()
  ) || '';

  return {
    color,
    view
  };
}


export const colorKey = color =>
  String(color || '').trim().toLowerCase();

export const defaultColorTag = 'NBSS_DEFAULT_COLOR:';

export const disabledColorTag = 'NBSS_DISABLED_COLOR:';

export function chosenColor(tags = []) {
  return tags
    .find(t => t.toUpperCase().startsWith(defaultColorTag))
    ?.slice(defaultColorTag.length) || '';
}

export function disabledColors(tags = []) {
  return [
    ...new Set(
      tags
        .filter(tag =>
          tag.toUpperCase().startsWith(disabledColorTag)
        )
        .map(tag =>
          colorKey(tag.slice(disabledColorTag.length))
        )
        .filter(Boolean)
    )
  ];
}

export function isColorEnabled(color, tags = []) {
  return !disabledColors(tags).includes(colorKey(color));
}

export function variantInStock(variant) {
  if (!variant || variant.available === false) {
    return false;
  }

  const quantity =
    variant.quantityAvailable ??
    variant.inventoryQuantity;

  if (quantity !== undefined && quantity !== null) {
    const stock = Number(quantity);

    if (Number.isFinite(stock)) {
      return stock > 0;
    }
  }

  return variant.available === true;
}

export function availableColors(product) {
  const index = product.options.findIndex(colorOption);

  if (index < 0) return [];

  const colors = new Map();

  for (const variant of product.variants) {
    const color = variant.values[index];
    const key = colorKey(color);

    if (
      key &&
      variantInStock(variant) &&
      isColorEnabled(color, product.tags || [])
    ) {
      colors.set(key, color);
    }
  }

  return [...colors.values()];
}

export function defaultVariant(product) {
  const index = product.options.findIndex(colorOption);

  const available = product.variants.filter(variant =>
    variantInStock(variant) &&
    (
      index < 0 ||
      isColorEnabled(
        variant.values[index],
        product.tags || []
      )
    )
  );

  if (index >= 0 && product.defaultColor) {
    const matching = available.find(variant =>
      colorKey(variant.values[index]) ===
      colorKey(product.defaultColor)
    );

    if (matching) return matching;
  }

  return available[0] || product.variants[0];
}

export function labeledPhotos(
  photos = [],
  color = '',
  preferred = ''
) {

  const selectedColor = colorKey(color);

  const imageKey = src =>
    String(src || '').split('?')[0];

  const preferredKey = imageKey(preferred);

  const viewOrder = {
    Front: 0,
    Back: 1,
    Detail: 2
  };

  const normalized = photos
    .filter(photo => photo && photo.src)
    .map((photo, index) => {

      const label = parsePhotoLabel(
        photo.alt
      );

      return {
        ...photo,
        color: label.color,
        view: label.view,
        originalIndex: index
      };

    });

  const matching = normalized.filter(photo => {

    if (!photo.view) return false;

    return colorKey(photo.color) ===
      selectedColor;

  });

  matching.sort((a, b) => {

    const aOrder =
      viewOrder[a.view] ?? 3;

    const bOrder =
      viewOrder[b.view] ?? 3;

    if (aOrder !== bOrder) {
      return aOrder - bOrder;
    }

    const aPreferred =
      preferredKey &&
      imageKey(a.src) === preferredKey
        ? 1
        : 0;

    const bPreferred =
      preferredKey &&
      imageKey(b.src) === preferredKey
        ? 1
        : 0;

    if (aPreferred !== bPreferred) {
      return bPreferred - aPreferred;
    }

    return a.originalIndex -
      b.originalIndex;

  });

  const seen = new Set();

  return matching
    .filter(photo => {

      const key = imageKey(photo.src);

      if (seen.has(key)) {
        return false;
      }

      seen.add(key);

      return true;

    })
    .map(({originalIndex, ...photo}) => photo);

}
