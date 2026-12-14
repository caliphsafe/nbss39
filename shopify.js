export async function shopifyRequest(config, query, variables) {
  const response = await fetch(`https://${config.domain}/api/2026-10/graphql.json`, {
    method: 'POST',
    headers: {'Content-Type':'application/json', 'X-Shopify-Storefront-Access-Token':config.token},
    body: JSON.stringify({query, variables}),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`Shopify returned HTTP ${response.status}.`);
  const result = await response.json();
  if (result.errors?.length || !result.data) {
    throw new Error(result.errors?.map(error => error.message).join(' ') || 'Shopify returned no data.');
  }
  return result.data;
}

const variantFields = 'id title availableForSale price { amount currencyCode } selectedOptions { name value } image { url }';
const productFields = `title description options { name } featuredImage { url }
  images(first: 50) { nodes { url } }
  variants(first: 100) { nodes { ${variantFields} } pageInfo { hasNextPage endCursor } }`;

export async function syncCatalog(config, existing) {
  const catalog = [];
  for (let offset = 0; offset < existing.length; offset += 5) {
    const batch = existing.slice(offset, offset + 5);
    const fields = batch.map((product, index) =>
      `p${index}: product(handle: ${JSON.stringify(product.handle)}) { ${productFields} }`);
    const data = await shopifyRequest(config, `query Catalog { ${fields.join('\n')} }`);
    for (const [index, saved] of batch.entries()) {
      const product = data[`p${index}`];
      if (!product) continue;
      const options = product.options.map(option => option.name).filter(name => name !== 'Title');
      const variants = [];
      let page = product.variants;
      while (true) {
        for (const variant of page.nodes) {
          if (variant.price.currencyCode !== 'USD') throw new Error('NBSS requires USD catalog prices.');
          variants.push({
            id: variant.id.split('/').at(-1),
            name: variant.title,
            available: variant.availableForSale,
            price: Number(variant.price.amount),
            image: variant.image?.url,
            values: options.map(name => variant.selectedOptions.find(option => option.name === name)?.value)
          });
        }
        if (!page.pageInfo.hasNextPage) break;
        const next = await shopifyRequest(config,
          `query Variants($handle: String!, $after: String!) {
            product(handle: $handle) { variants(first: 100, after: $after) {
              nodes { ${variantFields} } pageInfo { hasNextPage endCursor }
            } }
          }`, {handle:saved.handle, after:page.pageInfo.endCursor});
        page = next.product.variants;
      }
      if (!variants.length) continue;
      const price = Math.min(...variants.map(variant => variant.price));
      catalog.push({
        ...saved, name:product.title, options, variants, price,
        from:variants.some(variant => variant.price !== price),
        description:product.description.trim() ? [product.description.trim()] : saved.description,
        sourceImage:product.featuredImage?.url || saved.sourceImage,
        images:[...new Set([...product.images.nodes.map(image => image.url), ...variants.map(variant => variant.image).filter(Boolean)])]
      });
    }
  }
  if (!catalog.length) throw new Error('Shopify returned none of the NBSS apparel products. Verify Headless publication.');
  return catalog;
}

export async function checkoutUrl(config, entries) {
  const lines = entries.map(([id, quantity]) => ({
    merchandiseId: `gid://shopify/ProductVariant/${id}`, quantity
  }));
  const {cartCreate} = await shopifyRequest(config, `mutation Checkout($lines: [CartLineInput!]!) {
    cartCreate(input: {lines: $lines}) {
      cart { checkoutUrl totalQuantity }
      userErrors { message }
    }
  }`, {lines});
  const message = cartCreate.userErrors[0]?.message;
  if (message) throw new Error(message);
  if (!cartCreate.cart?.checkoutUrl ||
      cartCreate.cart.totalQuantity !== lines.reduce((total, line) => total + line.quantity, 0)) {
    throw new Error('Some items are no longer available in the requested quantities.');
  }
  return cartCreate.cart.checkoutUrl;
}
