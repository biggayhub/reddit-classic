// ==UserScript==
// @name         Reddit Classic
// @namespace    biggayhub.reddit-classic
// @version      1.3
// @description  Classic-style Reddit reader with sorting and filters. Open https://old.reddit.com/classic
// @match        https://old.reddit.com/classic*
// @run-at       document-end
// @inject-into  content
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      reddit.com
// @connect      old.reddit.com
// @connect      www.reddit.com
// ==/UserScript==
(function(){
const gm=(url,type)=>new Promise((res,rej)=>GM_xmlhttpRequest({method:'GET',url,timeout:15000,
  onload:r=>r.status===200?res(r.responseText):rej(new Error('Reddit returned '+r.status)),
  onerror:()=>rej(new Error('network error')),ontimeout:()=>rej(new Error('timed out'))}));
async function getText(url){
  const tries=[()=>fetch(url,{credentials:'include'}).then(r=>{if(!r.ok)throw new Error('Reddit returned '+r.status);return r.text()}),
    ()=>(typeof content!=='undefined'&&content.fetch?content.fetch(url,{credentials:'include'}).then(r=>{if(!r.ok)throw new Error('Reddit returned '+r.status);return r.text()}):Promise.reject(new Error('n/a'))),
    ()=>gm(url)];
  let last;for(const t of tries){try{return await t()}catch(e){last=e}}throw last;
}
const abs=u=>!u?'':u.startsWith('//')?'https:'+u:u.startsWith('/')?location.origin+u:u;
const num=s=>{const n=parseInt(String(s||'').replace(/[^\d-]/g,''),10);return isNaN(n)?0:n};
function parsePost(t,doc){
  const a=t.dataset,cls=t.classList,url=abs(a.url||'');
  const md=t.querySelector('.expando .usertext-body .md');
  const th=t.querySelector('a.thumbnail img');
  return {id:(a.fullname||'').replace(/^t3_/,''),title:(t.querySelector('a.title')||{}).textContent||'',subreddit:a.subreddit||'',author:a.author||'[deleted]',
    score:num(a.score),num_comments:num(a.commentsCount),url,domain:a.domain||'',created_utc:num(a.timestamp)/1000,over_18:a.nsfw==='true',spoiler:a.spoiler==='true',
    stickied:cls.contains('stickied'),permalink:a.permalink||'',is_self:cls.contains('self'),link_flair_text:(t.querySelector('.linkflairlabel')||{}).textContent||'',
    thumbnail:th?abs(th.getAttribute('src')):'',is_video:/v\.redd\.it/.test(url),post_hint:/\.(jpe?g|png|gif|webp)(\?|$)/i.test(url)?'image':'',selftext:md?md.innerText||md.textContent:''};
}
function parseComments(table){
  const out=[];if(!table)return out;
  for(const c of table.children){
    if(c.classList.contains('morechildren')){out.push({kind:'more',data:{count:num((c.textContent.match(/\d+/)||[0])[0])}});continue}
    if(!c.classList.contains('comment'))continue;
    const e=c.querySelector(':scope>.entry'),md=e&&e.querySelector('.usertext-body .md');
    const sc=e&&e.querySelector('.score.unvoted');const tm=e&&e.querySelector('time');
    out.push({kind:'t1',data:{author:c.dataset.author||'[deleted]',body:md?(md.innerText||md.textContent).trim():'[deleted]',score:sc?num(sc.getAttribute('title')||sc.textContent):0,
      created_utc:tm?Date.parse(tm.getAttribute('datetime'))/1000:Date.now()/1000,is_submitter:!!(e&&e.querySelector('.tagline .submitter')),
      replies:{data:{children:parseComments(c.querySelector(':scope>.child>.sitetable'))}}}});
  }
  return out;
}
window.__rcGet=async url=>{
  try{const j=JSON.parse(await getText(url));return j}catch(e){}
  const h=url.replace(/\.json(?=\?|$)/,'/').replace('raw_json=1','');
  const doc=new DOMParser().parseFromString(await getText(h),'text/html');
  const things=[...doc.querySelectorAll('#siteTable > .thing.link')];
  if(/\/comments\//.test(url)){
    const p=things[0]?parsePost(things[0],doc):{};
    return [{data:{children:[{kind:'t3',data:p}]}},{data:{children:parseComments(doc.querySelector('.commentarea > .sitetable'))}}];
  }
  if(!things.length&&!doc.querySelector('#siteTable'))throw new Error('Reddit blocked the page');
  const nx=doc.querySelector('.next-button a');let after=null;
  if(nx){try{after=new URL(nx.href,location.origin).searchParams.get('after')}catch{}}
  return {data:{children:things.map(t=>({kind:'t3',data:parsePost(t,doc)})),after}};
};

document.querySelectorAll('link[rel=stylesheet],style').forEach(e=>e.remove());
[...document.body.attributes].forEach(a=>document.body.removeAttribute(a.name));
document.title='Reddit Classic';
if(!document.querySelector('meta[name=viewport]')){const m=document.createElement('meta');m.name='viewport';m.content='width=device-width,initial-scale=1';document.head.appendChild(m)}
document.body.innerHTML="\n<header>\n  <h1>Reddit Classic</h1>\n  <input id=\"sub\" placeholder=\"subreddit, e.g. pics (blank = front page)\" autocomplete=\"off\">\n  <button id=\"go\">Go</button>\n  <button id=\"openSet\" aria-label=\"Filters and settings\">\u2699</button>\n</header>\n<div class=\"bar\" id=\"sorts\"></div>\n<div class=\"bar\" id=\"times\"></div>\n<div class=\"bar\" id=\"favs\"></div>\n<main id=\"list\"></main>\n\n<div class=\"sheet\" id=\"postSheet\"><div class=\"panel\" id=\"postPanel\"></div></div>\n<div class=\"sheet\" id=\"setSheet\"><div class=\"panel\">\n  <h2>Filters &amp; settings</h2>\n  <div class=\"row\"><label><input type=\"checkbox\" id=\"hideNsfw\" checked> Hide NSFW</label><label><input type=\"checkbox\" id=\"hideRead\"> Hide read posts</label></div>\n  <div class=\"row\"><label><input type=\"checkbox\" id=\"hideStick\"> Hide stickied</label><label><input type=\"checkbox\" id=\"hideSpoil\"> Hide spoilers</label></div>\n  <div class=\"row\"><label>Show only<br><select id=\"kind\"><option value=\"\">All post types</option><option value=\"image\">Images</option><option value=\"video\">Videos</option><option value=\"self\">Text posts</option><option value=\"link\">Links</option></select></label>\n  <label>Min score<br><input type=\"number\" id=\"minScore\" value=\"0\" min=\"0\"></label>\n  <label>Min comments<br><input type=\"number\" id=\"minCom\" value=\"0\" min=\"0\"></label></div>\n  <div class=\"row\"><label>Hide keywords (comma separated)<br><input id=\"kw\" placeholder=\"politics, spoiler\"></label></div>\n  <div class=\"row\"><label>Hide subreddits (comma separated)<br><input id=\"blockSubs\" placeholder=\"news, worldnews\"></label></div>\n  <div class=\"row\"><label>Hide domains (comma separated)<br><input id=\"blockDom\" placeholder=\"youtube.com\"></label></div>\n  <div class=\"row\"><label>Only flair containing<br><input id=\"flair\" placeholder=\"e.g. Discussion\"></label></div>\n  <div class=\"row\"><label>Layout<br><select id=\"layout\"><option value=\"card\">Cards (big media)</option><option value=\"compact\">Compact (thumbnails)</option></select></label>\n  </div>\n  <div class=\"row\"><label>Custom proxy (optional; Reddit link is added to the end)<br><input id=\"proxy\" placeholder=\"https://your-proxy.workers.dev/?url=\"></label></div>\n  <p class=\"meta\" id=\"via\">Connected via: not yet</p>\n  <div class=\"row\"><button id=\"clearRead\">Clear read history</button><button id=\"closeSet\" class=\"on\">Done</button></div>\n</div></div>\n\n";
GM_addStyle("@import url('https://fonts.googleapis.com/css2?family=Titan+One&family=Nunito:wght@600;800;900&display=swap');\n:root{color-scheme:light;--pink:#ff4fa3;--purple:#8b4dff;--blue:#29b6ff;--yellow:#ffd21f;--green:#3ddc84;--orange:#ff8a1f;--ink:#2b1a4a;--mut:#6d5a8f;--card:#fff;--line:#2b1a4a;--acc:#ff4fa3;--blue2:#5b3df5}\n*{box-sizing:border-box;min-width:0}\nhtml{background:#7d4dff}\nbody{margin:0;color:var(--ink);font:600 16px/1.45 Nunito,ui-rounded,\"SF Pro Rounded\",system-ui,sans-serif;overflow-x:clip;min-height:100vh;\n background:radial-gradient(circle at 12px 12px,rgba(255,255,255,.22) 5px,transparent 6px) 0 0/48px 48px,radial-gradient(circle at 36px 36px,rgba(255,210,31,.35) 4px,transparent 5px) 0 0/48px 48px,linear-gradient(160deg,#ff6ec7 0%,#8b4dff 45%,#29b6ff 100%) fixed}\na{color:var(--blue2);text-decoration:none;font-weight:800}\nbutton,select,input{font:inherit;color:inherit}\nbutton{font-family:\"Titan One\",Nunito,ui-rounded,system-ui;letter-spacing:.3px;background:#fff;color:var(--ink);border:3px solid var(--line);border-radius:999px;padding:8px 16px;min-height:44px;cursor:pointer;box-shadow:0 4px 0 var(--line);transition:transform .12s,box-shadow .12s}\nbutton:active{transform:translateY(3px);box-shadow:0 1px 0 var(--line)}\nbutton.on{background:var(--yellow);color:var(--ink)}\ninput,select{background:#fff;border:3px solid var(--line);border-radius:16px;padding:8px 12px;min-height:44px;font-size:16px;color:var(--ink)}\n:focus-visible{outline:4px solid var(--yellow);outline-offset:2px}\nheader{position:sticky;top:0;z-index:5;background:linear-gradient(90deg,var(--pink),var(--orange));padding:10px 12px;display:flex;gap:8px;align-items:center;border-bottom:4px solid var(--line);box-shadow:0 4px 0 rgba(43,26,74,.25)}\nheader h1{font:28px/1 \"Titan One\",ui-rounded,system-ui;margin:0;white-space:nowrap;color:#fff;-webkit-text-stroke:2px var(--line);paint-order:stroke fill;text-shadow:0 4px 0 var(--line);transform:rotate(-2deg)}\nheader input{flex:1}\n@media(max-width:600px){header{flex-wrap:wrap}header h1{flex:1;font-size:26px}header input{order:3;flex:1 1 100%}}\nheader button{background:var(--yellow)}\n.bar{display:flex;gap:8px;overflow-x:auto;padding:12px;scrollbar-width:none}\n.bar::-webkit-scrollbar{display:none}\n.bar>*{flex:none}\n.bar .chip:nth-child(6n+1){background:#ff9fd0}.bar .chip:nth-child(6n+2){background:#9fe7ff}.bar .chip:nth-child(6n+3){background:#b9f5a6}\n.bar .chip:nth-child(6n+4){background:#ffe27a}.bar .chip:nth-child(6n+5){background:#d4b8ff}.bar .chip:nth-child(6n+6){background:#ffc29a}\n.bar .chip.on{background:var(--ink);color:var(--yellow);transform:rotate(-2deg) scale(1.05)}\n#sorts{background:rgba(43,26,74,.25)}\nmain{max-width:900px;margin:0 auto;padding:8px 12px 40px}\nmain>h2{font:30px \"Titan One\",ui-rounded;color:#fff;-webkit-text-stroke:2px var(--line);paint-order:stroke fill;text-shadow:0 4px 0 var(--line)}\n.post{background:var(--card);border:4px solid var(--line);border-radius:28px;padding:14px;margin:16px 0;display:flex;gap:12px;box-shadow:0 8px 0 var(--line);position:relative}\n.post:nth-child(4n+1){--tab:var(--pink)}.post:nth-child(4n+2){--tab:var(--blue)}.post:nth-child(4n+3){--tab:var(--green)}.post:nth-child(4n+4){--tab:var(--orange)}\n.post.read{opacity:.75}.post.read .t{color:var(--mut)}\n.score{flex:none;width:58px;height:58px;border-radius:50%;background:var(--tab,var(--pink));border:3px solid var(--line);display:grid;place-content:center;text-align:center;color:#fff;font-size:11px;font-weight:900;box-shadow:0 3px 0 var(--line)}\n.score b{display:block;font:18px/1 \"Titan One\",ui-rounded;color:#fff;-webkit-text-stroke:1px var(--line);paint-order:stroke fill}\n.body{flex:1}\n.meta{color:var(--mut);font-size:13px;font-weight:800}\n.t{font:20px/1.2 \"Titan One\",ui-rounded,system-ui;margin:4px 0 6px;cursor:pointer;color:var(--ink)}\n.thumb{float:right;width:84px;height:84px;object-fit:cover;border-radius:20px;border:3px solid var(--line);margin-left:10px}\n.media{max-width:100%;max-height:70vh;border-radius:20px;border:3px solid var(--line);display:block;margin:8px 0}\n.compact .media{display:none}.card .thumb{display:none}\n.tag{display:inline-block;font:12px \"Titan One\",ui-rounded;padding:2px 10px;border-radius:999px;background:var(--yellow);border:2px solid var(--line);margin-right:6px;vertical-align:2px}\n.nsfw{background:#ff3b5c;color:#fff}\n.acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}\n.acts button{min-height:38px;padding:4px 14px;font-size:14px;box-shadow:0 3px 0 var(--line)}\n.acts button:nth-child(1){background:#9fe7ff}\n.acts a button{background:#b9f5a6}\n.sheet{position:fixed;inset:0;background:rgba(43,26,74,.55);z-index:10;display:none}\n.sheet.open{display:block}\n.panel{position:absolute;inset:auto 0 0 0;max-height:88vh;overflow:auto;background:#fff7d6;border:4px solid var(--line);border-bottom:0;border-radius:32px 32px 0 0;padding:18px}\n@media(min-width:760px){.panel{inset:5vh auto auto 50%;transform:translateX(-50%);width:720px;border-radius:32px;border-bottom:4px solid var(--line);box-shadow:0 10px 0 var(--line)}}\n.panel h2{margin:4px 0 12px;font:24px/1.2 \"Titan One\",ui-rounded;color:var(--purple)}\n.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:10px 0}\n.row label{flex:1 1 140px;font-weight:800}\ninput[type=checkbox]{width:22px;height:22px;min-height:0;accent-color:var(--pink);vertical-align:-5px}\n.cm{border-left:4px solid var(--c,var(--pink));padding-left:12px;margin:10px 0;border-radius:4px}\n.cm .cm{--c:var(--blue)}.cm .cm .cm{--c:var(--green)}.cm .cm .cm .cm{--c:var(--orange)}.cm .cm .cm .cm .cm{--c:var(--purple)}\n.cm .ch{color:var(--mut);font-size:13px;cursor:pointer}\n.cm .ch b{color:var(--ink)}\n.cm.col>.cb,.cm.col>.cm{display:none}\n.cbt{white-space:pre-wrap;overflow-wrap:anywhere;padding:4px 0}\n.selftext{white-space:pre-wrap;overflow-wrap:anywhere;background:#fff;padding:12px;border-radius:20px;border:3px solid var(--line)}\n.more{display:block;width:100%;margin:16px 0;background:var(--yellow);font-size:18px}\n.err{background:#fff;color:var(--ink);border:4px solid var(--line);padding:14px;border-radius:24px;margin:16px 0;box-shadow:0 6px 0 var(--line);font-weight:800}\n.err::before{content:\"Oops! \";font-family:\"Titan One\",ui-rounded;color:#ff3b5c}\nmain>p.meta{color:#fff;font-size:15px;text-align:center}\n.chips{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}\n.chip{padding:4px 14px;min-height:38px;font-size:14px}\n.chips .chip.on{background:var(--pink);color:#fff}\n@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}\n");

{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem('rc_'+k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem('rc_'+k,JSON.stringify(v))}catch{}}};
const SORTS=['hot','new','top','rising','controversial','best'];
const TIMES=[['hour','Hour'],['day','Today'],['week','Week'],['month','Month'],['year','Year'],['all','All time']];
const st={sub:'',sort:store.get('sort','hot'),t:store.get('t','day'),after:null,loading:false,user:''};
let read=new Set(store.get('read',[])),favs=store.get('favs',['all','popular','pics','AskReddit','worldnews']),saved=store.get('saved',{});
const F=['proxy','hideNsfw','hideRead','hideStick','hideSpoil','kind','minScore','minCom','kw','blockSubs','blockDom','flair','layout'];
const prefs=store.get('prefs',{});
F.forEach(k=>{const e=$(k);if(k in prefs){e.type==='checkbox'?e.checked=prefs[k]:e.value=prefs[k]}});
function savePrefs(){const p={};F.forEach(k=>{const e=$(k);p[k]=e.type==='checkbox'?e.checked:e.value});store.set('prefs',p);applyTheme()}
function applyTheme(){$('list').className=$('layout').value}
applyTheme();

function renderBars(){
  $('sorts').innerHTML=SORTS.map(s=>`<button class="chip ${s===st.sort?'on':''}" data-s="${s}">${s[0].toUpperCase()+s.slice(1)}</button>`).join('')+`<button class="chip" id="srch">Search</button><button class="chip" id="savedBtn">Saved (${Object.keys(saved).length})</button>`;
  $('times').style.display=(st.sort==='top'||st.sort==='controversial')?'flex':'none';
  $('times').innerHTML=TIMES.map(([v,l])=>`<button class="chip ${v===st.t?'on':''}" data-t="${v}">${l}</button>`).join('');
  $('favs').innerHTML=`<button class="chip ${!st.sub?'on':''}" data-f="">Front</button>`+favs.map(f=>`<button class="chip ${f.toLowerCase()===st.sub.toLowerCase()?'on':''}" data-f="${esc(f)}">r/${esc(f)}</button>`).join('')+(st.sub&&!favs.some(f=>f.toLowerCase()===st.sub.toLowerCase())?`<button class="chip" id="addFav">+ Save r/${esc(st.sub)}</button>`:st.sub?`<button class="chip" id="rmFav">− Remove r/${esc(st.sub)}</button>`:'');
}

const ON_REDDIT=/(^|\.)reddit\.com$/.test(location.hostname);
const ROUTES=[
  ...(ON_REDDIT?[['Your browser',u=>u.replace('https://www.reddit.com',location.origin)]]:[]),
  ['Your relay',u=>'https://reddit-relay.michaeljd.workers.dev/?url='+encodeURIComponent(u)],
  ['Direct',u=>u],
  ['Direct (old.reddit)',u=>u.replace('www.reddit.com','old.reddit.com')],
  ['corsproxy.io',u=>'https://corsproxy.io/?url='+encodeURIComponent(u)],
  ['allorigins',u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u)],
  ['codetabs',u=>'https://api.codetabs.com/v1/proxy?quest='+encodeURIComponent(u)]
];
let routeIdx=ON_REDDIT?0:store.get('route2',0);
async function tryRoute(fn,url){
  const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),12000);
  try{const r=await fetch(fn(url),{signal:ctl.signal,credentials:'include'});if(!r.ok)throw new Error(r.status);const j=await r.json();if(!j||(!j.data&&!Array.isArray(j)))throw new Error('bad data');return j}
  finally{clearTimeout(tm)}
}
async function getJSON(path){
  const sep=path.includes('?')?'&':'?';
  const url='https://www.reddit.com'+path+sep+'raw_json=1';
  if(window.__rcGet){const j=await window.__rcGet(url.replace('https://www.reddit.com',location.origin));$('via').textContent='Connected via: your browser';return j}
  const custom=($('proxy').value||'').trim();
  const order=custom?[['Custom',u=>custom+encodeURIComponent(u)],...ROUTES]:ROUTES;
  const start=custom?0:routeIdx;
  let last;
  for(let i=0;i<order.length;i++){
    const k=(start+i)%order.length;
    try{const j=await tryRoute(order[k][1],url);if(!custom){routeIdx=k;store.set('route2',k)}$('via').textContent='Connected via: '+order[k][0];return j}
    catch(e){last=e}
  }
  throw new Error('all connection routes failed'+(last?' ('+last.message+')':''));
}
function postKind(d){
  if(d.is_self)return'self';
  if(d.is_video||d.secure_media?.reddit_video||/\.(gifv|mp4)$/.test(d.url))return'video';
  if(d.post_hint==='image'||d.is_gallery||/\.(jpe?g|png|gif|webp)$/i.test(d.url))return'image';
  return'link';
}
function list(s){return s.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean)}
function keep(d){
  if($('hideNsfw').checked&&d.over_18)return false;
  if($('hideRead').checked&&read.has(d.id))return false;
  if($('hideStick').checked&&d.stickied)return false;
  if($('hideSpoil').checked&&d.spoiler)return false;
  if($('kind').value&&postKind(d)!==$('kind').value)return false;
  if(d.score<(+$('minScore').value||0))return false;
  if(d.num_comments<(+$('minCom').value||0))return false;
  const t=(d.title+' '+(d.selftext||'')).toLowerCase();
  if(list($('kw').value).some(k=>t.includes(k)))return false;
  if(list($('blockSubs').value).includes(d.subreddit.toLowerCase()))return false;
  if(list($('blockDom').value).some(k=>(d.domain||'').toLowerCase().includes(k)))return false;
  const fl=$('flair').value.trim().toLowerCase();
  if(fl&&!(d.link_flair_text||'').toLowerCase().includes(fl))return false;
  return true;
}
const fmt=n=>n>=1e4?(n/1e3).toFixed(0)+'k':n>=1e3?(n/1e3).toFixed(1)+'k':n;
function ago(t){const s=Date.now()/1e3-t;return s<3600?Math.floor(s/60)+'m':s<86400?Math.floor(s/3600)+'h':s<2592000?Math.floor(s/86400)+'d':Math.floor(s/2592000)+'mo'}
function mediaHTML(d,full){
  const k=postKind(d);
  if(k==='video'){const v=d.secure_media?.reddit_video;if(v)return`<video class="media" controls playsinline preload="none" poster="${esc(d.preview?.images?.[0]?.source?.url||'')}" src="${esc(v.fallback_url)}"></video>`;
    const mp4=d.preview?.reddit_video_preview?.fallback_url;if(mp4)return`<video class="media" controls playsinline muted loop src="${esc(mp4)}"></video>`}
  if(d.is_gallery&&d.media_metadata){const ids=(d.gallery_data?.items||[]).map(i=>i.media_id);const imgs=ids.map(id=>d.media_metadata[id]?.s?.u).filter(Boolean);return (full?imgs:imgs.slice(0,1)).map(u=>`<img class="media" loading="lazy" src="${esc(u)}">`).join('')+(!full&&imgs.length>1?`<div class="meta">+${imgs.length-1} more in gallery</div>`:'')}
  if(k==='image'){const u=/\.(jpe?g|png|gif|webp)$/i.test(d.url)?d.url:d.preview?.images?.[0]?.source?.url;if(u)return`<img class="media" loading="lazy" src="${esc(u)}">`}
  return'';
}
function postHTML(d){
  const th=d.thumbnail&&d.thumbnail.startsWith('http')?`<img class="thumb" loading="lazy" src="${esc(d.thumbnail)}">`:'';
  return`<article class="post ${read.has(d.id)?'read':''}" data-id="${d.id}">
  <div class="score"><b>${fmt(d.score)}</b>pts</div>
  <div class="body">${th}
   <div class="meta"><a href="#" data-sub="${esc(d.subreddit)}">r/${esc(d.subreddit)}</a> · <a href="#" data-user="${esc(d.author)}">u/${esc(d.author)}</a> · ${ago(d.created_utc)}</div>
   <div class="t" data-open="${d.id}">${d.stickied?'<span class="tag">📌</span>':''}${d.over_18?'<span class="tag nsfw">NSFW</span>':''}${d.spoiler?'<span class="tag">Spoiler</span>':''}${d.link_flair_text?`<span class="tag">${esc(d.link_flair_text)}</span>`:''}${esc(d.title)}</div>
   ${d.is_self?'':`<div class="meta">${esc(d.domain)}</div>`}
   ${mediaHTML(d,false)}
   <div class="acts"><button data-open="${d.id}">💬 ${fmt(d.num_comments)}</button>${d.is_self?'':`<a href="${esc(d.url)}" target="_blank" rel="noopener"><button>Open link</button></a>`}<button data-save="${d.id}">${saved[d.id]?'★ Saved':'☆ Save'}</button><button data-hide="${d.id}">Hide</button></div>
  </div></article>`;
}
const cache={};
async function load(reset){
  if(st.loading)return;st.loading=true;
  if(reset){st.after=null;$('list').innerHTML='<p class="meta">Loading…</p>';window.scrollTo(0,0)}
  $('more')?.remove();
  try{
    let path;
    if(st.user)path=`/user/${encodeURIComponent(st.user)}/submitted.json?sort=${st.sort==='top'||st.sort==='new'||st.sort==='controversial'?st.sort:'new'}&t=${st.t}`;
    else if(st.q)path=`${st.sub?'/r/'+encodeURIComponent(st.sub):''}/search.json?q=${encodeURIComponent(st.q)}&restrict_sr=${st.sub?1:0}&sort=${st.sort==='new'?'new':st.sort==='top'?'top':'relevance'}&t=${st.t}`;
    else path=`${st.sub?'/r/'+encodeURIComponent(st.sub):''}/${st.sort==='best'&&!st.sub?'best':st.sort}.json?t=${st.t}`;
    path+=`&limit=50${st.after?'&after='+st.after:''}`;
    const j=await getJSON(path);
    const posts=j.data.children.filter(c=>c.kind==='t3').map(c=>c.data);
    posts.forEach(p=>cache[p.id]=p);
    const shown=posts.filter(keep);
    if(reset)$('list').innerHTML=st.user?`<h2>u/${esc(st.user)}</h2>`:st.q?`<h2>Search: ${esc(st.q)}</h2>`:'';
    $('list').insertAdjacentHTML('beforeend',shown.map(postHTML).join('')||(posts.length?`<p class="meta">${posts.length} posts hidden by your filters on this page.</p>`:'<p class="meta">No posts.</p>'));
    st.after=j.data.after;
    if(st.after)$('list').insertAdjacentHTML('beforeend','<button class="more" id="more">Load more</button>');
  }catch(e){
    if(reset)$('list').innerHTML='';
    $('list').insertAdjacentHTML('beforeend',`<div class="err">Couldn't reach Reddit (${esc(e.message)}). Reddit is blocking the request. Wait a minute and tap Hot again. If it keeps failing, add a custom proxy under ⚙.</div>`);
  }
  st.loading=false;
}
function markRead(id){read.add(id);store.set('read',[...read].slice(-5000));document.querySelector(`.post[data-id="${id}"]`)?.classList.add('read')}

function cmHTML(c,depth){
  if(c.kind==='more')return c.data.count?`<div class="cm meta">${c.data.count} more replies (open on Reddit)</div>`:'';
  const d=c.data;if(!d.body)return'';
  const kids=d.replies?.data?.children||[];
  return`<div class="cm ${depth>4?'col':''}"><div class="ch" data-col>▾ <b>u/${esc(d.author)}</b>${d.is_submitter?' <span class="tag">OP</span>':''} · ${fmt(d.score)} pts · ${ago(d.created_utc)}${kids.length?` · ${kids.length} repl${kids.length>1?'ies':'y'}`:''}</div><div class="cb cbt">${esc(d.body)}</div>${kids.map(k=>cmHTML(k,depth+1)).join('')}</div>`;
}
async function openPost(id,csort){
  const d=cache[id]||saved[id];if(!d)return;markRead(id);
  csort=csort||store.get('csort','confidence');
  $('postSheet').classList.add('open');
  const sorts=[['confidence','Best'],['top','Top'],['new','New'],['controversial','Controversial'],['old','Old'],['qa','Q&A']];
  $('postPanel').innerHTML=`<div class="row"><button id="closePost" class="on">Close</button><a href="https://www.reddit.com${esc(d.permalink)}" target="_blank" rel="noopener"><button>Open on Reddit</button></a></div>
  <div class="meta">r/${esc(d.subreddit)} · u/${esc(d.author)} · ${fmt(d.score)} pts · ${ago(d.created_utc)}</div>
  <h2>${esc(d.title)}</h2>${d.selftext?`<div class="selftext">${esc(d.selftext)}</div>`:''}${mediaHTML(d,true)}
  ${d.is_self?'':`<p><a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.url)}</a></p>`}
  <div class="chips">${sorts.map(([v,l])=>`<button class="chip ${v===csort?'on':''}" data-cs="${v}">${l}</button>`).join('')}</div>
  <div id="cms"><p class="meta">Loading comments…</p></div>`;
  try{const j=await getJSON(`/comments/${id}.json?sort=${csort}&limit=200`);
    $('cms').innerHTML=j[1].data.children.map(c=>cmHTML(c,0)).join('')||'<p class="meta">No comments.</p>'}
  catch(e){$('cms').innerHTML=`<div class="err">Couldn't load comments (${esc(e.message)}).</div>`}
  $('postPanel').dataset.id=id;
}
function go(sub){st.sub=(sub??$('sub').value).replace(/^\/?r\//i,'').trim();st.user='';st.q='';$('sub').value=st.sub;renderBars();load(true)}

document.addEventListener('click',e=>{
  const t=e.target.closest('[data-s],[data-t],[data-f],[data-open],[data-save],[data-hide],[data-sub],[data-user],[data-cs],[data-col],#go,#openSet,#closeSet,#closePost,#more,#addFav,#rmFav,#clearRead,#srch,#savedBtn');
  if(!t){if(e.target.classList.contains('sheet'))e.target.classList.remove('open');return}
  const ds=t.dataset;
  if(ds.s){st.sort=ds.s;store.set('sort',st.sort);renderBars();load(true)}
  else if(ds.t){st.t=ds.t;store.set('t',st.t);renderBars();load(true)}
  else if(ds.f!==undefined){go(ds.f)}
  else if(ds.open){openPost(ds.open)}
  else if(ds.save){const id=ds.save;if(saved[id])delete saved[id];else saved[id]=cache[id];store.set('saved',saved);t.textContent=saved[id]?'★ Saved':'☆ Save';renderBars()}
  else if(ds.hide){markRead(ds.hide);t.closest('.post').remove()}
  else if(ds.sub!==undefined){e.preventDefault();$('postSheet').classList.remove('open');go(ds.sub)}
  else if(ds.user){e.preventDefault();st.user=ds.user;st.q='';load(true)}
  else if(ds.cs){store.set('csort',ds.cs);openPost($('postPanel').dataset.id,ds.cs)}
  else if(ds.col!==undefined){t.parentElement.classList.toggle('col')}
  else if(t.id==='go')go();
  else if(t.id==='openSet')$('setSheet').classList.add('open');
  else if(t.id==='closeSet'){$('setSheet').classList.remove('open');savePrefs();load(true)}
  else if(t.id==='closePost')$('postSheet').classList.remove('open');
  else if(t.id==='more')load(false);
  else if(t.id==='addFav'){favs.push(st.sub);store.set('favs',favs);renderBars()}
  else if(t.id==='rmFav'){favs=favs.filter(f=>f.toLowerCase()!==st.sub.toLowerCase());store.set('favs',favs);renderBars()}
  else if(t.id==='clearRead'){read=new Set();store.set('read',[])}
  else if(t.id==='srch'){const q=$('sub').value.trim();if(!q){$('sub').placeholder='Type search words, then tap Search';$('sub').focus();return}st.q=q;st.user='';load(true)}
  else if(t.id==='savedBtn'){st.after=null;$('list').innerHTML='<h2>Saved posts</h2>'+(Object.values(saved).map(p=>{cache[p.id]=p;return postHTML(p)}).join('')||'<p class="meta">Nothing saved yet.</p>')}
});
$('sub').addEventListener('keydown',e=>{if(e.key==='Enter')go()});
F.forEach(k=>$(k).addEventListener('change',savePrefs));
new IntersectionObserver(es=>{if(es[0].isIntersecting&&$('more'))load(false)},{rootMargin:'600px'}).observe(document.body.appendChild(Object.assign(document.createElement('div'),{id:'sentinel'})));
renderBars();load(true);
}

})();
