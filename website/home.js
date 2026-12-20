const $=s=>document.querySelector(s)
const all=s=>document.querySelectorAll(s)
const offers=[
  {name:'Sony WH-1000XM5',shop:'SoundHaus',price:27900,shipping:0,color:'#8454c9',icon:'@AudioLines@'},
  {name:'Bose QuietComfort Ultra',shop:'TechPort',price:32900,shipping:599,color:'#326edb',icon:'@Layers3@'},
  {name:'Sennheiser Momentum 4',shop:'AudioNest',price:21900,shipping:0,color:'#eb7936',icon:'@Radio@'}
]
let index=0
const money=c=>'€'+(c/100).toFixed(2)
function draw(){
 const picks=[index,(index+1)%3]
 const totals=picks.map(i=>offers[i].price+offers[i].shipping)
 const min=Math.min(...totals)
 $('#pair').innerHTML=picks.map((n,k)=>{
   const p=offers[n]
   return '<div class="product"><div class="photo p'+n+'" role="img" aria-label="'+p.name+'"></div><h3>'+p.name+'</h3><span class="shop"><i style="background:'+p.color+'">'+p.icon+'</i>'+p.shop+'</span>'+
     '<div class="row"><span>Price</span><b>'+money(p.price)+'</b></div>'+
     '<div class="row"><span>Delivery</span><b>'+(p.shipping?money(p.shipping):'Free')+'</b></div>'+
     '<div class="row total '+(totals[k]===min?'best':'')+'"><span>Total</span><b>'+money(totals[k])+'</b></div>'+
     (totals[k]===min?'<span class="winner">@Check@ Lowest total</span>':'')+'</div>'
 }).join('')+'<span class="vs">vs</span>'
}
draw()
$('#prev').onclick=()=>{index=(index+2)%3;draw()}
$('#next').onclick=()=>{index=(index+1)%3;draw()}
function show(id){
  const active=$('dialog[open]')
  if(active?.id===id)return
  active?.close()
  $('#'+id).showModal()
}
all('[data-open]').forEach(el=>el.onclick=()=>{
  if(el.id==='start'&&paired){launch('dashboard');return}
  show(el.dataset.open)
})
all('[data-close]').forEach(el=>el.onclick=()=>el.closest('dialog').close())
all('dialog').forEach(d=>d.addEventListener('click',e=>{
  const r=d.getBoundingClientRect()
  if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()
}))
const offline=location.protocol==='file:'||!!document.getElementById('payload')
let demo='demo/'
if(offline&&$('#payload')){
  const unpack=(value,type)=>URL.createObjectURL(new Blob([Uint8Array.from(atob(value),ch=>ch.charCodeAt(0))],{type}))
  const data=JSON.parse($('#payload').textContent)
  demo=unpack(data.demo,'text/html;charset=utf-8')
  $('#download').download=$('#download').getAttribute('href').split('/').pop()
  $('#download').href=unpack(data.zip,'application/zip')
}
all('[data-demo]').forEach(a=>a.onclick=e=>{e.preventDefault();window.open(demo,'_blank','noopener,noreferrer')})
const key='buywise-extension-id'
let paired=false,timer
function toast(value){
  clearTimeout(timer);$('#toast').textContent=value;$('#toast').hidden=false
  timer=setTimeout(()=>$('#toast').hidden=true,3600)
}
function state(yes){
  paired=yes
  $('#unlinked').hidden=yes;$('#linked').hidden=!yes
  $('#link').innerHTML=yes?'@CircleCheck@ Connected':'@Plug@ Connect extension'
  $('#start').innerHTML=yes?'@LayoutDashboard@ Open dashboard':'@Download@ Get BuyWise'
  $('#status').textContent=yes?'Connected to BuyWise in this Chrome profile.':'Connect once in Chrome to open saved comparisons from this page.'
  if(offline||location.protocol!=='https:')$('#context').textContent='This is an offline preview. You can download BuyWise and try the demo here. Connect from the deployed HTTPS homepage.'
}
async function send(action){
  try{
    if(offline||location.protocol!=='https:')return false
    const id=localStorage.getItem(key)
    if(!id||!(/^[a-p]{32}$/).test(id)||!window.chrome?.runtime?.sendMessage)return false
    const response=await chrome.runtime.sendMessage(id,{app:'buywise-v1',action})
    return response?.ok===true
  }catch{return false}
}
async function check(manual=false){
  const success=await send('ping')
  state(success)
  $('#feedback').textContent=manual?(success?'Connected. Your shortcuts are ready.':offline?'Open the deployed BuyWise homepage to connect.':'No connection detected. Open BuyWise on this page and choose Connect website.'):''
}
async function launch(action){
  if(await send(action)){
    $('dialog[open]')?.close()
    toast('Opened BuyWise in a new tab.')
  }else{
    state(false);show('connect')
    if(!offline)$('#feedback').textContent='Connect this page to BuyWise to enable this shortcut.'
  }
}
all('[data-action]').forEach(el=>el.onclick=()=>launch(el.dataset.action))
$('#retry').onclick=()=>check(true)
$('#disconnect').onclick=async()=>{
  if(await send('disconnect')){
    localStorage.removeItem(key);state(false);$('#feedback').textContent='Website disconnected.'
  }else{$('#feedback').textContent='Open Settings in BuyWise to check your connection.'}
}
window.addEventListener('buywise-paired',()=>check(true))
window.addEventListener('focus',()=>check())
window.addEventListener('storage',e=>{if(e.key===key)check()})
check()
