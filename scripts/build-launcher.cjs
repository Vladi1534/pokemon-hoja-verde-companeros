const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');

// Keep the initial document small. All three classic scripts download in
// parallel, then defer runs them in order once the interface exists.
module.exports=function writeLauncher(dir,entry,html,worker){
 const start=html.indexOf('<script>'),end=html.lastIndexOf('</script>');
 if(start<0||end<=start||html.indexOf('<script>',start+1)!==-1)throw Error('Unexpected game script boundaries');
 const game=html.slice(start+8,end);
 const hash=crypto.createHash('sha256').update(html).update(worker).update(writeLauncher.toString());
 for(const name of ['personal-engine.js','model-engine.js'])hash.update(fs.readFileSync(path.join(dir,name)));
 const version=hash.digest('hex').slice(0,16);
 const head=`
<style>
#kantoLaunch{position:fixed;inset:0;display:grid;place-items:center;z-index:2147483646;background:radial-gradient(ellipse at 50% 36%,#284a6a,#12253e 70%);color:#f1f6fa;font:16px/1.45 system-ui,sans-serif;text-align:center;padding:20px}
#kantoLaunch>div{max-width:360px}
#kantoLaunch b{font-size:24px;letter-spacing:-.5px}
#kantoLaunch p{font-size:15px;min-height:42px;margin:12px auto;color:#d1e3f0}
#kantoLaunch button{font:inherit;color:#13304b;background:#c9eea8;border:none;padding:10px 22px;border-radius:8px;cursor:pointer}
#kantoLaunch button[hidden]{display:none}
#kantoLaunch i{display:block;margin:0 auto 18px;border-radius:50%;width:42px;height:42px;border:4px solid #6385a4;border-top-color:#c9eea8;animation:kantoLoad 1s linear infinite}
@keyframes kantoLoad{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){#kantoLaunch i{animation:none}}
</style>
<script>
window.kantoBuild='${version}';
</script>
${['personal-engine.js','model-engine.js','kanto-game.js'].map(file=>'<script defer src="./'+file+'?v='+version+'"></script>').join('\n')}`;
 const panel=`
<div id="kantoLaunch" role="status" aria-live="polite"><div>
 <i aria-hidden="true"></i><b>Pokémon Hoja Verde</b>
 <p>Preparando Kanto…</p><button type="button" hidden>Reintentar</button>
 <noscript>Activa JavaScript para jugar.</noscript>
</div></div>
<script>
(()=>{
 const panel=document.getElementById('kantoLaunch'),label=panel.querySelector('p'),button=panel.querySelector('button');
 const slow=setTimeout(()=>{label.textContent='La carga está tardando. Puedes esperar o volver a intentarlo.';button.hidden=false;},15000);
 button.onclick=()=>location.reload();
 window.kantoStarted=()=>{clearTimeout(slow);panel.remove();};
 document.addEventListener('DOMContentLoaded',()=>{
  clearTimeout(slow);
  if(!panel.isConnected)return;
  label.textContent='No se pudo iniciar Kanto. Comprueba tu conexión y vuelve a intentarlo. Tu partida se conserva.';
  button.hidden=false;
 },{once:true});
})();
</script>`;
 const shell=(html.slice(0,start)+html.slice(end+9)).replace('</head>',head+'\n</head>').replace('<body>','<body>'+panel);
 if(!shell.includes('id="kantoLaunch"')||!shell.includes('window.kantoBuild='))throw Error('No launcher');
 fs.writeFileSync(path.join(dir,entry),shell);
 fs.writeFileSync(path.join(dir,'kanto-game.js'),"if(!window.PersonalEngine||!window.HGModels)throw new Error('Faltan recursos de Kanto');\n"+game+'\nwindow.kantoStarted();\n');
 fs.writeFileSync(path.join(dir,'sw.js'),worker.replace('__KANTO_RELEASE__',version));
};

