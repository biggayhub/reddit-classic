// ==UserScript==
// @name         Reddit Classic
// @namespace    biggayhub.reddit-classic
// @version      1.2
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
document.body.innerHTML="\n<header>\n  <h1>Reddit Classic</h1>\n  <input id=\"sub\" placeholder=\"subreddit, e.g. pics (blank = front page)\" autocomplete=\"off\">\n  <button id=\"go\">Go</button>\n  <button id=\"openSet\" aria-label=\"Filters and settings\">\u2699</button>\n</header>\n<div class=\"bar\" id=\"sorts\"></div>\n<div class=\"bar\" id=\"times\"></div>\n<div class=\"bar\" id=\"favs\"></div>\n<main id=\"list\"></main>\n\n<div class=\"sheet\" id=\"postSheet\"><div class=\"panel\" id=\"postPanel\"></div></div>\n<div class=\"sheet\" id=\"setSheet\"><div class=\"panel\">\n  <h2>Filters &amp; settings</h2>\n  <div class=\"row\"><label><input type=\"checkbox\" id=\"hideNsfw\" checked> Hide NSFW</label><label><input type=\"checkbox\" id=\"hideRead\"> Hide read posts</label></div>\n  <div class=\"row\"><label><input type=\"checkbox\" id=\"hideStick\"> Hide stickied</label><label><input type=\"checkbox\" id=\"hideSpoil\"> Hide spoilers</label></div>\n  <div class=\"row\"><label>Show only<br><select id=\"kind\"><option value=\"\">All post types</option><option value=\"image\">Images</option><option value=\"video\">Videos</option><option value=\"self\">Text posts</option><option value=\"link\">Links</option></select></label>\n  <label>Min score<br><input type=\"number\" id=\"minScore\" value=\"0\" min=\"0\"></label>\n  <label>Min comments<br><input type=\"number\" id=\"minCom\" value=\"0\" min=\"0\"></label></div>\n  <div class=\"row\"><label>Hide keywords (comma separated)<br><input id=\"kw\" placeholder=\"politics, spoiler\"></label></div>\n  <div class=\"row\"><label>Hide subreddits (comma separated)<br><input id=\"blockSubs\" placeholder=\"news, worldnews\"></label></div>\n  <div class=\"row\"><label>Hide domains (comma separated)<br><input id=\"blockDom\" placeholder=\"youtube.com\"></label></div>\n  <div class=\"row\"><label>Only flair containing<br><input id=\"flair\" placeholder=\"e.g. Discussion\"></label></div>\n  <div class=\"row\"><label>Layout<br><select id=\"layout\"><option value=\"card\">Cards (big media)</option><option value=\"compact\">Compact (thumbnails)</option></select></label>\n  <label>Theme<br><select id=\"theme\"><option value=\"\">Auto</option><option value=\"light\">Light</option><option value=\"dark\">Dark</option></select></label></div>\n  <div class=\"row\"><label>Custom proxy (optional; Reddit link is added to the end)<br><input id=\"proxy\" placeholder=\"https://your-proxy.workers.dev/?url=\"></label></div>\n  <p class=\"meta\" id=\"via\">Connected via: not yet</p>\n  <div class=\"row\"><button id=\"clearRead\">Clear read history</button><button id=\"closeSet\" class=\"on\">Done</button></div>\n</div></div>\n\n";
GM_addStyle("\n:root{color-scheme:light dark;--bg:light-dark(#f2f3f5,#0f1012);--card:light-dark(#fff,#1a1b1e);--ink:light-dark(#1a1a1b,#e4e6eb);--mut:light-dark(#6b6f76,#9aa0a8);--line:light-dark(#e2e4e8,#2a2c31);--acc:#ff4500;--up:#ff4500;--blue:#3a7bd5}\n:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}\n*{box-sizing:border-box;min-width:0}\nbody{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 -apple-system,system-ui,Segoe UI,Roboto,sans-serif;overflow-x:clip}\na{color:var(--blue);text-decoration:none}\nbutton,select,input{font:inherit;color:inherit}\nbutton{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 12px;min-height:40px;cursor:pointer}\nbutton.on{background:var(--acc);border-color:var(--acc);color:#fff}\ninput,select{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 10px;min-height:40px;font-size:16px}\nheader{position:sticky;top:0;z-index:5;background:var(--acc);color:#fff;padding:8px 12px;display:flex;gap:8px;align-items:center}\nheader h1{font-size:18px;margin:0;white-space:nowrap}\nheader input{flex:1;border:0;color:#1a1a1b;background:#fff}\nheader button{background:rgba(255,255,255,.15);border-color:transparent;color:#fff}\n.bar{display:flex;gap:6px;overflow-x:auto;padding:8px 12px;background:var(--card);border-bottom:1px solid var(--line)}\n.bar>*{flex:none}\nmain{max-width:900px;margin:0 auto;padding:8px}\n.post{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px;margin:8px 0;display:flex;gap:10px}\n.post.read .t{color:var(--mut)}\n.score{flex:none;width:44px;text-align:center;color:var(--mut);font-size:13px}\n.score b{display:block;color:var(--ink);font-size:14px}\n.body{flex:1}\n.meta{color:var(--mut);font-size:13px}\n.t{font-weight:600;font-size:16px;margin:2px 0 4px;cursor:pointer}\n.thumb{float:right;width:72px;height:72px;object-fit:cover;border-radius:6px;margin-left:8px}\n.media{max-width:100%;max-height:70vh;border-radius:8px;display:block;margin:6px 0}\n.compact .media{display:none}.card .thumb{display:none}\n.tag{display:inline-block;font-size:11px;padding:1px 6px;border-radius:4px;background:var(--line);margin-right:4px}\n.nsfw{background:#d93025;color:#fff}\n.acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}\n.acts button{min-height:32px;padding:4px 10px;font-size:13px}\n.sheet{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:10;display:none}\n.sheet.open{display:block}\n.panel{position:absolute;inset:auto 0 0 0;max-height:88vh;overflow:auto;background:var(--bg);border-radius:14px 14px 0 0;padding:14px}\n@media(min-width:760px){.panel{inset:5vh auto auto 50%;transform:translateX(-50%);width:720px;border-radius:14px}}\n.panel h2{margin:0 0 10px;font-size:18px}\n.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}\n.row label{flex:1 1 140px}\n.cm{border-left:2px solid var(--line);padding-left:10px;margin:8px 0}\n.cm .ch{color:var(--mut);font-size:13px;cursor:pointer}\n.cbt{white-space:pre-wrap;overflow-wrap:anywhere;padding:4px 0}\n.cm.col>.cb,.cm.col>.cm{display:none}\n.selftext{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--card);padding:10px;border-radius:8px;border:1px solid var(--line)}\n.more{display:block;width:100%;margin:12px 0}\n.err{background:#fde8e6;color:#8a1c12;padding:10px;border-radius:8px;margin:8px 0}\n.chips{display:flex;gap:6px;flex-wrap:wrap}\n.chip{padding:4px 10px;min-height:32px;border-radius:16px;font-size:13px}\n@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}\n");

{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem('rc_'+k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem('rc_'+k,JSON.stringify(v))}catch{}}};
const SORTS=['hot','new','top','rising','controversial','best'];
const TIMES=[['hour','Hour'],['day','Today'],['week','Week'],['month','Month'],['year','Year'],['all','All time']];
const st={sub:'',sort:store.get('sort','hot'),t:store.get('t','day'),after:null,loading:false,user:''};
let read=new Set(store.get('read',[])),favs=store.get('favs',['all','popular','pics','AskReddit','worldnews']),saved=store.get('saved',{});
const F=['proxy','hideNsfw','hideRead','hideStick','hideSpoil','kind','minScore','minCom','kw','blockSubs','blockDom','flair','layout','theme'];
const prefs=store.get('prefs',{});
F.forEach(k=>{const e=$(k);if(k in prefs){e.type==='checkbox'?e.checked=prefs[k]:e.value=prefs[k]}});
function savePrefs(){const p={};F.forEach(k=>{const e=$(k);p[k]=e.type==='checkbox'?e.checked:e.value});store.set('prefs',p);applyTheme()}
function applyTheme(){const t=$('theme').value;t?document.documentElement.dataset.theme=t:delete document.documentElement.dataset.theme;$('list').className=$('layout').value}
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
