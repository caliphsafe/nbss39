import {colorOption,colorKey,chosenColor,labeledPhotos} from './photo-labels.js';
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
const productFields = `handle title description productType tags createdAt options { name } featuredImage { url }
  images(first: 100) { nodes { url altText } pageInfo { hasNextPage endCursor } }
  variants(first: 100) { nodes { ${variantFields} } pageInfo { hasNextPage endCursor } }`;

function category(product) {
  const text = [product.productType, product.title, ...product.tags].join(' ').toLowerCase();
  if (/\b(youth|toddler|kids?|children|boys|girls|infant)\b/.test(text)) return 5;
  const assigned = product.tags.find(tag => /^NBSS_CATEGORY:/i.test(tag));
  const assignedCategory = {'tops':1,'outerwear':2,'bottoms':3,'headwear':4,'youth':5,'shop goods':6}[assigned?.split(':').slice(1).join(':').toLowerCase()];
  if (assignedCategory) return assignedCategory;
  if (/\b(hats?|headwear|caps?|beanies?|snapbacks?|trucker|watch cap|bucket hat|balaclava|visors?)\b/.test(text)) return 4;
  if (/\b(pants|bottoms|joggers?|shorts|sweatpants|trousers|jeans|leggings)\b/.test(text)) return 3;
  if (/\b(outerwear|jackets?|hooded|hoodies?|sweatshirts?|fleeces?|vests?|zip|pullovers?|windbreakers?)\b/.test(text)) return 2;
  if (/\b(tops?|t-shirts?|tees?|shirts?|henleys?|polos?|tank top|long sleeve)\b/.test(text)) return 1;
  if (/\b(shop goods|accessories|stickers?|patches?|decals?|mugs?|drinkware|keychains?|totes?)\b/.test(text)) return 6;
  return null;
}

export async function syncCatalog(config) {
  const catalog = [];
  let after = null;
  while (true) {
    const {products} = await shopifyRequest(config, `query Catalog($after: String) {
      products(first: 12, after: $after, sortKey: BEST_SELLING) {
        nodes { ${productFields} } pageInfo { endCursor hasNextPage }
      }
    }`, {after});
    for (const product of products.nodes) {
      const cat = category(product);
      if (!cat) continue;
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
          }`, {handle:product.handle, after:page.pageInfo.endCursor});
        page = next.product.variants;
      }
      if (!variants.length) continue;
      const price = Math.min(...variants.map(variant => variant.price));
      const photoDetails=[];
      let imagePage=product.images;
      while(true){
        photoDetails.push(...imagePage.nodes.map(image=>({src:image.url,alt:image.altText||''})));
        if(!imagePage.pageInfo?.hasNextPage)break;
        const next=await shopifyRequest(config,'query ProductPhotos($handle:String!,$after:String!){product(handle:$handle){images(first:100,after:$after){nodes{url altText} pageInfo{endCursor hasNextPage}}}}',{handle:product.handle,after:imagePage.pageInfo.endCursor});
        imagePage=next.product.images;
      }
      const ci=options.findIndex(colorOption);
      const wanted=chosenColor(product.tags);
      const defaultColor=ci>=0&&variants.find(v=>colorKey(v.values[ci])===colorKey(wanted))?.values[ci]||'';
      const matching=defaultColor?variants.filter(v=>colorKey(v.values[ci])===colorKey(defaultColor)):[];
      const variantCover=matching.find(v=>v.available&&v.image)?.image||matching.find(v=>v.image)?.image;
      const cover=labeledPhotos(photoDetails,defaultColor,variantCover)[0]?.src||variantCover||product.featuredImage?.url;
      catalog.push({
        handle:product.handle, cat, merchandising:[product.title, product.productType, ...product.tags].join(' '), name:product.title, options, variants, price,
        image:cover || '/images/nbss-logo.png',
        defaultColor, photoDetails,
        url:'https://nbshipsupply.com/products/' + product.handle,
        publishedAt:product.createdAt,
        from:variants.some(variant => variant.price !== price),
        description:[product.description.trim()],
        sourceImage:cover,
        images:[...new Set([...photoDetails.map(image => image.src), ...variants.map(variant => variant.image).filter(Boolean)])]
      });
    }
    if (!products.pageInfo.hasNextPage) break;
    after = products.pageInfo.endCursor;
  }
  if (!catalog.length) throw new Error('Shopify returned no apparel for Headless. Verify product publication and categories.');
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

