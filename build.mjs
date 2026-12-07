import {cp,mkdir,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true}); await mkdir('dist'); await cp('public','dist',{recursive:true}); for(const f of ['index.html','src.js','style.css']) await cp(f,'dist/'+f); console.log('Built dist/');
