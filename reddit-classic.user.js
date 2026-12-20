// ==UserScript==
// @name         Reddit Classic
// @namespace    biggayhub.reddit-classic
// @version      3.0
// @description  Classic-style Reddit reader. Open https://old.reddit.com/classic . Updates itself automatically.
// @match        https://old.reddit.com/classic*
// @run-at       document-start
// @inject-into  content
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      reddit.com
// @connect      old.reddit.com
// @connect      www.reddit.com
// @connect      biggayhub.github.io
// @updateURL    https://biggayhub.github.io/reddit-classic/reddit-classic.user.js
// @downloadURL  https://biggayhub.github.io/reddit-classic/reddit-classic.user.js
// ==/UserScript==
(function(){
try{window.stop()}catch(e){}
const run=code=>new Function('GM_addStyle','GM_xmlhttpRequest',code)(GM_addStyle,GM_xmlhttpRequest);
const cached=GM_getValue('app','');
let done=false;
const fallback=setTimeout(()=>{if(!done&&cached){done=true;run(cached)}},4000);
GM_xmlhttpRequest({method:'GET',url:'https://biggayhub.github.io/reddit-classic/app.js?t='+Date.now(),timeout:8000,
  onload:r=>{if(r.status===200&&r.responseText.length>1000){GM_setValue('app',r.responseText);if(!done){done=true;clearTimeout(fallback);run(r.responseText)}}else if(!done&&cached){done=true;run(cached)}},
  onerror:()=>{if(!done&&cached){done=true;clearTimeout(fallback);run(cached)}},
  ontimeout:()=>{if(!done&&cached){done=true;clearTimeout(fallback);run(cached)}}});
})();
