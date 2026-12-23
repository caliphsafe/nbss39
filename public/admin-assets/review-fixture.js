// Isolated review fixture. Never included in the production candidate.
const gid=(type,i)=>'gid://shopify/'+type+'/'+i;
const choices=['Navy','Black'],sizes=['S','M','L','XL'];
const stock=new Map();const variants=choices.flatMap((color,c)=>sizes.map((size,i)=>{const k=c*4+i+1;stock.set(gid('InventoryItem',k),k);return {id:gid('ProductVariant',k),title:color+' / '+size,price:'30.00',compareAtPrice:null,sku:'DEMO-'+k,inventoryQuantity:k,selectedOptions:[{name:'Color',value:color},{name:'Size',value:size}],inventoryItem:{id:gid('InventoryItem',k),tracked:true}}}));
const options=[{name:'Color',optionValues:choices.map(name=>({name}))},{name:'Size',optionValues:sizes.map(name=>({name}))}];
const product={id:gid('Product',1),title:'Demo Crewneck T-Shirt',handle:'demo-tee',status:'ACTIVE',productType:'Tops',vendor:'New Bedford Ship Supply',descriptionHtml:'<p>Review fixture.<br><br>Test editing without affecting Shopify.</p>',tags:['NBSS_CATEGORY:Tops'],totalInventory:36,featuredImage:{url:'https://cdn.shopify.com/s/files/1/0583/1144/2570/files/IMG_4199.png?v=1798025688'},priceRangeV2:{minVariantPrice:{amount:'30',currencyCode:'USD'}},options,variants:{nodes:variants},media:{nodes:[]},colorAvailability:choices.map((color,i)=>({color,enabled:true,hasStock:true,visible:true,totalInventory:10,availableSizes:4,totalSizes:4,sizes:sizes.map((size,j)=>({id:variants[i*4+j].id,size,quantity:i*4+j+1,tracked:true,inStock:true,available:true}))}))};
const page=nodes=>({nodes,pageInfo:{hasNextPage:false,endCursor:null}});
export async function demo(action,fields={}){
 if(action==='session'||action==='login'||action==='logout')return {};
 if(action==='counts')return {active:{count:1},drafts:{count:0},archived:{count:0}};
 if(action==='products')return page([product]);
 if(action==='orders'||action==='discounts')return page([]);
 if(action==='detail')return structuredClone(product);
 if(action==='locations')return [{id:gid('Location',1),name:'Demo location'}];
 if(action==='inventory')return fields.ids.map(id=>({id,tracked:true,inventoryLevel:{quantities:[{name:'available',quantity:stock.get(id)||0}]}}));
 if(action==='save'){Object.assign(product,{title:fields.title,descriptionHtml:fields.descriptionHtml,productType:fields.productType,vendor:fields.vendor});return {id:product.id}}
 if(action==='variants'){for(const v of fields.variants){const item=variants.find(x=>x.id===v.id);if(item)Object.assign(item,{price:v.price,sku:v.sku,compareAtPrice:v.compareAtPrice})}return {}}
 if(action==='setInventory'){for(const v of fields.quantities)stock.set(v.inventoryItemId,v.quantity);return {}}
 if(action==='labels'||action==='deploy'||action==='syncMedia')return {queued:true};
 if(action==='settings')return {domain:'Isolated review fixture',publications:[],deployReady:false};
 throw Error('This action is intentionally disabled in the isolated review fixture.');
}
