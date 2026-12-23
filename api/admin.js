import {randomUUID} from 'node:crypto';

import {
  views,
  colorOption,
  colorKey,
  photoLabel,
  parsePhotoLabel,
  defaultColorTag,
  disabledColorTag,
  disabledColors,
  isColorEnabled
} from '../photo-labels.js';

import {
  configurationIssues,
  validCredentials,
  sessionCookie,
  clearCookie,
  authenticated
} from '../server/admin-auth.js';

import {
  gql,
  mutation,
  publications,
  publicationId,
  adminConfigured,
  domain
} from '../server/shopify-admin.js';

const types=['Tops','Outerwear','Headwear','Bottoms','Shop Goods','Youth'];
const id=(v,type)=>{if(typeof v!=='string'||!new RegExp('^gid://shopify/'+type+'/[0-9]+$').test(v))throw new Error('Invalid '+type+' ID.');return v};
const str=(v,max=250)=>{if(typeof v!=='string'||v.length>max)throw new Error('Invalid text field.');return v.trim()};
const money=v=>{if(v===''||v==null||!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1000000)throw new Error('Enter a valid nonnegative price.');return Number(v).toFixed(2)};
const whole=v=>{if(v===''||v==null||!Number.isSafeInteger(Number(v))||Number(v)<0||Number(v)>1000000)throw new Error('Enter a valid stock quantity.');return Number(v)};
const category=v=>{if(!types.includes(v))throw new Error('Choose an NBSS category.');return v};
const status=v=>{if(!['ACTIVE','DRAFT','ARCHIVED'].includes(v))throw new Error('Invalid status.');return v};
const list=v=>Array.isArray(v)?v:[];
const productFields='id title handle status productType vendor descriptionHtml tags totalInventory options{name optionValues{name}} featuredImage{url altText} priceRangeV2{minVariantPrice{amount currencyCode} maxVariantPrice{amount}}';
const variantFields='id title price compareAtPrice sku inventoryQuantity selectedOptions{name value} inventoryItem{id tracked}';
const mediaFields='id alt status mediaContentType preview{image{url}}';
const attempts=new Map();

const catalogWrites=new Set([
  'save',
  'variants',
  'addVariant',
  'addOptions',
  'activateInventory',
  'setInventory',
  'attach',
  'labels',
  'detach',
  'cover',
  'replaceImage',
  'publication'
]);

const mediaWrites=new Set([
  'attach',
  'labels',
  'detach',
  'cover',
  'replaceImage'
]);

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function photoProduct(productId,timeout=20000){
  const {product}=await gql(
    `query ProductMedia($id:ID!){
      product(id:$id){
        title
        tags
        options{
          name
          optionValues{name}
        }
        media(first:250){
          nodes{
            id
            alt
            status
            mediaContentType
            ... on MediaImage{
              fileStatus
              updatedAt
              image{
                url
                width
                height
              }
            }
          }
        }
      }
    }`,
    {id:productId},
    timeout
  );

  if(!product)throw new Error('Product not found.');

  return product;
}

const productImages=async (productId,timeout)=>(await photoProduct(productId,timeout)).media.nodes;

function validColor(product,value,allowNew=false){
  const color=str(value||'',60);
  if(!color)return '';
  const actual=product.options.find(o=>colorOption(o.name))?.optionValues.find(v=>colorKey(v.name)===colorKey(color))?.name;
  if(!actual&&!allowNew)throw new Error('Choose an existing Shopify product color.');
  return actual||color;
}

function makePhotoLabel(product,color,view){
  const selected=validColor(product,color,true);
  if(view&&!views.includes(view))throw new Error('Choose Front, Back or Detail.');
  if(selected&&!view)throw new Error('Choose a view for the selected color.');
  return photoLabel(product.title,selected,view);
}

async function assignFronts(productId,images){
  const fronts=new Map();

  for(const image of images){
    const label=parsePhotoLabel(image.alt);

    if(label.color&&label.view==='Front'&&!fronts.has(colorKey(label.color))){
      fronts.set(colorKey(label.color),image.id);
    }
  }

  if(!fronts.size)return;

  let after=null;

  do{
    const {product}=await gql(
      'query PhotoVariants($id:ID!,$after:String){product(id:$id){variants(first:100,after:$after){nodes{id selectedOptions{name value}} pageInfo{hasNextPage endCursor}}}}',
      {id:productId,after},
      8000
    );

    if(!product)throw new Error('Product not found.');

    const variants=product.variants.nodes.flatMap(v=>{
      const color=v.selectedOptions.find(o=>colorOption(o.name))?.value;
      const mediaId=fronts.get(colorKey(color));

      return mediaId?[{id:v.id,mediaId}]:[];
    });

    if(variants.length){
      await mutation(
        'mutation FrontPhotos($productId:ID!,$variants:[ProductVariantsBulkInput!]!){productVariantsBulkUpdate(productId:$productId,variants:$variants){productVariants{id} userErrors{field message}}}',
        {productId,variants},
        'productVariantsBulkUpdate'
      );
    }

    after=product.variants.pageInfo.hasNextPage
      ?product.variants.pageInfo.endCursor
      :null;

  }while(after);
}

// Wait for Shopify's asynchronous image processing
// before taking a public catalog snapshot.

function mediaCheck(b){
  const productId=id(b.productId,'Product');

  if(b.kind==='attach'){
    const before=list(b.before).map(v=>id(v,'MediaImage'));
    const count=Number(b.count);

    if(before.length>250||!Number.isInteger(count)||count<1||count>30){
      throw new Error('Invalid photo check.');
    }

    return {
      kind:'attach',
      productId,
      before,
      count
    };
  }

  if(b.kind==='labels'){
    const labels=list(b.labels).map(v=>({
      id:id(v.id,'MediaImage'),
      alt:str(v.alt,512)
    }));

    if(!labels.length||labels.length>250){
      throw new Error('Invalid photo labels.');
    }

    return {
      kind:'labels',
      productId,
      labels
    };
  }

  if(b.kind==='replaceImage'){
    const mediaId=id(b.mediaId,'MediaImage');
    const previousUrl=str(b.previousUrl||'',4000);
    const previousUpdatedAt=str(b.previousUpdatedAt||'',100);
    const startedAt=Number(b.startedAt);

    if(!Number.isFinite(startedAt)){
      throw new Error('Invalid image replacement check.');
    }

    return {
      kind:'replaceImage',
      productId,
      mediaId,
      previousUrl,
      previousUpdatedAt,
      startedAt
    };
  }

  if(['cover','detach'].includes(b.kind)){
    return {
      kind:b.kind,
      productId,
      mediaId:id(b.mediaId,'MediaImage')
    };
  }

  throw new Error('Invalid photo check.');
}

async function waitForMedia(check,deadline){
  do{
    if(Date.now()>=deadline)return false;

    const nodes=await productImages(
      check.productId,
      Math.max(1,Math.min(5000,deadline-Date.now()))
    );

    if(check.kind==='attach'){

      const added=nodes.filter(
        m=>m.mediaContentType==='IMAGE'&&!check.before.includes(m.id)
      );

      if(added.some(m=>m.status==='FAILED')){
        throw new Error('Shopify could not process an uploaded photo. Review the product gallery.');
      }

      if(added.length>=check.count&&added.every(m=>m.status==='READY')){
        await assignFronts(check.productId,added);
        return true;
      }

    }else if(check.kind==='labels'){

      const changed=nodes.filter(
        m=>check.labels.some(label=>label.id===m.id&&label.alt===m.alt)
      );

      if(changed.some(m=>m.status==='FAILED')){
        throw new Error('A labeled photo failed processing.');
      }

      if(changed.length===check.labels.length&&changed.every(m=>m.status==='READY')){
        await assignFronts(check.productId,changed);
        return true;
      }

    }else if(check.kind==='replaceImage'){

      const image=nodes.find(m=>m.id===check.mediaId);

      if(!image){
        throw new Error('The selected product image could not be found.');
      }

      if(image.status==='FAILED'||image.fileStatus==='FAILED'){
        throw new Error('Shopify could not process the replacement image.');
      }

      const ready=
        image.status==='READY'&&
        image.fileStatus==='READY'&&
        Boolean(image.image?.url);

      const urlChanged=
        Boolean(image.image?.url)&&
        image.image.url!==check.previousUrl;

      const updatedAt=Date.parse(image.updatedAt||'');

      const previousUpdatedAt=Date.parse(
        check.previousUpdatedAt||''
      );

      const timestampChanged=
        Number.isFinite(updatedAt)&&
        (
          !Number.isFinite(previousUpdatedAt)||
          updatedAt>previousUpdatedAt
        );

      const processingDelayPassed=
        Date.now()-check.startedAt>=10000;

      if(
        ready&&
        processingDelayPassed&&
        (urlChanged||timestampChanged)
      ){
        return true;
      }

    }else if(check.kind==='detach'){

      if(!nodes.some(m=>m.id===check.mediaId)){
        return true;
      }

    }else if(
      nodes[0]?.id===check.mediaId&&
      nodes[0].status==='READY'
    ){

      return true;

    }else if(
      nodes.some(m=>m.id===check.mediaId&&m.status==='FAILED')
    ){

      throw new Error('Shopify could not process the selected cover photo.');

    }

    if(Date.now()+1200>=deadline)return false;

    await sleep(1200);

  }while(Date.now()<deadline);

  return false;
}

async function queueWebsite(check,deadline=Date.now()+18000){
  if(check){
    try{
      if(!await waitForMedia(check,deadline)){
        return {
          queued:false,
          pending:check
        };
      }
    }catch(e){
      return {
        queued:false,
        error:'Photo readiness could not be confirmed. '+e.message,
        check
      };
    }
  }

  try{
    return await actions.deploy();
  }catch{
    return {
      queued:false,
      error:'Automatic website refresh failed. Your Shopify changes are saved.'
    };
  }
}

const checkOrigin=req=>
  req.headers.origin===('https://'+req.headers.host)&&
  (
    !req.headers['sec-fetch-site']||
    req.headers['sec-fetch-site']==='same-origin'
  );

function productData(b,editing=false){
  const title=str(b.title);

  if(!title)throw new Error('Product name is required.');

  const descriptionHtml=str(b.descriptionHtml||'',50000);
  const vendor=str(b.vendor||'New Bedford Ship Supply');
  const productType=category(b.productType);
  const tags=list(b.tags).map(x=>str(x)).filter(Boolean);

  const nextTags=tags
    .filter(t=>!/^NBSS_CATEGORY:/i.test(t))
    .concat('NBSS_CATEGORY:'+productType);

  return {
    title,
    descriptionHtml,
    vendor,
    productType,
    tags:nextTags
  };
}

function newVariants(b){
  const sizes=[...new Set(list(b.sizes).map(x=>str(x,60)).filter(Boolean))];

  const colors=[...new Set(list(b.colors).map(x=>str(x,60)).filter(Boolean))];

  const options=[
    ...(sizes.length?[{name:'Size',values:sizes}]:[]),
    ...(colors.length?[{name:'Color',values:colors}]:[])
  ];

  if(!options.length){
    options.push({
      name:'Title',
      values:['Default Title']
    });
  }

  let combos=[[]];

  for(const option of options){
    combos=combos.flatMap(c=>
      option.values.map(name=>[
        ...c,
        {
          optionName:option.name,
          name
        }
      ])
    );
  }

  if(combos.length>100){
    throw new Error('Create at most 100 variants at once.');
  }

  const price=money(b.price);
  const quantity=whole(b.quantity??0);
  const location=id(b.locationId,'Location');

  return {
    productOptions:options.map((o,i)=>({
      name:o.name,
      position:i+1,
      values:o.values.map(name=>({name}))
    })),

    variants:combos.map(optionValues=>({
      optionValues,
      price,
      inventoryItem:{tracked:true},
      inventoryQuantities:[
        {
          locationId:location,
          name:'available',
          quantity
        }
      ]
    }))
  };
}

function media(b){
  if(list(b.media).length>30){
    throw new Error('Upload up to 30 images at a time.');
  }

  return list(b.media).map(x=>{
    const url=new URL(x.originalSource);

    if(
      url.protocol!=='https:'||
      !/(^|\.)(googleapis\.com|shopify\.com|shopifycdn\.com|amazonaws\.com)$/.test(url.hostname)
    ){
      throw new Error('Invalid Shopify upload source.');
    }

    return {
      originalSource:url.href,
      mediaContentType:'IMAGE',
      alt:str(x.alt||'',512)
    };
  });
}

function optionValues(values,options){
  return list(values).map(value=>{
    const optionName=str(value.optionName,60);
    const option=options.find(option=>option.name===optionName);
    const name=str(value.name,60);

    if(!option||!name){
      throw new Error('Enter a value for each product option.');
    }

    const existing=option.optionValues.find(
      value=>colorKey(value.name)===colorKey(name)
    );

    return {
      optionName,
      name:existing?.name||name
    };
  });
}

async function productOptions(productId){
  const {product}=await gql(
    'query VariantOptions($id:ID!){product(id:$id){options{name optionValues{name}}}}',
    {id:productId}
  );

  if(!product)throw new Error('Product not found.');

  return product.options;
}

const actions={

  async settings(){
    return {
      domain:domain(),
      publications:await publications(),
      configuredPublication:process.env.SHOPIFY_HEADLESS_PUBLICATION_ID||null,
      deployReady:!!process.env.NBSS_DEPLOY_HOOK_URL
    };
  },

  async products(b){
    const data=await gql(
      `query Products($after:String,$query:String){
        products(
          first:40,
          after:$after,
          query:$query,
          sortKey:UPDATED_AT,
          reverse:true
        ){
          nodes{${productFields}}
          pageInfo{hasNextPage endCursor}
        }
      }`,
      {
        after:b.after||null,
        query:b.query||null
      }
    );

    return data.products;
  },

  async counts(){
    const {active,drafts,archived}=await gql(
      '{active:productsCount(query:"status:active"){count precision} drafts:productsCount(query:"status:draft"){count precision} archived:productsCount(query:"status:archived"){count precision}}'
    );

    return {active,drafts,archived};
  },

  async detail(b){
    const productId=id(b.id,'Product');

    const data=await gql(
      `query Product($id:ID!){
        product(id:$id){
          ${productFields}

          options{
            name
            optionValues{
              id
              name
            }
          }

          media(first:100){
            nodes{
              ${mediaFields}
            }
            pageInfo{
              hasNextPage
              endCursor
            }
          }

          variants(first:100){
            nodes{
              ${variantFields}
            }
            pageInfo{
              hasNextPage
              endCursor
            }
          }
        }
      }`,
      {id:productId}
    );

    const p=data.product;

    if(!p){
      throw new Error('Product not found.');
    }

    for(const [field,fields] of [
      ['variants',variantFields],
      ['media',mediaFields]
    ]){
      let page=p[field];

      while(page.pageInfo.hasNextPage){
        const next=await gql(
          `query More($id:ID!,$after:String!){
            product(id:$id){
              ${field}(first:100,after:$after){
                nodes{
                  ${fields}
                }
                pageInfo{
                  hasNextPage
                  endCursor
                }
              }
            }
          }`,
          {
            id:productId,
            after:page.pageInfo.endCursor
          }
        );

        page=next.product[field];

        p[field].nodes.push(...page.nodes);
      }
    }

    const tags=p.tags||[];

    const colorOptions=
      p.options.find(option=>
        colorOption(option.name)
      )?.optionValues||[];

    p.disabledColors=disabledColors(tags);

    p.colorAvailability=colorOptions.map(option=>{
      const color=option.name;

      const matchingVariants=
        p.variants.nodes.filter(variant=>
          variant.selectedOptions.some(selected=>
            colorOption(selected.name)&&
            colorKey(selected.value)===colorKey(color)
          )
        );

      const enabled=isColorEnabled(color,tags);

      const sizes=matchingVariants.map(variant=>{
        const size=variant.selectedOptions.find(
          selected=>/^size$/i.test(selected.name)
        )?.value||'One Size';

        const rawQuantity=variant.inventoryQuantity;

        const quantity=
          rawQuantity==null
            ?null
            :Number(rawQuantity);

        const tracked=
          variant.inventoryItem?.tracked!==false;

        const inStock=tracked
          ?quantity!==null&&quantity>0
          :true;

        return {
          id:variant.id,
          size,
          quantity,
          tracked,
          inStock,
          available:enabled&&inStock
        };
      });

      const totalInventory=sizes.reduce(
        (total,size)=>
          total+Math.max(0,size.quantity||0),
        0
      );

      const hasStock=sizes.some(
        size=>size.inStock
      );

      return {
        color,
        enabled,
        hasStock,
        visible:enabled&&hasStock,
        totalInventory,
        availableSizes:sizes.filter(
          size=>size.available
        ).length,
        totalSizes:sizes.length,
        sizes
      };
    });

    return p;
  },

  async locations(){
    const {locations}=await gql(
      '{locations(first:100,includeInactive:false){nodes{id name}}}'
    );

    return locations.nodes;
  },

  async create(b){
    const input={
      ...productData(b),
      ...newVariants(b),
      status:'DRAFT'
    };

    const photoContext={
      title:input.title,
      options:input.productOptions.map(o=>({
        name:o.name,
        optionValues:o.values
      }))
    };

    const files=media(b).map((x,i)=>({
      originalSource:x.originalSource,
      contentType:'IMAGE',
      alt:
        Object.hasOwn(b.media[i],'color')||
        Object.hasOwn(b.media[i],'view')
          ?makePhotoLabel(
              photoContext,
              b.media[i].color,
              b.media[i].view
            )
          :x.alt||input.title
    }));

    if(files.length){
      input.files=files;
    }

    const result=await mutation(
      'mutation Create($input:ProductSetInput!){productSet(input:$input,synchronous:true){product{id title handle status} userErrors{field message}}}',
      {input},
      'productSet'
    );

    if(!result.product?.id){
      throw new Error('Shopify did not return the new product ID.');
    }

    return result.product;
  },

  async save(b){
    const product={
      id:id(b.id,'Product'),
      ...productData(b,true)
    };

    const current=await photoProduct(product.id);

    const currentTags=current.tags||[];

    const protectedPrefixes=[
      defaultColorTag,
      disabledColorTag, 'NBSS_MERCH_RANK:', 'NBSS_FEATURED'
    ];

    product.tags=product.tags.filter(tag=>
      !protectedPrefixes.some(prefix=>
        tag.toUpperCase().startsWith(prefix)
      )
    );

    product.tags.push(
      ...currentTags.filter(tag=>
        protectedPrefixes.some(prefix=>
          tag.toUpperCase().startsWith(prefix)
        )
      )
    );

    if(Object.hasOwn(b,'defaultColor')){
      const color=validColor(
        current,
        b.defaultColor
      );

      product.tags=product.tags.filter(tag=>
        !tag.toUpperCase().startsWith(
          defaultColorTag
        )
      );

      if(color){
        product.tags.push(
          defaultColorTag+color
        );
      }
    }

    if(Object.hasOwn(b,'colorAvailability')){
      if(!Array.isArray(b.colorAvailability)){
        throw new Error(
          'Invalid color availability settings.'
        );
      }

      if(b.colorAvailability.length>250){
        throw new Error(
          'Too many color availability settings.'
        );
      }

      const disabled=new Set(
        disabledColors(currentTags)
      );

      for(const setting of b.colorAvailability){
        if(
          !setting||
          typeof setting.color!=='string'||
          typeof setting.enabled!=='boolean'
        ){
          throw new Error(
            'Invalid color availability setting.'
          );
        }

        const color=validColor(
          current,
          setting.color
        );

        if(!color){
          throw new Error(
            'Choose an existing product color.'
          );
        }

        const key=colorKey(color);

        if(setting.enabled){
          disabled.delete(key);
        }else{
          disabled.add(key);
        }
      }

      product.tags=product.tags.filter(tag=>
        !tag.toUpperCase().startsWith(
          disabledColorTag
        )
      );

      for(const color of disabled){
        product.tags.push(
          disabledColorTag+color
        );
      }
    }

    if(Object.hasOwn(b,'merchRank')){
      product.tags=product.tags.filter(t=>!/^NBSS_MERCH_RANK:/i.test(t));
      if(b.merchRank!==''){const rank=whole(b.merchRank);if(rank<1||rank>999)throw new Error('Choose a display priority from 1 to 999.');product.tags.push('NBSS_MERCH_RANK:'+rank)}
    }
    if(Object.hasOwn(b,'featured')){
      if(typeof b.featured!=='boolean')throw new Error('Invalid featured setting.');
      product.tags=product.tags.filter(t=>t.toUpperCase()!=='NBSS_FEATURED');
      if(b.featured)product.tags.push('NBSS_FEATURED');
    }
    product.tags=[...new Set(product.tags)];

    delete product.productType;

    const result=await mutation(
      `mutation Save(
        $product:ProductUpdateInput!
      ){
        productUpdate(product:$product){
          product{
            id
            title
            handle
            status
            tags
          }
          userErrors{
            field
            message
          }
        }
      }`,
      {product},
      'productUpdate'
    );

    if(!result.product?.id){
      throw new Error(
        'Shopify did not confirm the product update.'
      );
    }

    return {
      ...result.product,
      disabledColors:disabledColors(
        result.product.tags||[]
      )
    };
  },

  async variants(b){
    const productId=id(b.id,'Product');
    const changes=list(b.variants);

    if(!changes.length||changes.length>100){
      throw new Error('Select 1 to 100 changed variants.');
    }

    const options=changes.some(v=>v.optionValues?.length)
      ?await productOptions(productId)
      :[];

    const variants=changes.map(v=>({
      id:id(v.id,'ProductVariant'),
      price:money(v.price),
      compareAtPrice:
        v.compareAtPrice===''||v.compareAtPrice==null
          ?null
          :money(v.compareAtPrice),
      inventoryItem:{
        sku:str(v.sku||'')
      },
      ...(v.optionValues?.length
        ?{optionValues:optionValues(v.optionValues,options)}
        :{})
    }));

    return mutation(
      'mutation EditVariants($productId:ID!,$variants:[ProductVariantsBulkInput!]!){productVariantsBulkUpdate(productId:$productId,variants:$variants){productVariants{id price sku} userErrors{field message}}}',
      {productId,variants},
      'productVariantsBulkUpdate'
    );
  },

  async addOptions(b){
    const productId=id(b.id,'Product');
    const current=await productOptions(productId);

    const options=[
      ['Color',colorOption,b.color],
      ['Size',name=>/^size$/i.test(name),b.size]
    ]
      .filter(([,matches,value])=>
        value&&!current.some(option=>matches(option.name))
      )
      .map(([name,,value])=>({
        name,
        values:[{name:str(value,60)}]
      }));

    if(!options.length||options.some(option=>!option.values[0].name)){
      throw new Error('Enter a color or size for a missing product option.');
    }

    if(current.filter(option=>option.name!=='Title').length+options.length>3){
      throw new Error('Shopify supports up to three options per product.');
    }

    return mutation(
      'mutation AddOptions($id:ID!,$options:[OptionCreateInput!]!){productOptionsCreate(productId:$id,options:$options,variantStrategy:LEAVE_AS_IS){product{id} userErrors{field message}}}',
      {id:productId,options},
      'productOptionsCreate'
    );
  },

  async addVariant(b){
    const productId=id(b.id,'Product');
    const options=await productOptions(productId);
    const values=optionValues(b.optionValues,options);

    if(
      !values.length||
      values.length!==options.length||
      new Set(values.map(value=>value.optionName)).size!==options.length
    ){
      throw new Error('Enter a value for every product option.');
    }

    const inventoryQuantities=b.locationId
      ?[
        {
          locationId:id(b.locationId,'Location'),
          availableQuantity:whole(b.quantity??0)
        }
      ]
      :undefined;

    if(
      !inventoryQuantities&&
      b.quantity!=null&&
      whole(b.quantity)>0
    ){
      throw new Error('Choose an inventory location for the starting stock.');
    }

    const variants=[
      {
        optionValues:values,
        price:money(b.price),
        inventoryItem:{
          tracked:true,
          sku:str(b.sku||'')
        },
        inventoryQuantities
      }
    ];

    return mutation(
      'mutation AddVariant($productId:ID!,$variants:[ProductVariantsBulkInput!]!){productVariantsBulkCreate(productId:$productId,variants:$variants){productVariants{id title} userErrors{field message}}}',
      {productId,variants},
      'productVariantsBulkCreate'
    );
  },

  async activateInventory(b){
    const inventoryItemId=id(
      b.inventoryItemId,
      'InventoryItem'
    );

    const locationId=id(
      b.locationId,
      'Location'
    );

    return mutation(
      'mutation StockAtLocation($item:ID!,$location:ID!,$key:String!){inventoryActivate(inventoryItemId:$item,locationId:$location) @idempotent(key:$key){inventoryLevel{id} userErrors{field message}}}',
      {
        item:inventoryItemId,
        location:locationId,
        key:randomUUID()
      },
      'inventoryActivate'
    );
  },

  async inventory(b){
    const locationId=id(b.locationId,'Location');
    const ids=list(b.ids).map(x=>id(x,'InventoryItem'));

    if(!ids.length||ids.length>100){
      throw new Error('Select up to 100 inventory items.');
    }

    const {nodes}=await gql(
      'query Levels($ids:[ID!]!,$locationId:ID!){nodes(ids:$ids){... on InventoryItem{id tracked inventoryLevel(locationId:$locationId){quantities(names:["available"]){name quantity}}}}}',
      {ids,locationId}
    );

    return nodes;
  },

  async setInventory(b){
    const quantities=list(b.quantities).map(v=>({
      inventoryItemId:id(
        v.inventoryItemId,
        'InventoryItem'
      ),
      locationId:id(
        b.locationId,
        'Location'
      ),
      quantity:whole(v.quantity),
      changeFromQuantity:(()=>{
        const value=Number(v.previous);

        if(
          !Number.isSafeInteger(value)||
          Math.abs(value)>1000000
        ){
          throw new Error('Invalid original quantity.');
        }

        return value;
      })()
    }));

    if(!quantities.length||quantities.length>100){
      throw new Error('Select 1 to 100 changed quantities.');
    }

    return mutation(
      'mutation Inventory($input:InventorySetQuantitiesInput!,$key:String!){inventorySetQuantities(input:$input) @idempotent(key:$key){inventoryAdjustmentGroup{createdAt} userErrors{field message code}}}',
      {
        input:{
          name:'available',
          reason:'correction',
          quantities
        },
        key:randomUUID()
      },
      'inventorySetQuantities'
    );
  },

  async stage(b){
    const filename=str(b.filename,200);
    const mimeType=str(b.mimeType,100);

    if(!/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(mimeType)){
      throw new Error('Select a supported product image.');
    }

    const p=await mutation(
      'mutation Stage($input:[StagedUploadInput!]!){stagedUploadsCreate(input:$input){stagedTargets{url resourceUrl parameters{name value}} userErrors{field message}}}',
      {
        input:[
          {
            filename,
            mimeType,
            resource:'PRODUCT_IMAGE',
            httpMethod:'POST'
          }
        ]
      },
      'stagedUploadsCreate'
    );

    if(!p.stagedTargets?.[0]?.url){
      throw new Error('Shopify did not provide an upload target.');
    }

    return p.stagedTargets[0];
  },

  async attach(b){
    const product={
      id:id(b.id,'Product')
    };

    const current=await photoProduct(product.id);
    const images=media(b);

    if(!images.length){
      throw new Error('Select images first.');
    }

    images.forEach((image,i)=>{
      const input=b.media[i];

      if(
        Object.hasOwn(input,'color')||
        Object.hasOwn(input,'view')
      ){
        image.alt=makePhotoLabel(
          current,
          input.color,
          input.view
        );
      }
    });

    const before=current.media.nodes
      .filter(m=>m.mediaContentType==='IMAGE')
      .map(m=>m.id);

    const result=await mutation(
      'mutation Attach($product:ProductUpdateInput!,$media:[CreateMediaInput!]){productUpdate(product:$product,media:$media){product{id} userErrors{field message}}}',
      {product,media:images},
      'productUpdate'
    );

    return {
      ...result,
      photoCheck:{
        kind:'attach',
        productId:product.id,
        before,
        count:images.length
      }
    };
  },

  // Replace an existing image without deleting
  // its media record or changing its associations.

  async replaceImage(b){
    const productId=id(
      b.id,
      'Product'
    );

    const mediaId=id(
      b.mediaId,
      'MediaImage'
    );

    const product=await photoProduct(
      productId
    );

    const existingImage=product.media.nodes.find(
      image=>
        image.id===mediaId&&
        image.mediaContentType==='IMAGE'
    );

    if(!existingImage){
      throw new Error(
        'The selected image does not belong to this product.'
      );
    }

    if(
      existingImage.status!=='READY'||
      existingImage.fileStatus!=='READY'
    ){
      throw new Error(
        'This image is still processing. Please try again shortly.'
      );
    }

    const originalSource=str(
      b.originalSource,
      4000
    );

    let sourceUrl;

    try{
      sourceUrl=new URL(originalSource);
    }catch{
      throw new Error(
        'Invalid replacement image upload.'
      );
    }

    const allowedHost=
      /(^|\.)(googleapis\.com|shopify\.com|shopifycdn\.com|amazonaws\.com)$/
        .test(sourceUrl.hostname);

    if(
      sourceUrl.protocol!=='https:'||
      sourceUrl.username||
      sourceUrl.password||
      !allowedHost
    ){
      throw new Error(
        'The replacement must be uploaded through Shopify.'
      );
    }

    const startedAt=Date.now();

    const result=await mutation(
      `mutation ReplaceProductImage(
        $files:[FileUpdateInput!]!
      ){
        fileUpdate(files:$files){
          files{
            id
            alt
            fileStatus
            updatedAt

            ... on MediaImage{
              image{
                url
              }
            }
          }

          userErrors{
            field
            message
          }
        }
      }`,
      {
        files:[
          {
            id:mediaId,
            originalSource:sourceUrl.href
          }
        ]
      },
      'fileUpdate'
    );

    if(!result.files?.some(file=>file.id===mediaId)){
      throw new Error(
        'Shopify did not confirm the image replacement.'
      );
    }

    return {
      ...result,
      photoCheck:{
        kind:'replaceImage',
        productId,
        mediaId,
        previousUrl:existingImage.image?.url||'',
        previousUpdatedAt:existingImage.updatedAt||'',
        startedAt
      }
    };
  },

  async labels(b){
    const productId=id(b.id,'Product');
    const product=await photoProduct(productId);
    const changes=list(b.labels);

    if(!changes.length||changes.length>250){
      throw new Error('Select 1 to 250 photos to label.');
    }

    const files=changes.map(change=>{
      const mediaId=id(
        change.id,
        'MediaImage'
      );

      if(!product.media.nodes.some(
        m=>m.id===mediaId&&m.mediaContentType==='IMAGE'
      )){
        throw new Error(
          'The selected photo does not belong to this product.'
        );
      }

      return {
        id:mediaId,
        alt:makePhotoLabel(
          product,
          change.color,
          change.view
        )
      };
    });

    await mutation(
      'mutation PhotoLabels($files:[FileUpdateInput!]!){fileUpdate(files:$files){files{id} userErrors{field message}}}',
      {files},
      'fileUpdate'
    );

    return {
      photoCheck:{
        kind:'labels',
        productId,
        labels:files
      }
    };
  },

  async detach(b){
    const productId=id(b.id,'Product');
    const mediaId=id(b.mediaId,'MediaImage');

    const files=[
      {
        id:mediaId,
        referencesToRemove:[productId]
      }
    ];

    return mutation(
      'mutation Detach($files:[FileUpdateInput!]!){fileUpdate(files:$files){files{id} userErrors{field message}}}',
      {files},
      'fileUpdate'
    );
  },

  async cover(b){
    const productId=id(b.id,'Product');
    const mediaId=id(b.mediaId,'MediaImage');

    return mutation(
      'mutation Cover($id:ID!,$moves:[MoveInput!]!){productReorderMedia(id:$id,moves:$moves){job{id done} mediaUserErrors{field message}}}',
      {
        id:productId,
        moves:[
          {
            id:mediaId,
            newPosition:'0'
          }
        ]
      },
      'productReorderMedia'
    );
  },

  async publication(b){
    const productId=id(b.id,'Product');
    const next=status(b.status);

    const pub=next==='ACTIVE'
      ?await publicationId(b.publication)
      :null;

    const result=await mutation(
      'mutation Status($product:ProductUpdateInput!){productUpdate(product:$product){product{id status title} userErrors{field message}}}',
      {
        product:{
          id:productId,
          status:next
        }
      },
      'productUpdate'
    );

    if(pub){
      try{
        await mutation(
          'mutation Publish($id:ID!,$input:[PublicationInput!]!){publishablePublish(id:$id,input:$input){userErrors{field message}}}',
          {
            id:productId,
            input:[
              {
                publicationId:pub
              }
            ]
          },
          'publishablePublish'
        );
      }catch(e){
        const error=new Error(
          'Product status changed to Active, but publishing to Headless failed. '+e.message
        );

        error.catalogChanged=true;

        throw error;
      }
    }

    return result.product;
  },

  async orders(b){
    return (
      await gql(
        'query Orders($after:String,$query:String){orders(first:30,after:$after,query:$query,sortKey:CREATED_AT,reverse:true){nodes{id name createdAt displayFinancialStatus displayFulfillmentStatus totalPriceSet{shopMoney{amount currencyCode}}} pageInfo{hasNextPage endCursor}}}',
        {
          after:b.after||null,
          query:b.query||null
        }
      )
    ).orders;
  },

  async discounts(b){
    return (
      await gql(
        'query Discounts($after:String){discountNodes(first:40,after:$after){nodes{id discount{... on DiscountCodeBasic{title status startsAt endsAt codes(first:1){nodes{code}}} ... on DiscountAutomaticBasic{title status startsAt endsAt}}} pageInfo{hasNextPage endCursor}}}',
        {
          after:b.after||null
        }
      )
    ).discountNodes;
  },

  async discountCreate(b){
    const code=str(b.code,100);
    const kind=b.kind||'percent',amount=Number(kind==='fixed'?b.amount:b.percent);
    if(!code||!['fixed','percent'].includes(kind)||!Number.isFinite(amount)||amount<=0||(kind==='percent'&&amount>100)||(kind==='fixed'&&amount>1000000))throw new Error('Enter a valid discount code and value.');
    const startsAt=b.startsAt?new Date(b.startsAt):new Date();
    if(!Number.isFinite(startsAt.getTime()))throw new Error('Choose a valid start date.');
    const products=[...new Set(list(b.productIds).map(x=>id(x,'Product')))];
    if(products.length>250)throw new Error('Choose at most 250 eligible products.');
    const basicCodeDiscount={
      title:code,code,startsAt:startsAt.toISOString(),context:{all:'ALL'},
      customerGets:{value:kind==='fixed'?{discountAmount:{amount:money(amount),appliesOnEachItem:false}}:{percentage:amount/100},
        items:products.length?{products:{productsToAdd:products}}:{all:true}},
      appliesOncePerCustomer:!!b.once
    };
    if(b.endsAt){const end=new Date(b.endsAt);if(!Number.isFinite(end.getTime())||end<=startsAt||end<=new Date())throw new Error('Choose an expiration after the start and current time.');basicCodeDiscount.endsAt=end.toISOString()}
    if(b.minimum!==''&&b.minimum!=null&&Number(b.minimum)>0)basicCodeDiscount.minimumRequirement={subtotal:{greaterThanOrEqualToSubtotal:money(b.minimum)}};
    if(b.limit){
      basicCodeDiscount.usageLimit=whole(b.limit);
    }

    return mutation(
      'mutation Discount($basicCodeDiscount:DiscountCodeBasicInput!){discountCodeBasicCreate(basicCodeDiscount:$basicCodeDiscount){codeDiscountNode{id} userErrors{field message}}}',
      {basicCodeDiscount},
      'discountCodeBasicCreate'
    );
  },

  async syncMedia(b){
    return queueWebsite(
      mediaCheck(b.check)
    );
  },

  async deploy(){
    const url=new URL(
      process.env.NBSS_DEPLOY_HOOK_URL||
      'https://invalid.invalid'
    );

    if(
      url.origin!=='https://api.vercel.com'||
      !url.pathname.startsWith('/v1/integrations/deploy/')
    ){
      throw new Error(
        'Set NBSS_DEPLOY_HOOK_URL to the Vercel production deploy hook.'
      );
    }

    let response;

    try{
      response=await fetch(
        url,
        {
          method:'POST',
          redirect:'error',
          signal:AbortSignal.timeout(10000)
        }
      );
    }catch{
      throw new Error(
        'Vercel could not be reached. Retry the website refresh.'
      );
    }

    if(!response.ok){
      throw new Error(
        'Vercel did not accept the deployment request.'
      );
    }

    return {
      queued:true
    };
  }
};

export default async function handler(req,res){
  res.setHeader(
    'Cache-Control',
    'private, no-store'
  );

  res.setHeader(
    'X-Content-Type-Options',
    'nosniff'
  );

  res.setHeader(
    'X-Robots-Tag',
    'noindex, nofollow'
  );

  if(process.env.VERCEL_ENV==='preview')return res.status(403).json({error:'Staff operations are disabled in preview deployments.'});

  if(req.method!=='POST'){
    return res.status(405).json({
      error:'Method not allowed.'
    });
  }

  if(!checkOrigin(req)){
    return res.status(403).json({
      error:'Invalid request origin.'
    });
  }

  const body=
    typeof req.body==='object'&&req.body
      ?req.body
      :{};

  const action=body.action;

  if(action==='login'){
    const issues=configurationIssues();

    if(issues.length){
      return res.status(503).json({
        error:issues.join(' ')+
          ' Update the Production variables in Vercel and redeploy.'
      });
    }

    const key=String(
      req.headers['x-vercel-forwarded-for']||
      req.headers['x-forwarded-for']||
      'unknown'
    ).split(',')[0];

    const now=Date.now();

    for(const [k,v] of attempts){
      if(v.until<now){
        attempts.delete(k);
      }
    }

    const record=attempts.get(key)||{
      count:0,
      until:now+15*60000
    };

    if(record.count>=8){
      return res.status(429).json({
        error:'Too many attempts. Try again in 15 minutes.'
      });
    }

    if(!validCredentials(body.username,body.password)){
      record.count++;

      attempts.set(key,record);

      return res.status(401).json({
        error:'Incorrect username or password.'
      });
    }

    attempts.delete(key);

    res.setHeader(
      'Set-Cookie',
      sessionCookie()
    );

    return res.status(200).json({
      ok:true
    });
  }

  if(!authenticated(req)){
    return res.status(401).json({
      error:'Sign in to continue.'
    });
  }

  if(action==='logout'){
    res.setHeader(
      'Set-Cookie',
      clearCookie()
    );

    return res.status(200).json({
      ok:true
    });
  }

  if(action==='session'){
    return res.status(200).json({
      ok:true,
      shopifyConfigured:adminConfigured(),
      deployReady:!!process.env.NBSS_DEPLOY_HOOK_URL
    });
  }

  if(!Object.hasOwn(actions,action)){
    return res.status(404).json({
      error:'Unknown action.'
    });
  }

  try{
    const started=Date.now();

    const data=await actions[action](body);

    if(catalogWrites.has(action)){

      if(
        body.deferWebsite===true&&
        !mediaWrites.has(action)
      ){
        return res.status(200).json({
          data,
          website:{
            deferred:true
          }
        });
      }

      const check=[
        'attach',
        'labels',
        'replaceImage'
      ].includes(action)
        ?data.photoCheck
        :mediaWrites.has(action)
          ?mediaCheck({
            kind:action,
            productId:body.id,
            mediaId:body.mediaId
          })
          :null;

      const website=await queueWebsite(
        check,
        Math.min(
          started+43000,
          Date.now()+18000
        )
      );

      return res.status(200).json({
        data,
        website
      });
    }

    return res.status(200).json({
      data
    });

  }catch(error){

    if(error.catalogChanged){

      const website=body.deferWebsite===true
        ?{deferred:true}
        :await queueWebsite();

      return res.status(400).json({
        error:error.message,
        website
      });
    }

    return res.status(400).json({
      error:error.message||'Request failed.'
    });
  }
}

