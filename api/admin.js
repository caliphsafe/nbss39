import {randomUUID} from 'node:crypto';
import {configurationIssues,validCredentials,sessionCookie,clearCookie,authenticated} from '../server/admin-auth.js';
import {gql,mutation,publications,publicationId,adminConfigured,domain} from '../server/shopify-admin.js';

const types=['Tops','Outerwear','Headwear','Bottoms','Shop Goods','Youth'];
const id=(v,type)=>{if(typeof v!=='string'||!new RegExp('^gid://shopify/'+type+'/[0-9]+$').test(v))throw new Error('Invalid '+type+' ID.');return v};
const str=(v,max=250)=>{if(typeof v!=='string'||v.length>max)throw new Error('Invalid text field.');return v.trim()};
const money=v=>{if(v===''||v==null||!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1000000)throw new Error('Enter a valid nonnegative price.');return Number(v).toFixed(2)};
const whole=v=>{if(v===''||v==null||!Number.isSafeInteger(Number(v))||Number(v)<0||Number(v)>1000000)throw new Error('Enter a valid stock quantity.');return Number(v)};
const category=v=>{if(!types.includes(v))throw new Error('Choose an NBSS category.');return v};
const status=v=>{if(!['ACTIVE','DRAFT','ARCHIVED'].includes(v))throw new Error('Invalid status.');return v};
const list=v=>Array.isArray(v)?v:[];
const productFields='id title handle status productType vendor descriptionHtml tags totalInventory featuredImage{url altText} priceRangeV2{minVariantPrice{amount currencyCode} maxVariantPrice{amount}}';
const variantFields='id title price compareAtPrice sku inventoryQuantity selectedOptions{name value} inventoryItem{id tracked}';
const mediaFields='id alt status mediaContentType preview{image{url}}';
const attempts=new Map();
const checkOrigin=req=>req.headers.origin===('https://'+req.headers.host) && (!req.headers['sec-fetch-site']||req.headers['sec-fetch-site']==='same-origin');
function productData(b,editing=false) {
  const title=str(b.title);if(!title)throw new Error('Product name is required.');
  const descriptionHtml=str(b.descriptionHtml||'',50000);
  const vendor=str(b.vendor||'New Bedford Ship Supply');
  const productType=category(b.productType);
  const tags=list(b.tags).map(x=>str(x)).filter(Boolean);
  // Explicit category tags take precedence in the storefront while preserving unrelated Shopify tags.
  const nextTags=tags.filter(t=>!/^NBSS_CATEGORY:/i.test(t)).concat('NBSS_CATEGORY:'+productType);
  return {title,descriptionHtml,vendor,productType,tags:nextTags};
}
function newVariants(b) {
  const sizes=[...new Set(list(b.sizes).map(x=>str(x,60)).filter(Boolean))];
  const colors=[...new Set(list(b.colors).map(x=>str(x,60)).filter(Boolean))];
  const options=[...(sizes.length?[{name:'Size',values:sizes}]:[]),...(colors.length?[{name:'Color',values:colors}]:[])];
  if(!options.length) options.push({name:'Title',values:['Default Title']});
  let combos=[[]];
  for(const option of options) combos=combos.flatMap(c=>option.values.map(name=>[...c,{optionName:option.name,name}]));
  if(combos.length>100)throw new Error('Create at most 100 variants at once.');
  const price=money(b.price),quantity=whole(b.quantity??0), location=id(b.locationId,'Location');
  return {productOptions:options.map((o,i)=>({name:o.name,position:i+1,values:o.values.map(name=>({name}))})),
    variants:combos.map(optionValues=>({optionValues,price,inventoryItem:{tracked:true},inventoryQuantities:[{locationId:location,name:'available',quantity}]}))};
}
function media(b) {
  if(list(b.media).length>30)throw new Error('Upload up to 30 images at a time.');
  return list(b.media).map(x=>{
    const url=new URL(x.originalSource);
    if(url.protocol!=='https:' || !/(^|\.)(googleapis\.com|shopify\.com|shopifycdn\.com|amazonaws\.com)$/.test(url.hostname))throw new Error('Invalid Shopify upload source.');
    return {originalSource:url.href,mediaContentType:'IMAGE',alt:str(x.alt||'',512)};
  });
}
const actions={
  async settings(){return {domain:domain(),publications:await publications(),configuredPublication:process.env.SHOPIFY_HEADLESS_PUBLICATION_ID||null,deployReady:!!process.env.NBSS_DEPLOY_HOOK_URL}},
  async products(b){
    const data=await gql(`query Products($after:String,$query:String){products(first:40,after:$after,query:$query,sortKey:UPDATED_AT,reverse:true){nodes{${productFields}} pageInfo{hasNextPage endCursor}}}`,{after:b.after||null,query:b.query||null});
    return data.products;
  },
  async counts(){
    const {active,drafts,archived}=await gql('{active:productsCount(query:"status:active"){count precision} drafts:productsCount(query:"status:draft"){count precision} archived:productsCount(query:"status:archived"){count precision}}');
    return {active,drafts,archived};
  },
  async detail(b){
    const productId=id(b.id,'Product');
    const data=await gql(`query Product($id:ID!){product(id:$id){${productFields} options{name optionValues{id name}} media(first:100){nodes{${mediaFields}} pageInfo{hasNextPage endCursor}} variants(first:100){nodes{${variantFields}} pageInfo{hasNextPage endCursor}}}}`,{id:productId});
    const p=data.product;if(!p)throw new Error('Product not found.');
    for(const [field,fields] of [['variants',variantFields],['media',mediaFields]]) {
      let page=p[field];
      while(page.pageInfo.hasNextPage){page=(await gql(`query More($id:ID!,$after:String!){product(id:$id){${field}(first:100,after:$after){nodes{${fields}} pageInfo{hasNextPage endCursor}}}}`,{id:productId,after:page.pageInfo.endCursor})).product[field];p[field].nodes.push(...page.nodes)}
    }
    return p;
  },
  async locations(){
    const {locations}=await gql('{locations(first:100,includeInactive:false){nodes{id name}}}');
    return locations.nodes;
  },
  async create(b){
    const input={...productData(b),...newVariants(b),status:'DRAFT'};
    // Draft is always created first. Publication is a separate explicit action.
    const files=media(b).map(x=>({originalSource:x.originalSource,contentType:'IMAGE',alt:x.alt||input.title}));
    if(files.length) input.files=files;
    const result=await mutation('mutation Create($input:ProductSetInput!){productSet(input:$input,synchronous:true){product{id title handle status} userErrors{field message}}}',{input},'productSet');
    if(!result.product?.id)throw new Error('Shopify did not return the new product ID.');
    return result.product;
  },
  async save(b){
    const product={id:id(b.id,'Product'),...productData(b,true)};
    // Keep the original Shopify product type so existing automated collections keep working.
    delete product.productType;
    const result=await mutation('mutation Save($product:ProductUpdateInput!){productUpdate(product:$product){product{id title handle status} userErrors{field message}}}',{product},'productUpdate');
    return result.product;
  },
  async variants(b){
    const productId=id(b.id,'Product');
    const variants=list(b.variants).map(v=>({id:id(v.id,'ProductVariant'),price:money(v.price),compareAtPrice:v.compareAtPrice===''||v.compareAtPrice==null?null:money(v.compareAtPrice),inventoryItem:{sku:str(v.sku||'')}}));
    if(!variants.length||variants.length>100)throw new Error('Select 1 to 100 changed variants.');
    return mutation('mutation Prices($productId:ID!,$variants:[ProductVariantsBulkInput!]!){productVariantsBulkUpdate(productId:$productId,variants:$variants){productVariants{id price sku} userErrors{field message}}}',{productId,variants},'productVariantsBulkUpdate');
  },
  async addVariant(b){
    const productId=id(b.id,'Product');
    const optionValues=list(b.optionValues).map(v=>({optionName:str(v.optionName,60),name:str(v.name,60)}));
    if(!optionValues.length)throw new Error('Enter option values.');
    const variants=[{optionValues,price:money(b.price),inventoryItem:{tracked:true,sku:str(b.sku||'')}}];
    return mutation('mutation AddVariant($productId:ID!,$variants:[ProductVariantsBulkInput!]!){productVariantsBulkCreate(productId:$productId,variants:$variants){productVariants{id title} userErrors{field message}}}',{productId,variants},'productVariantsBulkCreate');
  },
  async inventory(b){
    const locationId=id(b.locationId,'Location');
    const ids=list(b.ids).map(x=>id(x,'InventoryItem'));
    if(!ids.length||ids.length>100)throw new Error('Select up to 100 inventory items.');
    const {nodes}=await gql('query Levels($ids:[ID!]!,$locationId:ID!){nodes(ids:$ids){... on InventoryItem{id tracked inventoryLevel(locationId:$locationId){quantities(names:["available"]){name quantity}}}}}',{ids,locationId});
    return nodes;
  },
  async setInventory(b){
    const quantities=list(b.quantities).map(v=>({inventoryItemId:id(v.inventoryItemId,'InventoryItem'),locationId:id(b.locationId,'Location'),quantity:whole(v.quantity),changeFromQuantity:(()=>{const value=Number(v.previous);if(!Number.isSafeInteger(value)||Math.abs(value)>1000000)throw new Error("Invalid original quantity.");return value})()}));
    if(!quantities.length||quantities.length>100)throw new Error('Select 1 to 100 changed quantities.');
    return mutation('mutation Inventory($input:InventorySetQuantitiesInput!,$key:String!){inventorySetQuantities(input:$input) @idempotent(key:$key){inventoryAdjustmentGroup{createdAt} userErrors{field message code}}}',{input:{name:'available',reason:'correction',quantities},key:randomUUID()},'inventorySetQuantities');
  },
  async stage(b){
    const filename=str(b.filename,200),mimeType=str(b.mimeType,100);
    if(!/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(mimeType))throw new Error('Select a supported product image.');
    const p=await mutation('mutation Stage($input:[StagedUploadInput!]!){stagedUploadsCreate(input:$input){stagedTargets{url resourceUrl parameters{name value}} userErrors{field message}}}',{input:[{filename,mimeType,resource:'PRODUCT_IMAGE',httpMethod:'POST'}]},'stagedUploadsCreate');
    if(!p.stagedTargets?.[0]?.url)throw new Error('Shopify did not provide an upload target.');
    return p.stagedTargets[0];
  },
  async attach(b){
    const product={id:id(b.id,'Product')};
    const images=media(b);
    if(!images.length)throw new Error('Select images first.');
    return mutation('mutation Attach($product:ProductUpdateInput!,$media:[CreateMediaInput!]){productUpdate(product:$product,media:$media){product{id} userErrors{field message}}}',{product,media:images},'productUpdate');
  },
  async detach(b){
    const productId=id(b.id,'Product'), mediaId=id(b.mediaId,'MediaImage');
    const files=[{id:mediaId,referencesToRemove:[productId]}];
    return mutation('mutation Detach($files:[FileUpdateInput!]!){fileUpdate(files:$files){files{id} userErrors{field message}}}',{files},'fileUpdate');
  },
  async cover(b){
    const productId=id(b.id,'Product'),mediaId=id(b.mediaId,'MediaImage');
    return mutation('mutation Cover($id:ID!,$moves:[MoveInput!]!){productReorderMedia(id:$id,moves:$moves){job{id done} mediaUserErrors{field message}}}',{id:productId,moves:[{id:mediaId,newPosition:'0'}]},'productReorderMedia');
  },
  async publication(b){
    const productId=id(b.id,'Product'),next=status(b.status);
    const pub=next==='ACTIVE'?await publicationId(b.publication):null;
    const result=await mutation('mutation Status($product:ProductUpdateInput!){productUpdate(product:$product){product{id status title} userErrors{field message}}}',{product:{id:productId,status:next}},'productUpdate');
    if(pub){
      try{await mutation('mutation Publish($id:ID!,$input:[PublicationInput!]!){publishablePublish(id:$id,input:$input){userErrors{field message}}}',{id:productId,input:[{publicationId:pub}]},'publishablePublish')}
      catch(e){throw new Error('Product status changed to Active, but publishing to Headless failed. '+e.message)}
    }
    return result.product;
  },
  async orders(b){
    return (await gql('query Orders($after:String,$query:String){orders(first:30,after:$after,query:$query,sortKey:CREATED_AT,reverse:true){nodes{id name createdAt displayFinancialStatus displayFulfillmentStatus totalPriceSet{shopMoney{amount currencyCode}}} pageInfo{hasNextPage endCursor}}}',{after:b.after||null,query:b.query||null})).orders;
  },
  async discounts(b){
    return (await gql('query Discounts($after:String){discountNodes(first:40,after:$after){nodes{id discount{... on DiscountCodeBasic{title status startsAt endsAt codes(first:1){nodes{code}}} ... on DiscountAutomaticBasic{title status startsAt endsAt}}} pageInfo{hasNextPage endCursor}}}',{after:b.after||null})).discountNodes;
  },
  async discountCreate(b){
    const code=str(b.code,100),percent=Number(b.percent);if(!code||!Number.isFinite(percent)||percent<=0||percent>100)throw new Error('Enter a code and a percentage from 1 to 100.');
    const basicCodeDiscount={title:code,code,startsAt:new Date().toISOString(),context:{all:"ALL"},customerGets:{value:{percentage:percent/100},items:{all:true}},appliesOncePerCustomer:!!b.once};
    if(b.endsAt){const date=new Date(b.endsAt);if(!Number.isFinite(date.getTime())||date<=new Date())throw new Error('Choose a future expiration.');basicCodeDiscount.endsAt=date.toISOString()}
    if(b.limit)basicCodeDiscount.usageLimit=whole(b.limit);
    return mutation('mutation Discount($basicCodeDiscount:DiscountCodeBasicInput!){discountCodeBasicCreate(basicCodeDiscount:$basicCodeDiscount){codeDiscountNode{id} userErrors{field message}}}',{basicCodeDiscount},'discountCodeBasicCreate');
  },
  async deploy(){
    const url=new URL(process.env.NBSS_DEPLOY_HOOK_URL||'https://invalid.invalid');
    if(url.origin!=='https://api.vercel.com'||!url.pathname.startsWith('/v1/integrations/deploy/'))throw new Error('Set NBSS_DEPLOY_HOOK_URL to the Vercel production deploy hook.');
    const response=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error('Vercel did not accept the deployment request.');
    return {queued:true};
  }
};
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed.'});
  if(!checkOrigin(req))return res.status(403).json({error:'Invalid request origin.'});
  const body=typeof req.body==='object'&&req.body?req.body:{},action=body.action;
  if(action==='login'){
    const issues=configurationIssues();
    if(issues.length)return res.status(503).json({error:issues.join(' ')+' Update the Production variables in Vercel and redeploy.'});
    const key=String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||'unknown').split(',')[0];
    const now=Date.now();for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);
    const record=attempts.get(key)||{count:0,until:now+15*60000};
    if(record.count>=8)return res.status(429).json({error:'Too many attempts. Try again in 15 minutes.'});
    if(!validCredentials(body.username,body.password)){record.count++;attempts.set(key,record);return res.status(401).json({error:'Incorrect username or password.'})}
    attempts.delete(key);res.setHeader('Set-Cookie',sessionCookie());return res.status(200).json({ok:true});
  }
  if(!authenticated(req))return res.status(401).json({error:'Sign in to continue.'});
  if(action==='logout'){res.setHeader('Set-Cookie',clearCookie());return res.status(200).json({ok:true})}
  if(action==='session')return res.status(200).json({ok:true,shopifyConfigured:adminConfigured(),deployReady:!!process.env.NBSS_DEPLOY_HOOK_URL});
  if(!Object.hasOwn(actions,action))return res.status(404).json({error:'Unknown action.'});
  try{return res.status(200).json({data:await actions[action](body)})}
  catch(error){return res.status(400).json({error:error.message||'Request failed.'})}
}
