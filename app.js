/* Reddit Classic app, loaded by the Violentmonkey loader. */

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

try{window.stop()}catch(e){}
const root=document.documentElement||document.appendChild(document.createElement('html'));
while(root.firstChild)root.removeChild(root.firstChild);
[...root.attributes].forEach(a=>root.removeAttribute(a.name));
root.lang='en';
const hd=root.appendChild(document.createElement('head'));
root.appendChild(document.createElement('body'));
const mc=hd.appendChild(document.createElement('meta'));mc.setAttribute('charset','utf-8');
const vp=hd.appendChild(document.createElement('meta'));vp.name='viewport';vp.content='width=device-width,initial-scale=1,viewport-fit=cover';
const ti=hd.appendChild(document.createElement('title'));ti.textContent='Reddit Classic';
// keep Reddit's own scripts and styles from coming back
new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1&&(n.tagName==='SCRIPT'||(n.tagName==='LINK'&&/stylesheet/i.test(n.rel))))n.remove()}))).observe(root,{childList:true,subtree:true});
document.body.innerHTML="\n\n\n<header class=\"top\">\n  <div class=\"tb\">\n    <div class=\"ttl\"><small id=\"crumb\">Browsing</small><h1 id=\"title\">Front page</h1></div>\n    <button class=\"ib star\" id=\"favBtn\" aria-label=\"Save subreddit\"><svg viewBox=\"0 0 24 24\"><path d=\"m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z\"/></svg></button>\n    <button class=\"ib\" id=\"searchBtn\" aria-label=\"Go to subreddit or search\"><svg viewBox=\"0 0 24 24\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-3.5-3.5\"/></svg></button>\n  </div>\n  <div class=\"sr\" id=\"searchRow\">\n    <input id=\"sub\" placeholder=\"Subreddit or search words\" autocomplete=\"off\" enterkeyhint=\"go\">\n    <button class=\"pri\" id=\"go\">Go</button><button id=\"srch\">Search</button>\n  </div>\n  <div class=\"seg\" id=\"sorts\"></div>\n</header>\n\n\n<div class=\"times\" id=\"times\"></div>\n<div class=\"stories\" id=\"favs\"></div>\n\n\n<main id=\"list\"></main>\n\n\n<nav class=\"tabs\">\n  <button data-f=\"\" id=\"tabHome\"><svg viewBox=\"0 0 24 24\"><path d=\"M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z\"/></svg>Home</button>\n  <button data-f=\"popular\" id=\"tabPop\"><svg viewBox=\"0 0 24 24\"><path d=\"M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z\"/></svg>Popular</button>\n  <button data-f=\"all\" id=\"tabAll\"><svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18\"/></svg>All</button>\n  <button id=\"savedBtn\"><svg viewBox=\"0 0 24 24\"><path d=\"M6 3h12v18l-6-4-6 4z\"/></svg>Saved</button>\n  <button id=\"openSet\"><svg viewBox=\"0 0 24 24\"><path d=\"M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0\"/><circle cx=\"16\" cy=\"6\" r=\"2\"/><circle cx=\"10\" cy=\"12\" r=\"2\"/><circle cx=\"18\" cy=\"18\" r=\"2\"/></svg>Filters</button>\n</nav>\n\n\n<div class=\"sheet\" id=\"postSheet\"><div class=\"panel\" id=\"postPanel\"></div></div>\n<div class=\"sheet\" id=\"setSheet\"><div class=\"panel\">\n  <div class=\"ph2\"><h2>Filters &amp; settings</h2><button class=\"pill pri\" id=\"closeSet\">Done</button></div>\n  <div class=\"grp\">\n    <label class=\"tg\">Hide NSFW <input type=\"checkbox\" id=\"hideNsfw\" checked></label>\n    <label class=\"tg\">Hide posts I've read <input type=\"checkbox\" id=\"hideRead\"></label>\n    <label class=\"tg\">Hide pinned posts <input type=\"checkbox\" id=\"hideStick\"></label>\n    <label class=\"tg\">Hide spoilers <input type=\"checkbox\" id=\"hideSpoil\"></label>\n  </div>\n  <div class=\"grp\">\n    <label class=\"fl\">Show only<select id=\"kind\"><option value=\"\">All post types</option><option value=\"image\">Images</option><option value=\"video\">Videos</option><option value=\"self\">Text posts</option><option value=\"link\">Links</option></select></label>\n    <div class=\"fl2\"><label class=\"fl\">Min score<input type=\"number\" id=\"minScore\" value=\"0\" min=\"0\" inputmode=\"numeric\"></label><label class=\"fl\">Min comments<input type=\"number\" id=\"minCom\" value=\"0\" min=\"0\" inputmode=\"numeric\"></label></div>\n    <label class=\"fl\">Only flair containing<input id=\"flair\" placeholder=\"e.g. Discussion\"></label>\n  </div>\n  <div class=\"grp\">\n    <h3>Mute (comma separated)</h3>\n    <label class=\"fl\">Keywords<input id=\"kw\" placeholder=\"politics, spoiler\"></label>\n    <label class=\"fl\">Subreddits<input id=\"blockSubs\" placeholder=\"news, worldnews\"></label>\n    <label class=\"fl\">Websites<input id=\"blockDom\" placeholder=\"youtube.com\"></label>\n  </div>\n  <div class=\"grp\">\n    <label class=\"fl\">Layout<select id=\"layout\"><option value=\"card\">Big media</option><option value=\"compact\">Compact with thumbnails</option></select></label>\n    <label class=\"fl\">Custom relay (optional)<input id=\"proxy\" placeholder=\"https://\u2026/?url=\"></label>\n    <p class=\"meta\" id=\"via\">Connected via: not yet</p>\n  </div>\n  <button class=\"pill\" id=\"clearRead\">Clear read history</button><p class=\"diag\" id=\"diag\"></p>\n</div></div>\n\n";
[...document.body.children].forEach(e=>e.dataset.rc='1');
const keep=n=>n.nodeType!==1||n.dataset.rc||n.id==='sentinel'||n.tagName==='STYLE'||n.tagName==='HEAD'||n.tagName==='BODY';
const clean=()=>{[...document.documentElement.children,...document.body.children].forEach(n=>{if(!keep(n))n.remove()})};
new MutationObserver(clean).observe(document.documentElement,{childList:true});
new MutationObserver(clean).observe(document.body,{childList:true});
const fixVp=()=>{let v=document.querySelector('meta[name=viewport]');if(v)v.remove();v=document.createElement('meta');v.name='viewport';v.content='width=device-width,initial-scale=1,viewport-fit=cover';document.head.appendChild(v)};
fixVp();setTimeout(fixVp,300);addEventListener('load',fixVp);
GM_addStyle("\n@import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@500;700;800&display=swap');\n:root{--bg:#f5f1ff;--card:#fff;--ink:#1f1537;--mut:#7a6f96;--soft:#ece6ff;--line:#e4dcff;--pink:#ff3d8b;--violet:#7b4dff;--sky:#22b5ff;--sun:#ffc928;--mint:#21d19f;--peach:#ff8a4c;--grad:linear-gradient(120deg,#ff4f9a 0%,#9a4dff 52%,#2cb6ff 100%);--sh:0 1px 2px rgba(60,30,120,.06),0 8px 24px rgba(90,50,180,.08);--hd:Fredoka,ui-rounded,\"SF Pro Rounded\",system-ui,sans-serif;color-scheme:light}\nhtml:root{color-scheme:light!important;-moz-text-size-adjust:none!important;-webkit-text-size-adjust:none!important;text-size-adjust:none!important;overflow-x:hidden!important;max-width:100vw!important;background:#f5f1ff!important;font-size:16px!important;zoom:1!important}\nhtml:root *,html:root *::before,html:root *::after{box-sizing:border-box!important;min-width:0;-webkit-tap-highlight-color:transparent}\nhtml:root>*:not(head):not(body){display:none!important}\nhtml:root>body{margin:0!important;max-width:100vw!important;background:#f5f1ff!important;color:#1f1537!important;font:500 16px/1.5 Nunito,ui-rounded,system-ui,sans-serif;overflow-x:clip;padding-bottom:calc(84px + env(safe-area-inset-bottom))}\nhtml:root>body>*:not([data-rc]):not(#sentinel){display:none!important}\nhtml:root body .post,html:root body .panel{max-width:100%}\nhtml:root body .media{max-width:calc(100% + 32px)!important}\nhtml:root body a{color:inherit;text-decoration:none}\nhtml:root body button,html:root body select,html:root body input{font:inherit;color:inherit;-moz-appearance:none;appearance:none}\nhtml:root body button{background:transparent;border:0;cursor:pointer;padding:0;box-shadow:none}\n:focus-visible{outline:3px solid var(--violet);outline-offset:2px;border-radius:12px}\nhtml:root body svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;flex:none}\n@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}\n\n\nhtml:root body .top{position:sticky;top:0;z-index:6;background:var(--grad);color:#fff;padding:calc(10px + env(safe-area-inset-top)) 14px 12px;border-radius:0 0 28px 28px;box-shadow:0 10px 30px rgba(123,77,255,.28)}\nhtml:root body .tb{display:flex;align-items:center;gap:10px}\nhtml:root body .ttl{flex:1}\nhtml:root body .ttl small{display:block;font:700 12px/1 Nunito,system-ui;opacity:.85}\nhtml:root body .ttl h1{margin:2px 0 0;font:700 26px/1.1 var(--hd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\nhtml:root body .ib{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:rgba(255,255,255,.18);color:#fff}\nhtml:root body .ib:active{transform:scale(.94)}\nhtml:root body .ib.star.on{background:var(--sun);color:var(--ink)}\nhtml:root body .sr{display:none;gap:8px;margin-top:12px}\nhtml:root body .sr.open{display:flex}\nhtml:root body .sr input{flex:1;height:46px;border:0;border-radius:16px;padding:0 14px;font-size:16px;color:var(--ink);background:#fff}\nhtml:root body .sr button{height:46px;padding:0 14px;border-radius:16px;background:rgba(255,255,255,.22);color:#fff;font:600 15px var(--hd)}\nhtml:root body .sr button.pri{background:#fff;color:var(--violet)}\nhtml:root body .seg{display:flex;gap:6px;margin-top:12px;overflow-x:auto;scrollbar-width:none;padding:2px}\nhtml:root body .seg::-webkit-scrollbar,html:root body .times::-webkit-scrollbar,html:root body .stories::-webkit-scrollbar{display:none}\nhtml:root body .seg button{flex:none;height:36px;padding:0 14px;border-radius:999px;font:600 15px var(--hd);color:#fff;background:rgba(255,255,255,.14)}\nhtml:root body .seg button.on{background:#fff;color:var(--violet);box-shadow:0 4px 12px rgba(40,10,90,.2)}\n\n\nhtml:root body .times{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:14px 14px 0}\nhtml:root body .times button{flex:none;height:34px;padding:0 14px;border-radius:999px;background:var(--card);font:600 14px var(--hd);color:var(--mut);box-shadow:var(--sh)}\nhtml:root body .times button.on{background:var(--ink);color:#fff}\nhtml:root body .stories{display:flex;gap:14px;overflow-x:auto;scrollbar-width:none;padding:16px 14px 4px}\nhtml:root body .st{flex:none;width:64px;text-align:center;font:700 11px/1.2 Nunito,system-ui;color:var(--mut)}\nhtml:root body .st i{display:grid;place-items:center;width:58px;height:58px;margin:0 auto 6px;border-radius:50%;font:700 22px var(--hd);font-style:normal;color:#fff;background:var(--c);border:3px solid var(--bg);box-shadow:0 0 0 2px var(--line)}\nhtml:root body .st.on i{box-shadow:0 0 0 3px var(--pink)}\nhtml:root body .st.on{color:var(--ink)}\nhtml:root body .st span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n\n\nhtml:root body main{max-width:760px;margin:0 auto;padding:6px 12px}\nhtml:root body main>h2{font:700 24px var(--hd);margin:14px 4px 4px}\nhtml:root body .post{background:var(--card);border-radius:24px;margin:12px 0;box-shadow:var(--sh);overflow:hidden;animation:pop .35s ease both}\n@keyframes pop{from{opacity:0;transform:translateY(8px)}}\nhtml:root body .ph{display:flex;align-items:center;gap:10px;padding:14px 16px 0}\nhtml:root body .av{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;font:700 15px var(--hd);background:var(--c);flex:none}\nhtml:root body .who{flex:1;line-height:1.25}\nhtml:root body .who b{display:block;font:800 14px Nunito,system-ui}\nhtml:root body .who small{color:var(--mut);font-size:12.5px;font-weight:700}\nhtml:root body .pb{padding:8px 16px 0}\nhtml:root body .t{font:600 19px/1.3 var(--hd);margin:0;cursor:pointer;overflow-wrap:anywhere}\nhtml:root body .post.read .t{color:var(--mut)}\nhtml:root body .dom{display:inline-flex;align-items:center;gap:6px;margin-top:8px;padding:6px 10px;border-radius:10px;background:var(--soft);color:var(--violet);font:700 13px Nunito,system-ui;max-width:100%}\nhtml:root body .dom span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\nhtml:root body .dom svg{width:15px;height:15px}\nhtml:root body .thumb{float:right;width:76px;height:76px;object-fit:cover;border-radius:16px;margin:2px 0 6px 12px}\nhtml:root body .media{display:block;width:calc(100% + 32px);max-width:none;margin:12px -16px 0;max-height:72vh;object-fit:contain;background:#120b24}\nhtml:root body .compact .media{display:none}html:root body .card .thumb{display:none}\nhtml:root body .tags{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}\nhtml:root body .tag{font:700 11.5px/1 Nunito,system-ui;padding:5px 9px;border-radius:8px;background:#fff4cc;color:#8a5a00}\nhtml:root body .nsfw{background:#ffe0ea;color:#d1004f}\nhtml:root body .sp{background:var(--soft);color:var(--violet)}\nhtml:root body .acts{display:flex;align-items:center;gap:4px;padding:10px 10px 10px}\nhtml:root body .ab{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 12px;border-radius:14px;font:700 14px Nunito,system-ui;color:var(--mut)}\nhtml:root body .ab:active{background:var(--soft)}\nhtml:root body .ab.up{color:var(--pink);background:#fff0f6}\nhtml:root body .ab.sv.on{color:#b07a00}\nhtml:root body .ab.sv.on svg{fill:var(--sun);stroke:#b07a00}\nhtml:root body .ab.end{margin-left:auto}\nhtml:root body .more{display:block;width:100%;height:52px;margin:16px 0;border-radius:18px;background:var(--grad);color:#fff;font:600 17px var(--hd);box-shadow:0 8px 20px rgba(123,77,255,.3)}\nhtml:root body .note{text-align:center;color:var(--mut);font-weight:700;padding:20px}\nhtml:root body .err{background:var(--card);border-radius:22px;padding:18px;margin:14px 0;box-shadow:var(--sh);font-weight:700}\nhtml:root body .err b{display:block;font:700 18px var(--hd);color:var(--pink);margin-bottom:4px}\nhtml:root body .sk{background:var(--card);border-radius:24px;margin:12px 0;padding:16px;box-shadow:var(--sh)}\nhtml:root body .sk i{display:block;height:14px;border-radius:8px;margin:10px 0;background:linear-gradient(90deg,var(--soft),#f8f5ff,var(--soft));background-size:200% 100%;animation:sh 1.2s linear infinite}\n@keyframes sh{to{background-position:-200% 0}}\n\n\nhtml:root body .tabs{position:fixed;left:12px;right:12px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:7;display:flex;justify-content:space-around;background:rgba(255,255,255,.92);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-radius:24px;padding:6px;box-shadow:0 10px 30px rgba(60,30,140,.18);max-width:560px;margin:0 auto}\nhtml:root body .tabs button{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 0;border-radius:18px;font:700 11px Nunito,system-ui;color:var(--mut)}\nhtml:root body .tabs button.on{color:var(--violet);background:var(--soft)}\n\n\nhtml:root body .sheet{position:fixed;inset:0;z-index:10;background:rgba(25,12,55,.45);display:none}\nhtml:root body .sheet.open{display:block}\nhtml:root body .panel{position:absolute;inset:auto 0 0 0;max-height:92vh;overflow:auto;background:var(--bg);border-radius:30px 30px 0 0;padding:10px 16px calc(24px + env(safe-area-inset-bottom));animation:up .28s cubic-bezier(.2,.9,.3,1.1)}\n@keyframes up{from{transform:translateY(40px);opacity:0}}\nhtml:root body .panel::before{content:\"\";display:block;width:44px;height:5px;border-radius:9px;background:#d6ccf5;margin:0 auto 12px}\n@media(min-width:760px){html:root body .panel{inset:4vh auto auto 50%;transform:translateX(-50%);width:720px;border-radius:30px;max-height:92vh}}\nhtml:root body .ph2{display:flex;align-items:center;gap:8px;margin-bottom:10px}\nhtml:root body .ph2 h2{flex:1;margin:0;font:700 22px var(--hd)}\nhtml:root body .pill{height:42px;padding:0 16px;border-radius:14px;background:var(--card);box-shadow:var(--sh);font:600 15px var(--hd);display:inline-flex;align-items:center;gap:6px}\nhtml:root body .pill.pri{background:var(--grad);color:#fff}\nhtml:root body .panel .ph{padding:4px 0 10px}\nhtml:root body .dt{font:600 23px/1.25 var(--hd);margin:8px 0 10px}\nhtml:root body .selftext{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--card);padding:14px;border-radius:18px;box-shadow:var(--sh)}\nhtml:root body .panel .media{width:100%;margin:12px 0 0;border-radius:18px}\nhtml:root body .chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:16px 0 6px}\nhtml:root body .chips button{flex:none;height:34px;padding:0 13px;border-radius:999px;background:var(--card);font:600 14px var(--hd);color:var(--mut);box-shadow:var(--sh)}\nhtml:root body .chips button.on{background:var(--violet);color:#fff}\nhtml:root body .cm{margin:10px 0 0;padding-left:12px;border-left:3px solid var(--c,var(--pink))}\nhtml:root body .cm .cm{--c:var(--sky)}html:root body .cm .cm .cm{--c:var(--mint)}html:root body .cm .cm .cm .cm{--c:var(--peach)}html:root body .cm .cm .cm .cm .cm{--c:var(--violet)}\nhtml:root body #cms>.cm{background:var(--card);border:0;border-radius:18px;padding:12px 14px;box-shadow:var(--sh)}\nhtml:root body .ch{font:700 13px Nunito,system-ui;color:var(--mut);cursor:pointer}\nhtml:root body .ch b{color:var(--ink)}\nhtml:root body .op{font:800 10px Nunito,system-ui,sans-serif;background:var(--pink);color:#fff;padding:2px 6px;border-radius:6px;margin-left:4px}\nhtml:root body .cbt{white-space:pre-wrap;overflow-wrap:anywhere;padding:4px 0 2px}\nhtml:root body .cm.col>.cb,html:root body .cm.col>.cm{display:none}\nhtml:root body .cm.col>.ch{opacity:.7}\nhtml:root body .grp{background:var(--card);border-radius:20px;padding:6px 16px;margin:12px 0;box-shadow:var(--sh)}\nhtml:root body .grp h3{font:700 13px Nunito,system-ui,sans-serif;color:var(--mut);margin:10px 0 2px}\nhtml:root body .tg{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:50px;border-bottom:1px solid var(--line);font-weight:700}\nhtml:root body .tg:last-child{border:0}\nhtml:root body .tg input[type=checkbox]{appearance:none;width:50px;height:30px;border-radius:99px;background:#ddd5f2;position:relative;flex:none;transition:.2s;cursor:pointer}\nhtml:root body .tg input[type=checkbox]::after{content:\"\";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2);transition:.2s}\nhtml:root body .tg input[type=checkbox]:checked{background:var(--pink)}\nhtml:root body .tg input[type=checkbox]:checked::after{left:23px}\nhtml:root body .fl{display:block;padding:10px 0;font-weight:700;border-bottom:1px solid var(--line)}\nhtml:root body .fl:last-child{border:0}\nhtml:root body .fl input,html:root body .fl select{display:block;width:100%;margin-top:6px;height:46px;border:2px solid var(--line);border-radius:14px;padding:0 12px;font-size:16px;background:#fbf9ff}\nhtml:root body .fl2{display:grid;grid-template-columns:1fr 1fr;gap:12px}\nhtml:root body .meta{color:var(--mut);font-size:13px;font-weight:700}\nhtml:root body .gx{padding:8px 0 0}html:root body .sk .w4{width:40%}html:root body .sk .w7{width:75%}html:root body .sp1{flex:1}\n\nhtml:root body *{-moz-text-size-adjust:none!important;-webkit-text-size-adjust:none!important;text-size-adjust:none!important}\nhtml:root body main{width:100%!important;max-width:min(760px,100%)!important}\nhtml:root body .post{width:100%!important;max-width:100%!important}\nhtml:root body .post .media{width:calc(100% + 32px)!important;max-width:calc(100% + 32px)!important;height:auto}\nhtml:root body .panel .media{width:100%!important;max-width:100%!important}\nhtml:root body .diag{font:600 11px/1.4 ui-monospace,monospace;color:var(--mut);word-break:break-all;margin-top:12px}\n");

{
const $=id=>document.getElementById(id);
new MutationObserver(()=>document.querySelectorAll('[data-c]:not([data-cp])').forEach(e=>{e.style.setProperty('--c',e.dataset.c);e.dataset.cp=1})).observe(document.body,{childList:true,subtree:true});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem('rc_'+k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem('rc_'+k,JSON.stringify(v))}catch{}}};
const SORTS=['hot','new','top','rising','controversial','best'];
const TIMES=[['hour','Past hour'],['day','Today'],['week','This week'],['month','This month'],['year','This year'],['all','All time']];
const COLORS=['#ff3d8b','#7b4dff','#22b5ff','#21d19f','#ff8a4c','#f5b400','#e84dff','#3d7bff'];
const colorFor=s=>{let h=0;for(const c of String(s).toLowerCase())h=(h*31+c.charCodeAt(0))>>>0;return COLORS[h%COLORS.length]};
const IC={
 up:'<svg viewBox="0 0 24 24"><path d="M12 4 4 13h5v7h6v-7h5z"/></svg>',
 cm:'<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>',
 sv:'<svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
 ext:'<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>',
 hide:'<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.1A9 9 0 0 1 21 12a12 12 0 0 1-2.4 3.2M6.2 6.2A12 12 0 0 0 3 12s3 7 9 7a8.6 8.6 0 0 0 4-1"/></svg>',
 link:'<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',
 back:'<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'
};
const st={sub:'',sort:store.get('sort','hot'),t:store.get('t','day'),after:null,loading:false,user:'',q:''};
let read=new Set(store.get('read',[])),favs=store.get('favs',['pics','AskReddit','worldnews','funny','aww']),saved=store.get('saved',{});
const F=['proxy','hideNsfw','hideRead','hideStick','hideSpoil','kind','minScore','minCom','kw','blockSubs','blockDom','flair','layout'];
const prefs=store.get('prefs',{});
F.forEach(k=>{const e=$(k);if(e&&k in prefs){e.type==='checkbox'?e.checked=prefs[k]:e.value=prefs[k]}});
function savePrefs(){const p={};F.forEach(k=>{const e=$(k);p[k]=e.type==='checkbox'?e.checked:e.value});store.set('prefs',p);applyLayout()}
function applyLayout(){$('list').className=$('layout').value}
applyLayout();
const cap=s=>s[0].toUpperCase()+s.slice(1);
const isFav=()=>st.sub&&!['all','popular'].includes(st.sub.toLowerCase())&&favs.some(f=>f.toLowerCase()===st.sub.toLowerCase());

function renderBars(){
  $('sorts').innerHTML=SORTS.map(s=>`<button class="${s===st.sort?'on':''}" data-s="${s}">${cap(s)}</button>`).join('');
  const showT=st.sort==='top'||st.sort==='controversial';
  $('times').style.display=showT?'flex':'none';
  $('times').innerHTML=TIMES.map(([v,l])=>`<button class="${v===st.t?'on':''}" data-t="${v}">${l}</button>`).join('');
  $('favs').innerHTML=favs.map(f=>`<button class="st ${f.toLowerCase()===st.sub.toLowerCase()?'on':''}" data-f="${esc(f)}" data-c="${colorFor(f)}"><i>${esc(f[0].toUpperCase())}</i><span>${esc(f)}</span></button>`).join('');
  $('favs').style.display=favs.length?'flex':'none';
  const sl=st.sub.toLowerCase();
  $('crumb').textContent=st.user?'User':st.q?'Search':st.sub?'Subreddit':'Browsing';
  $('title').textContent=st.user?'u/'+st.user:st.q?'“'+st.q+'”':st.sub?(sl==='all'||sl==='popular'?cap(sl):'r/'+st.sub):'Front page';
  $('favBtn').style.display=st.sub&&sl!=='all'&&sl!=='popular'&&!st.user&&!st.q?'grid':'none';
  $('favBtn').classList.toggle('on',!!isFav());
  ['tabHome','tabPop','tabAll'].forEach(id=>$(id).classList.toggle('on',!st.user&&!st.q&&!st.savedView&&$(id).dataset.f===sl));
  $('savedBtn').classList.toggle('on',!!st.savedView);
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
const list=s=>s.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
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
function ago(t){const s=Date.now()/1e3-t;return s<3600?Math.max(1,Math.floor(s/60))+'m':s<86400?Math.floor(s/3600)+'h':s<2592000?Math.floor(s/86400)+'d':Math.floor(s/2592000)+'mo'}
function mediaHTML(d,full){
  const k=postKind(d);
  if(k==='video'){const v=d.secure_media?.reddit_video;if(v)return`<video class="media" controls playsinline preload="none" poster="${esc(d.preview?.images?.[0]?.source?.url||'')}" src="${esc(v.fallback_url)}"></video>`;
    const mp4=d.preview?.reddit_video_preview?.fallback_url;if(mp4)return`<video class="media" controls playsinline muted loop src="${esc(mp4)}"></video>`}
  if(d.is_gallery&&d.media_metadata){const ids=(d.gallery_data?.items||[]).map(i=>i.media_id);const imgs=ids.map(id=>d.media_metadata[id]?.s?.u).filter(Boolean);return (full?imgs:imgs.slice(0,1)).map(u=>`<img class="media" loading="lazy" src="${esc(u)}" alt="">`).join('')+(!full&&imgs.length>1?`<div class="meta gx">+${imgs.length-1} more in gallery</div>`:'')}
  if(k==='image'){const u=/\.(jpe?g|png|gif|webp)(\?|$)/i.test(d.url)?d.url:d.preview?.images?.[0]?.source?.url;if(u)return`<img class="media" loading="lazy" src="${esc(u)}" alt="">`}
  return'';
}
function tagsHTML(d){
  const t=(d.stickied?'<span class="tag">Pinned</span>':'')+(d.over_18?'<span class="tag nsfw">NSFW</span>':'')+(d.spoiler?'<span class="tag sp">Spoiler</span>':'')+(d.link_flair_text?`<span class="tag sp">${esc(d.link_flair_text)}</span>`:'');
  return t?`<div class="tags">${t}</div>`:'';
}
function postHTML(d){
  const th=d.thumbnail&&d.thumbnail.startsWith('http')?`<img class="thumb" loading="lazy" src="${esc(d.thumbnail)}" alt="">`:'';
  const c=colorFor(d.subreddit);
  return`<article class="post ${read.has(d.id)?'read':''}" data-id="${esc(d.id)}">
  <div class="ph"><button class="av" data-c="${c}" data-sub="${esc(d.subreddit)}">${esc((d.subreddit||'?')[0].toUpperCase())}</button>
   <div class="who"><b><a href="#" data-sub="${esc(d.subreddit)}">r/${esc(d.subreddit)}</a></b><small><a href="#" data-user="${esc(d.author)}">u/${esc(d.author)}</a> · ${ago(d.created_utc)}</small></div></div>
  <div class="pb">${th}${tagsHTML(d)}<h3 class="t" data-open="${esc(d.id)}">${esc(d.title)}</h3>
   ${d.is_self||postKind(d)!=='link'?'':`<a class="dom" href="${esc(d.url)}" target="_blank" rel="noopener">${IC.link}<span>${esc(d.domain)}</span></a>`}
   ${mediaHTML(d,false)}</div>
  <div class="acts">
   <span class="ab up">${IC.up}${fmt(d.score)}</span>
   <button class="ab" data-open="${esc(d.id)}">${IC.cm}${fmt(d.num_comments)}</button>
   <button class="ab sv ${saved[d.id]?'on':''}" data-save="${esc(d.id)}" aria-label="Save">${IC.sv}</button>
   ${d.is_self?'':`<a class="ab" href="${esc(d.url)}" target="_blank" rel="noopener" aria-label="Open link">${IC.ext}</a>`}
   <button class="ab end" data-hide="${esc(d.id)}" aria-label="Hide">${IC.hide}</button>
  </div></article>`;
}
const skel=()=>Array(3).fill('<div class="sk"><i class="w4"></i><i></i><i class="w7"></i></div>').join('');
const cache={};
async function load(reset){
  if(st.loading)return;st.loading=true;st.savedView=false;renderBars();
  if(reset){st.after=null;$('list').innerHTML=skel();window.scrollTo(0,0)}
  $('more')?.remove();
  try{
    let path;
    if(st.user)path=`/user/${encodeURIComponent(st.user)}/submitted.json?sort=${['top','new','controversial'].includes(st.sort)?st.sort:'new'}&t=${st.t}`;
    else if(st.q)path=`${st.sub?'/r/'+encodeURIComponent(st.sub):''}/search.json?q=${encodeURIComponent(st.q)}&restrict_sr=${st.sub?1:0}&sort=${st.sort==='new'?'new':st.sort==='top'?'top':'relevance'}&t=${st.t}`;
    else path=`${st.sub?'/r/'+encodeURIComponent(st.sub):''}/${st.sort==='best'&&!st.sub?'best':st.sort}.json?t=${st.t}`;
    path+=`&limit=50${st.after?'&after='+st.after:''}`;
    const j=await getJSON(path);
    const posts=j.data.children.filter(c=>c.kind==='t3').map(c=>c.data);
    posts.forEach(p=>cache[p.id]=p);
    const shown=posts.filter(keep);
    if(reset)$('list').innerHTML='';
    $('list').insertAdjacentHTML('beforeend',shown.map(postHTML).join('')||`<p class="note">${posts.length?posts.length+' posts on this page were hidden by your filters.':'Nothing here yet.'}</p>`);
    st.after=j.data.after;
    if(st.after)$('list').insertAdjacentHTML('beforeend','<button class="more" id="more">Load more</button>');
  }catch(e){
    if(reset)$('list').innerHTML='';
    $('list').insertAdjacentHTML('beforeend',`<div class="err"><b>Couldn't load posts</b>${esc(e.message)}. Wait a moment, then tap a sort button to try again.</div>`);
  }
  st.loading=false;
}
function markRead(id){read.add(id);store.set('read',[...read].slice(-5000));document.querySelector(`.post[data-id="${CSS.escape(id)}"]`)?.classList.add('read')}

function cmHTML(c,depth){
  if(c.kind==='more')return c.data.count?`<div class="cm meta">${c.data.count} more replies on Reddit</div>`:'';
  const d=c.data;if(!d.body)return'';
  const kids=d.replies?.data?.children||[];
  return`<div class="cm ${depth>4?'col':''}"><div class="ch" data-col><b>u/${esc(d.author)}</b>${d.is_submitter?'<span class="op">OP</span>':''} · ${fmt(d.score)} pts · ${ago(d.created_utc)}${kids.length?` · ${kids.length} repl${kids.length>1?'ies':'y'}`:''}</div><div class="cb cbt">${esc(d.body)}</div>${kids.map(k=>cmHTML(k,depth+1)).join('')}</div>`;
}
async function openPost(id,csort){
  const d=cache[id]||saved[id];if(!d)return;markRead(id);
  csort=csort||store.get('csort','confidence');
  $('postSheet').classList.add('open');document.body.style.overflow='hidden';
  const sorts=[['confidence','Best'],['top','Top'],['new','New'],['controversial','Controversial'],['old','Old'],['qa','Q&A']];
  $('postPanel').innerHTML=`<div class="ph2"><button class="pill" id="closePost">${IC.back}Back</button><span class="sp1"></span><a class="pill" href="https://www.reddit.com${esc(d.permalink)}" target="_blank" rel="noopener">Reddit ${IC.ext}</a></div>
  <div class="ph"><span class="av" data-c="${colorFor(d.subreddit)}">${esc((d.subreddit||'?')[0].toUpperCase())}</span><div class="who"><b>r/${esc(d.subreddit)}</b><small>u/${esc(d.author)} · ${ago(d.created_utc)} · ${fmt(d.score)} points</small></div></div>
  ${tagsHTML(d)}<h2 class="dt">${esc(d.title)}</h2>${d.selftext?`<div class="selftext">${esc(d.selftext)}</div>`:''}${mediaHTML(d,true)}
  ${d.is_self?'':`<a class="dom" href="${esc(d.url)}" target="_blank" rel="noopener">${IC.link}<span>${esc(d.url)}</span></a>`}
  <div class="chips">${sorts.map(([v,l])=>`<button class="${v===csort?'on':''}" data-cs="${v}">${l}</button>`).join('')}</div>
  <div id="cms">${skel()}</div>`;
  $('postPanel').scrollTop=0;
  try{const j=await getJSON(`/comments/${encodeURIComponent(id)}.json?sort=${csort}&limit=200`);
    $('cms').innerHTML=j[1].data.children.map(c=>cmHTML(c,0)).join('')||'<p class="note">No comments yet.</p>'}
  catch(e){$('cms').innerHTML=`<div class="err"><b>Couldn't load comments</b>${esc(e.message)}</div>`}
  $('postPanel').dataset.id=id;
}
function closeSheets(){document.querySelectorAll('.sheet').forEach(s=>s.classList.remove('open'));document.body.style.overflow=''}
function go(sub){st.sub=(sub??$('sub').value).replace(/^\/?r\//i,'').trim();st.user='';st.q='';$('searchRow').classList.remove('open');$('sub').value='';load(true)}

document.addEventListener('click',e=>{
  const t=e.target.closest('[data-s],[data-t],[data-f],[data-open],[data-save],[data-hide],[data-sub],[data-user],[data-cs],[data-col],#go,#openSet,#closeSet,#closePost,#more,#favBtn,#clearRead,#srch,#savedBtn,#searchBtn');
  if(!t){if(e.target.classList.contains('sheet')){if(e.target.id==='setSheet'){savePrefs();load(true)}closeSheets()}return}
  const ds=t.dataset;
  if(ds.s){st.sort=ds.s;store.set('sort',st.sort);load(true)}
  else if(ds.t){st.t=ds.t;store.set('t',st.t);load(true)}
  else if(ds.f!==undefined){closeSheets();go(ds.f)}
  else if(ds.open){openPost(ds.open)}
  else if(ds.save){const id=ds.save;if(saved[id])delete saved[id];else saved[id]=cache[id];store.set('saved',saved);t.classList.toggle('on',!!saved[id])}
  else if(ds.hide){markRead(ds.hide);const p=t.closest('.post');p.style.transition='.25s';p.style.opacity='0';p.style.transform='scale(.96)';setTimeout(()=>p.remove(),250)}
  else if(ds.sub!==undefined){e.preventDefault();closeSheets();go(ds.sub)}
  else if(ds.user){e.preventDefault();closeSheets();st.user=ds.user;st.q='';load(true)}
  else if(ds.cs){store.set('csort',ds.cs);openPost($('postPanel').dataset.id,ds.cs)}
  else if(ds.col!==undefined){t.parentElement.classList.toggle('col')}
  else if(t.id==='searchBtn'){$('searchRow').classList.toggle('open');if($('searchRow').classList.contains('open'))$('sub').focus()}
  else if(t.id==='go')go();
  else if(t.id==='openSet'){try{const tt=document.querySelector('.t');$('diag').textContent='Screen '+innerWidth+'/'+document.documentElement.clientWidth+'/'+(window.visualViewport?Math.round(visualViewport.width):'-')+' · DPR '+devicePixelRatio+' · list '+$('list').offsetWidth+' · title '+(tt?getComputedStyle(tt).fontSize+'/'+tt.offsetWidth:'-')+' · '+navigator.userAgent.replace(/^Mozilla\/5.0 /,'')}catch(e){}$('setSheet').classList.add('open');document.body.style.overflow='hidden'}
  else if(t.id==='closeSet'){closeSheets();savePrefs();load(true)}
  else if(t.id==='closePost')closeSheets();
  else if(t.id==='more')load(false);
  else if(t.id==='favBtn'){if(isFav())favs=favs.filter(f=>f.toLowerCase()!==st.sub.toLowerCase());else favs.push(st.sub);store.set('favs',favs);renderBars()}
  else if(t.id==='clearRead'){read=new Set();store.set('read',[]);t.textContent='Read history cleared'}
  else if(t.id==='srch'){const q=$('sub').value.trim();if(!q){$('sub').focus();return}st.q=q;st.user='';$('searchRow').classList.remove('open');load(true)}
  else if(t.id==='savedBtn'){st.after=null;st.savedView=true;renderBars();$('crumb').textContent='Your list';$('title').textContent='Saved';const v=Object.values(saved);v.forEach(p=>cache[p.id]=p);$('list').innerHTML=v.map(postHTML).join('')||'<p class="note">Tap the star on any post to save it here.</p>';window.scrollTo(0,0)}
});
$('sub').addEventListener('keydown',e=>{if(e.key==='Enter')go()});
F.forEach(k=>$(k).addEventListener('change',savePrefs));
addEventListener('keydown',e=>{if(e.key==='Escape')closeSheets()});
new IntersectionObserver(es=>{if(es[0].isIntersecting&&$('more')&&!st.loading)load(false)},{rootMargin:'800px'}).observe(document.body.appendChild(Object.assign(document.createElement('div'),{id:'sentinel'})));
load(true);
}

