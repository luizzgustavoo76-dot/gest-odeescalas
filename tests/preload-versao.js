/* build 237: os "preload" do topo precisam ter o mesmo número da versão (meta build), senão baixam o arquivo duas vezes */
const fs=require('fs');const h=fs.readFileSync(__dirname+'/../index.html','utf8');
const b=(h.match(/<meta name="build" content="(\d+)"/)||[])[1];
const pre=[...h.matchAll(/rel="preload" href="(supabase-config|admin|sync)\.js\?v=(\d+)"/g)];
const ok=pre.length===3&&pre.every(m=>m[2]===b);
console.log((ok?'OK   ':'FALHA')+' preload com a versão '+b+(ok?'':' → '+pre.map(m=>m[1]+'='+m[2]).join(', ')));if(!ok)process.exitCode=1;
