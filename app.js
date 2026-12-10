'use strict';
const STORAGE_KEY = 'cashu-nexus-demo-v2';
const INITIAL_STATE = {
  balance: 125000,
  tx: [
    { id:'tx-001', name:'Received ecash', note:'Sample payment', detail:'Today · 09:42 · demo', amount:25000, kind:'in', timestamp:Date.now()-3600000 },
    { id:'tx-002', name:'Sent ecash', note:'Coffee with Alex', detail:'Yesterday · 18:10 · demo', amount:-8000, kind:'out', timestamp:Date.now()-86400000 },
    { id:'tx-003', name:'Wallet adjustment', note:'Illustrative entry', detail:'Nov 21 · 12:04 · demo', amount:12000, kind:'swap', timestamp:Date.now()-259200000 }
  ],
  mints: [
    { id:'mint-example-1', name:'Cashu.space', url:'https://cashu.space', note:'Example bookmark · not verified' },
    { id:'mint-example-2', name:'OpenCash', url:'https://opencash.example', note:'Example bookmark · fictional placeholder' }
  ]
};
let state = loadState();
let balanceHidden = false;
let pendingReceive = 0;
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const fmt = value => Number(value).toLocaleString('en-US');
function cloneInitial(){ return JSON.parse(JSON.stringify(INITIAL_STATE)); }
function loadState(){
  try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); if(saved && Number.isFinite(saved.balance) && Array.isArray(saved.tx) && Array.isArray(saved.mints)) return saved; }
  catch(error){ console.warn('Could not load demo state:', error); }
  return cloneInitial();
}
function saveState(){ try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch(error){ toast('Browser storage is unavailable'); } }
function toast(message){ const node=$('#toast'); node.textContent=message; node.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>node.classList.remove('show'),2400); }
function go(view){
  const target=$('#'+view); if(!target) return;
  $$('.view').forEach(section=>section.classList.toggle('active',section.id===view));
  $$('[data-view]').forEach(button=>{const isActive=button.dataset.view===view;button.classList.toggle('active',isActive);if(isActive)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
  $('#crumb').textContent=view.charAt(0).toUpperCase()+view.slice(1);
  history.replaceState(null,'','#'+view);
  window.scrollTo({top:0,behavior:'smooth'});
  if(view==='activity') renderActivity();
}
$$('[data-view]').forEach(button=>button.addEventListener('click',()=>go(button.dataset.view)));
$$('[data-go]').forEach(button=>button.addEventListener('click',()=>go(button.dataset.go)));
function txMarkup(tx){
  const icon=tx.kind==='in'?'↙':tx.kind==='out'?'↗':'⟳';
  const amountClass=tx.amount>0?'positive':tx.amount<0?'negative':'';
  const amountText=(tx.amount>0?'+':'')+fmt(tx.amount)+' sats';
  const wrapper=document.createElement('div'); wrapper.className='transaction';
  const iconNode=document.createElement('div'); iconNode.className='tx-icon '+(tx.kind==='out'?'out':tx.kind==='swap'?'swap':''); iconNode.textContent=icon;
  const meta=document.createElement('div'); meta.className='tx-meta';
  const name=document.createElement('b'); name.textContent=tx.name;
  const detail=document.createElement('small'); detail.textContent=tx.detail+(tx.note?' · '+tx.note:'');
  meta.append(name,detail);
  const amount=document.createElement('div'); amount.className='tx-amount '+amountClass; amount.textContent=amountText;
  wrapper.append(iconNode,meta,amount); return wrapper;
}
function renderMints(){
  $('#mintCount').innerHTML=state.mints.length+' <em>saved</em>';
  $('#mintListCount').textContent=state.mints.length;
  const mini=$('#overviewMints'); mini.replaceChildren();
  const directory=$('#mintDirectory'); directory.replaceChildren();
  $('#emptyMints').classList.toggle('hidden',state.mints.length!==0);
  if(!state.mints.length){ mini.innerHTML='<div class="empty-state">No mint bookmarks yet.</div>'; return; }
  state.mints.forEach(mint=>{
    const avatar=document.createElement('div'); avatar.className='mint-avatar'; avatar.textContent=(mint.name||'M').slice(0,1).toUpperCase();
    const meta=document.createElement('div'); meta.className='mint-meta';
    const name=document.createElement('b'); name.textContent=mint.name;
    const url=document.createElement('small'); url.textContent=mint.url;
    meta.append(name,url);
    const miniRow=document.createElement('div'); miniRow.className='mint-mini'; miniRow.append(avatar.cloneNode(true),meta.cloneNode(true));
    const directoryRow=document.createElement('div'); directoryRow.className='mint-row';
    const directoryMeta=meta.cloneNode(true); const note=document.createElement('small'); note.textContent=mint.note||'Saved locally · not verified'; directoryMeta.append(note);
    const remove=document.createElement('button'); remove.className='remove-mint'; remove.type='button'; remove.textContent='Remove'; remove.setAttribute('aria-label','Remove '+mint.name); remove.addEventListener('click',()=>removeMint(mint.id));
    directoryRow.append(avatar.cloneNode(true),directoryMeta,remove); mini.append(miniRow); directory.append(directoryRow);
  });
}
function renderActivity(){
  const query=($('#activitySearch')?.value||'').trim().toLowerCase();
  const filter=$('#activityFilter')?.value||'all';
  const filtered=state.tx.filter(tx=> (filter==='all'||tx.kind===filter) && [tx.name,tx.note,tx.detail].join(' ').toLowerCase().includes(query));
  const all=$('#allActivity'); all.replaceChildren(); filtered.forEach(tx=>all.append(txMarkup(tx)));
  $('#emptyActivity').classList.toggle('hidden',filtered.length!==0);
  const recent=$('#recentActivity'); recent.replaceChildren(); state.tx.slice(0,4).forEach(tx=>recent.append(txMarkup(tx)));
  $('#emptyRecent').classList.toggle('hidden',state.tx.length!==0);
  const received=state.tx.filter(tx=>tx.kind==='in').reduce((sum,tx)=>sum+Math.max(0,tx.amount),0);
  const sent=state.tx.filter(tx=>tx.kind==='out').reduce((sum,tx)=>sum+Math.abs(Math.min(0,tx.amount)),0);
  $('#receivedTotal').innerHTML=fmt(received)+' <em>sats</em>';
  $('#sentTotal').innerHTML=fmt(sent)+' <em>sats</em>';
}
function render(){
  $('#balanceValue').innerHTML=balanceHidden?'•••••• <span>sats</span>':fmt(state.balance)+' <span>sats</span>';
  renderActivity(); renderMints();
}

// OBSIDIAN bridge: browser-only mock QR challenge. Never processes real payment tokens.
const scannerVideo=$('#scannerVideo'), scannerCanvas=$('#scannerCanvas'), scannerStatus=$('#scannerStatus'), scannerResult=$('#scannerResult');
let scannerStream=null, scannerActive=false, scannerFrame=0;
function stopScanner(){scannerActive=false;cancelAnimationFrame(scannerFrame);if(scannerStream){scannerStream.getTracks().forEach(track=>track.stop());scannerStream=null;}if(scannerVideo)scannerVideo.srcObject=null;if(scannerStatus)scannerStatus.textContent='Camera stopped. Upload a QR image or start camera scan.';}
async function startScanner(){if(!scannerVideo||!window.jsQR){toast('QR scanner library unavailable');return;}try{scannerStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});scannerVideo.srcObject=scannerStream;await scannerVideo.play();scannerActive=true;scannerStatus.textContent='Camera active — point at the OBSIDIAN demo QR.';scanFrame();}catch(error){scannerStatus.textContent='Camera access unavailable. Use Upload QR image instead.';toast('Camera permission or device unavailable');}}
function scanFrame(){if(!scannerActive)return;const ctx=scannerCanvas.getContext('2d',{willReadFrequently:true});if(scannerVideo.readyState>=2){scannerCanvas.width=scannerVideo.videoWidth;scannerCanvas.height=scannerVideo.videoHeight;ctx.drawImage(scannerVideo,0,0,scannerCanvas.width,scannerCanvas.height);const frame=ctx.getImageData(0,0,scannerCanvas.width,scannerCanvas.height);const code=jsQR(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'});if(code&&code.data){stopScanner();processObsidianQR(code.data);return;}}scannerFrame=requestAnimationFrame(scanFrame);}
function processObsidianQR(raw){let payload;try{payload=JSON.parse(raw);}catch(error){scannerStatus.textContent='QR detected, but it is not a recognized demo challenge.';return;}if(payload.kind!=='obsidian-nexus-demo'||![30,60].includes(Number(payload.amount))||typeof payload.ref!=='string'||typeof payload.returnUrl!=='string'){scannerStatus.textContent='Rejected: QR is not an OBSIDIAN demo challenge.';return;}let callback;try{callback=new URL(payload.returnUrl);}catch(error){scannerStatus.textContent='Rejected: malformed return address.';return;}if(callback.origin!=='https://cashunexus.github.io'||callback.pathname!=='/-obsidian-underground-network/'){scannerStatus.textContent='Rejected: return address is outside the configured demo site.';return;}const amount=Number(payload.amount);if(amount>state.balance){scannerStatus.textContent='Insufficient demo balance for this challenge.';scannerResult.classList.remove('hidden');scannerResult.textContent='Demo wallet balance is too low. No debit was made.';return;}state.balance-=amount;state.tx.unshift({id:'obsidian-'+payload.ref,name:'OBSIDIAN demo access',note:'Challenge '+payload.ref,detail:'Scanned locally · DEMO',amount:-amount,kind:'out',timestamp:Date.now()});saveState();render();scannerStatus.textContent='Challenge recognized. Demo balance updated.';scannerResult.classList.remove('hidden');scannerResult.innerHTML='<b>SIMULATED AUTHORIZATION COMPLETE</b><br>'+fmt(amount)+' sats deducted from demo balance.<br>Redirecting to OBSIDIAN next stage…';setTimeout(()=>{callback.searchParams.set('nexus','approved');callback.searchParams.set('ref',payload.ref);callback.searchParams.set('amount',String(amount));location.href=callback.href;},1400);}
$('#startScanner')?.addEventListener('click',startScanner);$('#stopScanner')?.addEventListener('click',stopScanner);
$('#qrImageInput')?.addEventListener('change',async event=>{const file=event.target.files?.[0];if(!file||!window.jsQR)return;try{const img=new Image();img.onload=()=>{scannerCanvas.width=img.naturalWidth;scannerCanvas.height=img.naturalHeight;const ctx=scannerCanvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);const frame=ctx.getImageData(0,0,scannerCanvas.width,scannerCanvas.height);const code=jsQR(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'});if(code)processObsidianQR(code.data);else{scannerStatus.textContent='No QR code found in this image.';scannerResult.classList.remove('hidden');scannerResult.textContent='Try a clearer image with the entire QR visible.';}};img.onerror=()=>{scannerStatus.textContent='Could not open image.'};img.src=URL.createObjectURL(file);}catch(error){scannerStatus.textContent='Image scan failed.';}event.target.value='';});
window.addEventListener('pagehide',stopScanner);

$('#toggleBalance').addEventListener('click',()=>{balanceHidden=!balanceHidden;render();$('#toggleBalance').textContent=balanceHidden?'◎':'◉';});
$('#previewSend').addEventListener('click',()=>{
  const amount=Number($('#sendAmount').value);
  if(!Number.isSafeInteger(amount)||amount<1||amount>state.balance){toast('Enter a valid amount within your demo balance');return;}
  $('#reviewAmount').textContent=fmt(amount)+' sats';
  $('#reviewNote').textContent=$('#sendNote').value.trim()||'No recipient / note';
  $('#sendReview').classList.remove('hidden');
});
$('#clearSend').addEventListener('click',()=>{$('#sendAmount').value='1000';$('#sendNote').value='';$('#sendReview').classList.add('hidden');});
$('#addDemoSend').addEventListener('click',()=>{
  const amount=Number($('#sendAmount').value);
  if(!Number.isSafeInteger(amount)||amount<1||amount>state.balance){toast('Review the amount again');return;}
  const note=$('#sendNote').value.trim();
  state.balance-=amount;
  state.tx.unshift({id:globalThis.crypto?.randomUUID?.()||String(Date.now()),name:'Simulated payment sent',note,detail:'Completed locally · DEMO',amount:-amount,kind:'out',timestamp:Date.now()});
  saveState();render();$('#sendReview').classList.add('hidden');$('#sendAmount').value='1000';$('#sendNote').value='';
  toast('Demo send complete — no real payment occurred');go('activity');
});
$$('[data-amount]').forEach(button=>button.addEventListener('click',()=>{$('#receiveAmount').value=button.dataset.amount;$$('[data-amount]').forEach(b=>b.classList.toggle('selected',b===button));}));
$('#makeRequest').addEventListener('click',()=>{
  const amount=Number($('#receiveAmount').value);
  if(!Number.isSafeInteger(amount)||amount<1||amount>2100000000000000){toast('Enter a whole-number amount of sats');return;}
  pendingReceive=amount;
  const ref=Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
  const note=$('#receiveNote').value.trim();
  $('#requestCode').textContent='NEXUS-DEMO-ONLY-'+amount+'-SATS-'+ref+(note?'\nNOTE: '+note:'')+'\nNOT A PAYMENT INVOICE';
  $('#requestResult').classList.remove('hidden');
});
$('#simulateReceive').addEventListener('click',()=>{
  if(!pendingReceive){toast('Create a demo request first');return;}
  const amount=pendingReceive,note=$('#receiveNote').value.trim();
  state.balance+=amount;
  state.tx.unshift({id:globalThis.crypto?.randomUUID?.()||String(Date.now()),name:'Simulated payment received',note,detail:'Completed locally · DEMO',amount,kind:'in',timestamp:Date.now()});
  saveState();render();pendingReceive=0;$('#requestResult').classList.add('hidden');
  toast('Demo funds added to your balance');go('overview');
});
$('#copyRequest').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#requestCode').textContent);toast('Demo string copied');}catch(error){toast('Clipboard unavailable — select and copy the string');}});
$('#addMint').addEventListener('click',()=>{
  const raw=$('#mintUrl').value.trim(); if(!raw){toast('Enter a mint URL');return;}
  let parsed; try{parsed=new URL(raw);}catch(error){toast('Enter a complete URL, including https://');return;}
  if(!['https:','http:'].includes(parsed.protocol)){toast('Only http:// or https:// URLs are accepted');return;}
  if(state.mints.some(m=>m.url.replace(/\/$/,'')===parsed.href.replace(/\/$/,''))){toast('This URL is already saved');return;}
  state.mints.unshift({id:globalThis.crypto?.randomUUID?.()||String(Date.now()),name:parsed.hostname.replace(/^www\./,''),url:parsed.href,note:'Added locally · not verified'});
  saveState();renderMints();$('#mintUrl').value='';toast('Saved as a local bookmark');
});
function removeMint(id){state.mints=state.mints.filter(m=>m.id!==id);saveState();renderMints();toast('Mint bookmark removed');}
$('#activitySearch').addEventListener('input',renderActivity);$('#activityFilter').addEventListener('change',renderActivity);
function exportCsv(){
  const rows=[['ID','Name','Note','Type','Amount (sats)','Detail'],...state.tx.map(tx=>[tx.id,tx.name,tx.note||'',tx.kind,tx.amount,tx.detail])];
  const csv=rows.map(row=>row.map(value=>'"'+String(value??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='cashu-nexus-demo-activity.csv';document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);toast('CSV exported');
}
$('#exportCsv').addEventListener('click',exportCsv);$('#settingsExport').addEventListener('click',exportCsv);
$('#resetDemo').addEventListener('click',()=>{if(!confirm('Reset the local demo balance, activity and mint bookmarks?'))return;state=cloneInitial();saveState();render();toast('Demo restored to its starting state');go('overview');});
$('#helpButton').addEventListener('click',()=>$('#helpModal').classList.remove('hidden'));
function closeModal(){$('#helpModal').classList.add('hidden');}
$('#closeHelp').addEventListener('click',closeModal);$('#gotIt').addEventListener('click',closeModal);$('#helpModal').addEventListener('click',event=>{if(event.target.id==='helpModal')closeModal();});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeModal();});

const ACCOUNT_KEY='cashu-nexus-demo-account-v1';
let authMode='create';
function setAuthMode(mode){
  authMode=mode;
  $('#authTitle').textContent=mode==='create'?'Create your demo account.':'Welcome back.';
  $('#authSubmit').textContent=mode==='create'?'Create demo account →':'Sign in →';
  $('#authToggle').textContent=mode==='create'?'Already registered? Sign in':'New here? Create a demo account';
  $('#authPassword').autocomplete=mode==='create'?'new-password':'current-password';
  $('#authError').textContent='';
}
$('#authToggle').addEventListener('click',()=>setAuthMode(authMode==='create'?'login':'create'));
async function passwordDigest(value){
  const bytes=new TextEncoder().encode(value);
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
function enterDemo(username){
  $('#authScreen').classList.add('hidden');
  $('#appShell').classList.remove('auth-hidden');
  $('#userLabel').textContent='@'+username;
  $('#userLabel').title=username;
  render();
  const initialView=location.hash.slice(1);
  if(initialView&&$('#'+initialView)?.classList.contains('view'))go(initialView);
}
$('#authForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const username=$('#authUsername').value.trim();
  const password=$('#authPassword').value;
  if(!/^[a-zA-Z0-9_]{3,24}$/.test(username)){ $('#authError').textContent='Use 3–24 letters, numbers or underscores for your username.';return; }
  if(password.length<4){ $('#authError').textContent='Password must be at least 4 characters.';return; }
  const submit=$('#authSubmit');submit.disabled=true;
  try{
    const saved=JSON.parse(localStorage.getItem(ACCOUNT_KEY)||'null');
    const normalized=username.toLowerCase();
    const digest=await passwordDigest(password);
    if(authMode==='create'){
      if(saved){$('#authError').textContent='A demo account already exists in this browser. Sign in instead.';setAuthMode('login');return;}
      localStorage.setItem(ACCOUNT_KEY,JSON.stringify({username,normalized,passwordHash:digest}));
      toast('Demo account created');
      enterDemo(username);
    }else{
      if(!saved||saved.normalized!==normalized||saved.passwordHash!==digest){$('#authError').textContent='Incorrect username or password.';return;}
      enterDemo(saved.username);
    }
  }catch(error){$('#authError').textContent='Browser storage or secure hashing is unavailable.';}
  finally{submit.disabled=false;}
});
$('#logoutButton').addEventListener('click',()=>{
  $('#appShell').classList.add('auth-hidden');
  $('#authScreen').classList.remove('hidden');
  $('#authPassword').value='';
  setAuthMode('login');
});
try{
  const existing=JSON.parse(localStorage.getItem(ACCOUNT_KEY)||'null');
  if(existing&&existing.username){setAuthMode('login');$('#authUsername').value=existing.username;}
}catch(error){console.warn('Could not read demo account:',error);}

