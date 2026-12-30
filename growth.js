;(()=>{
const base='https://snowwatch.aiagentsforu.com/'
const query=new URLSearchParams(location.search)
const area=seed.find(s=>String(s[1])===query.get('area'))
const ref=query.get('ref')
const uuid=v=>/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v)
const read=k=>{try{return localStorage.getItem(k)}catch{}}
const write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}
const device=read('rider:id')||crypto.randomUUID()
const dlg=$('sharePanel')
let payload,rpc
async function record(kind,link_id,station=0){
 if(!rpc||!uuid(link_id)||location.hostname!=='snowwatch.aiagentsforu.com')return
 try{await rpc('track_growth',{kind,device_id:device,link_id,station})}catch{}
}
if(area){
 const reveal=()=>{
   const card=$('station-'+area[1])
   if(!card)return false
   card.scrollIntoView({block:'start'})
   card.focus({preventScroll:true})
   return true
 }
 if(!reveal()){
  const observer=new MutationObserver(()=>{if(reveal())observer.disconnect()})
  observer.observe($('cards'),{childList:true})
 }
}
if(uuid(ref)&&!read('sw:first')&&!read('own:'+ref))write('sw:first',ref)
if(query.has('ref')){
 query.delete('ref')
 history.replaceState(null,'',location.pathname+(query.size?'?'+query:'')+location.hash)
}
let arrival
window.swGrowth={
 connect(fn){
  rpc=fn
  const visit=()=>{if(navigator.onLine&&uuid(read('sw:first')))arrival=record('visit',read('sw:first'))}
  visit()
  addEventListener('online',visit)
 },
 async joined(){
  await arrival
  await record('join',read('sw:first'))
 },
 report(rows){
  const totals=rows.reduce((a,r)=>a.map((v,i)=>v+Number(r[['opens','visits','joins','installs'][i]])),[0,0,0,0])
  const line=(label,nums)=>'<tr><th>'+label+'</th>'+nums.map(v=>'<td>'+Number(v)+'</td>').join('')+'</tr>'
  return '<h3>Sharing · since launch</h3><div class="sharing"><table><thead><tr><th>Link</th><th>Opens</th><th>Visits</th><th>Joins</th><th>Installs</th></tr></thead><tbody>'+line('Total',totals)+rows.map(r=>line(seed.find(s=>s[1]===r.area)?.[0]||'SnowWatch',[r.opens,r.visits,r.joins,r.installs])).join('')+'</tbody></table></div><p>Opens count share menu clicks, including cancellations. Visits count the first referred visit per browser. Joins are new verified profiles. Installs are detected install signals. Both use a 30-day window on the same browser. Counts are estimates.</p>'
 }
}
function show(id=0){
 const row=data?.find(o=>o.s[1]===id)
 const code=crypto.randomUUID(),url=new URL(base)
 const lines=[]
 let title='SnowWatch Utah'
 if(row){
   const {s,d,t,f,live,start}=row
   url.searchParams.set('area',id)
   title=s[0]+' · SnowWatch Utah'
   lines.push(title+' · '+s[2].toLocaleString('en-US')+' ft')
   if(live&&Number.isFinite(d)&&t&&Date.now()-t<8*H)lines.push('Station depth: '+fmt(d)+'″ at '+stamp(t)+' MST')
   if(!document.body.classList.contains('preview')&&navigator.onLine&&f?.length===3&&f.every(v=>Number.isFinite(v.snow))&&Date.now()-start<3*H)
    lines.push('72-hour forecast: '+fmt(f.reduce((a,b)=>a+b.snow,0))+'″ new snow from '+stamp(start)+' MST')
   lines.push('Conditions vary across the mountain. Check the latest readings and avalanche forecast before riding.')
 }else lines.push('Where’s the powder? Compare snow depths across 11 Utah riding areas with SnowWatch Utah. Free registration unlocks 72-hour forecasts, maps and radar.')
 if(navigator.onLine){
  url.searchParams.set('ref',code)
  write('own:'+code,'1')
  record('open',code,id)
 }
 payload={title,text:lines.join('\n'),url:url.href}
 $('shareTitle').textContent=row?'Share '+row.s[0]:'Share SnowWatch'
 $('shareText').textContent=payload.text
 $('shareURL').value=url.href
 $('shareFB').href='https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url.href)
 $('shareMail').href='mailto:?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(payload.text+'\n'+url.href)
 $('shareNative').hidden=!navigator.share
 $('shareResult').textContent=''
 dlg.showModal()
}
$('shareApp').onclick=()=>show()
$('cards').addEventListener('click',e=>{
 const b=e.target.closest('[data-share]')
 if(b)show(Number(b.dataset.share))
})
$('shareNative').onclick=async()=>{
 try{await navigator.share(payload)}catch(err){if(err.name!=='AbortError')$('shareResult').textContent='Use Copy link instead.'}
}
for(const id of ['copyURL','copyReport'])$(id).onclick=async()=>{
 const message=id==='copyReport'
 try{
  await navigator.clipboard.writeText((message?payload.text+'\n':'')+payload.url)
  $('shareResult').textContent=message?'Report and link copied.':'Link copied.'
 }catch{
  if(message){const box=document.createElement('textarea');box.value=payload.text+'\n'+payload.url;box.style.width='100%';box.rows=5;$('shareURL').after(box);box.select();dlg.addEventListener('close',()=>box.remove(),{once:true});$('shareResult').textContent='Copy the selected report manually.';return}
  $('shareURL').select()
  $('shareResult').textContent='Copy the selected link manually.'
 }
}
})()
