export const views=['Front','Back','Detail'];
export const colorOption=name=>/^colou?r$/i.test(name||'');
export const photoLabel=(title,color,view)=>color||view?`${title} | Color: ${color||'General'} | View: ${view||'Detail'}`:title;
export function parsePhotoLabel(alt=''){
  const match=/ \| Color: (.*?) \| View: (Front|Back|Detail)$/.exec(alt||'');
  return match?{color:match[1]==='General'?'':match[1],view:match[2]}:{color:'',view:''};
}
export const colorKey=color=>String(color||'').trim().toLowerCase();
export const defaultColorTag='NBSS_DEFAULT_COLOR:';
export function chosenColor(tags=[]){
  return tags.find(t=>t.toUpperCase().startsWith(defaultColorTag))?.slice(defaultColorTag.length)||'';
}
export function defaultVariant(product){
  const index=product.options.findIndex(colorOption);
  const matching=index>=0&&product.defaultColor?product.variants.filter(v=>colorKey(v.values[index])===colorKey(product.defaultColor)):[];
  return matching.find(v=>v.available)||matching[0]||product.variants.find(v=>v.available)||product.variants[0];
}
export function labeledPhotos(photos,color,preferred){
  if(!color)return [];
  return photos.filter(p=>colorKey(parsePhotoLabel(p.alt).color)===colorKey(color))
    .sort((a,b)=>views.indexOf(parsePhotoLabel(a.alt).view)-views.indexOf(parsePhotoLabel(b.alt).view)||(b.src===preferred)-(a.src===preferred));
}
