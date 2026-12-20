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
