;(() => {
 const cfg=window.snowWatchConfig
 if(!cfg?.url)return
 const dialog=$('rider'),join=$('join'),tabs=[...$('tabs').children]
 const areaNames=Object.fromEntries(seed.map(([name,id])=>[id,name]))
 const banner=document.createElement('div')
 banner.id='access'
 banner.innerHTML='<button>Free rider sign-in</button> Unlock forecasts, map and weather. Depths and avalanche links stay open.'
 $('tabs').after(banner)
 let member=false,account=null,client,pendingTab,epoch=0,userId
 const panel=document.createElement('dialog')
 panel.id='fieldPanel'
 panel.setAttribute('aria-labelledby','fieldTitle')
 document.body.append(panel)
 let generation=0
 function clearNotes(){generation++;panel.replaceChildren()}
 panel.addEventListener('close',()=>{if(!panel.open)clearNotes()})
 async function jpeg(file){
   if(!file.type.startsWith('image/')||file.size>20000000)throw Error()
   const im=await createImageBitmap(file)
   try{
     const canvas=document.createElement('canvas')
     for(const width of [1280,960,640]){
       const k=Math.min(1,width/Math.max(im.width,im.height))
       canvas.width=Math.max(1,Math.round(im.width*k))
       canvas.height=Math.max(1,Math.round(im.height*k))
       canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height)
       const data=canvas.toDataURL('image/jpeg',.76).split(',')[1]
       if(data.length<=300000)return data
     }
     throw Error()
   }finally{im.close()}
 }
 $('cards').addEventListener('click',e=>{
   const btn=e.target.closest('[data-notes],[data-view]')
   if(!btn)return
   if(!member)return join.click()
   const viewing=btn.hasAttribute("data-view")
   const site=Number(btn.dataset.view||btn.dataset.notes)
   if(!areaNames[site])return
   const token=++generation
   const current=()=>token===generation&&panel.open&&member
   const request=(act,args={})=>rpc('area_notes',{site,act,...args})
   panel.innerHTML=`<button type="button" style="float:right">Close</button><h2 id="fieldTitle"></h2>
   <p>Only registered riders can see these reports. Post only for <b></b>. Your name stays hidden.</p>
   <form><label>What did you ride today?<textarea rows="3" maxlength="700" placeholder="Snow depth, elevation, date and conditions"></textarea></label>
   <label>Up to 3 photos • 20 MB each<input type="file" multiple accept="image/*"></label>
   <div class="shots"></div><small>Share only photos you have permission to post. Avoid personal details and precise locations.</small>
   <button type="submit"></button></form><div role="status"></div>
   <h3>Latest rider reports</h3><small>Unverified observations • Check the avalanche forecast before riding.</small>
   <section></section>`
   const q=s=>panel.querySelector(s),form=q('form'),file=q('input'),send=q('[type=submit]'),status=q('[role=status]'),list=q('section'),preview=q('.shots'),body=q('textarea')
   q('button').onclick=()=>panel.close()
   q('h2').textContent=q('b').textContent=areaNames[site]
   send.textContent='Post to '+areaNames[site]
   if(viewing){
       q('p').textContent='Reports and photos shared by registered riders.'
       form.remove()
   }else{
       q('h3').remove()
       panel.querySelector(':scope > small').remove()
       list.remove()
   }
   panel.showModal()
   let pics=[],batch=0,revision=0
   function show(box,images,report){
     box.replaceChildren()
     for(const data of images){
       const img=document.createElement('img')
       img.src='data:image/jpeg;base64,'+data
       img.alt=areaNames[site]+' rider photo'
       const zoom=document.createElement('button')
       zoom.type='button'
       zoom.onclick=()=>zoom.classList.toggle('wide')
       zoom.append(img);box.append(zoom)
         if(report?.admin){
           const del=document.createElement('button')
           del.type='button';del.textContent='Delete photo'
           del.onclick=()=>removePart(report,report.total===1&&!report.body?'remove':'clear_pic',data)
           zoom.after(del)
         }
     }
   }
   file.onchange=async()=>{
     const files=Array.from(file.files),n=++batch
     pics=[];preview.replaceChildren();send.disabled=true
     status.textContent='Preparing photos…'
     try{
       if(files.length>3)throw Error()
       const ready=[]
       for(const f of files)ready.push(await jpeg(f))
       if(!current()||batch!==n)return
       pics=ready;show(preview,pics);status.textContent=''
     }catch{
       if(batch===n){file.value='';status.textContent='Choose up to three supported photos under 20 MB each. Try JPEG or PNG.'}
     }finally{if(batch===n)send.disabled=false}
   }
   async function removePart(r,act,msg){
       if(!current()||!confirm('Delete this '+(msg?'photo':'comment')+' from '+areaNames[site]+'?'))return
       try{
         if(!await request(act,{note:r.id,msg}))throw Error()
         updateActivity();if(current())refresh()
       }catch{if(current())alert('Unable to delete. Reopen the report and retry.')}
     }
     async function refresh(){
     const seq=++revision
     list.textContent='Loading reports…'
     try{
       const items=await request('list')
       if(!current()||seq!==revision)return
       list.textContent=items.length?'':'No reports yet for '+areaNames[site]+'.'
       for(const r of items){
         if(r.area!==site)continue
         const post=document.createElement('article')
         const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;post.append(el);return el}
         add('b',(r.mine?'You':'Rider')+' • '+new Date(r.posted).toLocaleString('en-US',{timeZone:'America/Denver',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})+' MT')
         if(r.body)add('p',r.body)
         if(r.total){
           const load=add('button','View photos ('+r.total+')'),box=add('div','')
           box.className='shots'
           load.onclick=async()=>{
             load.disabled=true
             try{const photos=await request('photos',{note:r.id});if(current()){show(box,photos,r);load.remove()}}
             catch{load.disabled=false;load.textContent='Retry photos'}
           }
         }
         if(r.admin&&r.body&&r.total)add('button','Delete comment').onclick=()=>removePart(r,'clear_text','')
         if(r.mine||r.admin)add('button','Delete report').onclick=async()=>{
           if(!confirm('Delete this report and its photos from '+areaNames[site]+'?'))return
           try{if(!await request('remove',{note:r.id}))throw Error();updateActivity();if(current())refresh()}catch{if(current())alert('Unable to delete. Please retry.')}
         }
         list.append(post)
       }
     }catch{if(current()&&seq===revision)list.textContent='Reports unavailable. Reconnect and reopen this area.'}
   }
   form.onsubmit=async event=>{
     event.preventDefault()
     if(send.disabled||!current())return
     const msg=body.value.trim()
     if(!msg&&!pics.length){status.textContent='Add a comment or photo first.';return}
     send.disabled=file.disabled=body.disabled=true
     status.textContent='Posting…'
     try{
       await request('add',{msg,pics});updateActivity()
       if(!current())return
       form.reset();pics=[];preview.replaceChildren()
       status.textContent='Posted to '+areaNames[site]+'. Use VIEW reports & photos on the card to see it.'
     }catch(err){status.textContent=err.message==='Daily limit'?'Daily limit of 10 posts reached.':'Could not confirm the post. Check your connection and reports before retrying.'}
     finally{send.disabled=file.disabled=body.disabled=false}
   }
   if(viewing)refresh()
 })



 let activity={},poll=0
 function paintActivity(){
   for(const btn of document.querySelectorAll('#cards [data-view]')){
     const a=activity[btn.dataset.view]
     let tag=btn.querySelector('.recent')
     if(!a){tag?.remove();btn.setAttribute('aria-label','View reports and photos for '+areaNames[btn.dataset.view]);continue}
     const age=Math.max(0,Math.floor((Date.now()-Date.parse(a.latest))/60000))
     const text='Last 24h · '+a.reports+' report'+(a.reports===1?'':'s')+' · '+a.photos+' photo'+(a.photos===1?'':'s')+' · '+(age<1?'just now':age<60?age+'m ago':Math.floor(age/60)+'h ago')
     if(!tag){tag=document.createElement('span');tag.className='recent';btn.append(tag)}
     if(tag.textContent!==text)tag.textContent=text
     btn.setAttribute('aria-label','View reports and photos for '+areaNames[btn.dataset.view]+'. '+text)
   }
 }
 async function updateActivity(){
   const seq=++poll
   if(!member){activity={};paintActivity();return}
   if(document.hidden)return
   try{
     const data=await rpc('area_activity',{})
     if(member&&seq===poll){activity=data||{};paintActivity()}
   }catch{if(seq===poll){activity={};paintActivity()}}
 }
 new MutationObserver(paintActivity).observe($('cards'),{childList:true})
 setInterval(updateActivity,60000)
 document.addEventListener('visibilitychange',updateActivity)
 window.addEventListener('online',updateActivity)
 function access(value){
   if(!value&&panel.open){clearNotes();panel.close()}
   member=value;updateActivity()
   document.body.classList.toggle('preview',!value)
   banner.hidden=value
   join.hidden=false
   join.textContent=value?'My rider profile':'Sign in / Register free'
   if(!value && [1,3].includes(+document.body.dataset.tab))tabs[0].click()
 }
 access(false)
 function open(title,html){
   dialog.innerHTML='<button type="button" id="closeMember" style="float:right">Close</button><h2 id="regTitle">'+title+'</h2>'+html+'<p role="status"></p>'
   $('closeMember').onclick=()=>dialog.close()
   if(!dialog.open)dialog.showModal()
   dialog.scrollTop=0
 }
 dialog.onclose=()=>{pendingTab=undefined;dialog.replaceChildren()}
 function run(task){
   return async e=>{
     e.preventDefault()
     const btn=e.submitter||e.currentTarget, msg=dialog.querySelector('[role=status]')
     btn.disabled=true
     let done=true
     msg.textContent='One moment…'
     try{done=await task();if(done!==false)msg.textContent=''}catch(err){
       msg.textContent=err.status===429?'Too many requests. Wait a few minutes before retrying.':'Could not complete this step. Check your connection and details, then try again.'
     }finally{btn.disabled=false}
   }
 }
 async function result(request){
   const {data,error}=await request
   if(error)throw error
   return data
 }
 const rpc=(name,args)=>result(client.rpc(name,args))
 const rules=`<details><summary>Terms &amp; privacy</summary>
 <p>Free personal use. Snow measurements and estimates can differ from conditions on your route. Check the current avalanche bulletin before riding.</p>
 <p>FrankD uses your details to manage your account and understand Utah riding interests. Supabase stores accounts and usage. Google Sheets logs an installation ID and time. We count sharing activity, referral visits, device categories and area selections. Sponsors receive aggregate statistics only. Promotional email and texts require separate permission. Change your choices or delete your account in your profile. For older registration records or questions contact <a href="mailto:redrockengr@gmail.com">redrockengr@gmail.com</a>.</p></details>`
 function signIn(){
   open('Free rider access',`<p>New or returning rider? Use your original email to bring over an existing registration.</p>
   <form id="emailForm"><label>Email<input type="email" name="email" autocomplete="email" required maxlength="150"></label>
   <button type="submit">Email my sign-in code</button></form>`+rules)
   $('emailForm').onsubmit=run(async()=>{
     const email=$('emailForm').elements.email.value.trim()
     await result(client.auth.signInWithOtp({email}))
     if(!dialog.open)return
     open('Check your email',`<p>Enter the eight-digit code sent to <b id="recipient"></b>.</p>
     <form id="verify"><label>Sign-in code<input name="otp" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" required></label>
     <button type="submit">Verify email</button></form><button id="retryEmail">Change email or request another code</button>`)
     $('recipient').textContent=email
     $('retryEmail').onclick=signIn
     $('verify').onsubmit=run(async()=>{
       const token=$('verify').elements.otp.value
       try{await result(client.auth.verifyOtp({email,token,type:'email'}))}
       catch{dialog.querySelector('[role=status]').textContent='Code expired or incorrect. Try again or request another code.';return false}
     })
   })
 }
 const input=(k,label,attrs='maxlength="60"')=>'<label>'+label+'<input name="'+k+'" '+attrs+'></label>'
 const select=(k,label,options,required=false)=>'<label>'+label+'<select name="'+k+'" '+(required?'required':'')+'><option value="">Choose…</option>'+options.map(o=>Array.isArray(o)?'<option value="'+o[0]+'">'+o[1]+'</option>':'<option>'+o+'</option>').join('')+'</select></label>'
 const check=(k,label,required=false)=>'<label><input type="checkbox" name="'+k+'" '+(required?'required':'')+'> '+label+'</label>'
 function profile(){
   const saved=account.profile||account.previous||{}
   open(member?'My rider profile':'Complete free registration',`
   <p id="identity"></p>
   <button id="logout">Sign out</button> ${account.owner?'<button id="stats">Owner dashboard</button>':''}
   <form id="profile">
   ${input('first','First name','required maxlength="60" autocomplete="given-name"')}
   ${input('last','Last name','required maxlength="60" autocomplete="family-name"')}
   ${input('cell','Cell number','type="tel" required autocomplete="tel" maxlength="24"')}
   ${input('zip','Home ZIP code','required pattern="[0-9]{5}" inputmode="numeric" maxlength="5" autocomplete="postal-code"')}
   ${select('area','Primary riding area',Object.entries(areaNames).sort((a,b)=>a[1].localeCompare(b[1])),true)}
   ${select('make','Sled manufacturer',['Arctic Cat','Polaris','Ski-Doo','Yamaha','Lynx','Other','Rental / no sled'],true)}
   <details><summary>My sled · optional</summary>
   ${input('model','Model')}${input('year','Model year','type="number" min="1950" max="2030"')}
   ${input('engine','Engine displacement (cc)','type="number" min="1" max="4000"')}
   ${input('configuration','Engine configuration')}${input('track','Track length (inches)')}${input('lug','Lug height (inches)')}
   ${input('mods','Modifications')}${input('count','Number of sleds','type="number" min="0" max="99"')}</details>
   <details><summary>My riding · optional</summary>
   ${select('age','Adult age range',['18–24','25–34','35–44','45–54','55–64','65+'])}
   ${select('style','Riding style',['Boondocking','Hill climbing','Trail','Mixed'])}
   ${input('experience','Years riding')}${input('days','Ride days per season')}${input('favorites','Other favorite areas')}
   ${input('spend','Annual sled spending ($)')}${input('purchase','Next planned sled purchase')}${input('interests','Gear or parts of interest')}</details>
   ${rules}${check('terms','I agree to the terms and privacy notice.',true)}
   ${check('promoEmail','Email me SnowWatch promotions.')}
   ${check('promoSms','Text me SnowWatch promotions. Message and data rates may apply.')}
   <button type="submit">${member?'Save changes':'Activate free account'}</button></form>
   <details><summary>Account removal</summary><p>Erase this account, profile and visit history. Older Google Sheet records require a separate removal request.</p><button id="erase">Delete account</button></details>`)
   $('identity').textContent=account.email
   const form=$('profile')
   for(const field of form.elements){
     if(!field.name)continue
     if(field.type==='checkbox')field.checked=saved[field.name]===true
     else field.value=saved[field.name]??''
   }
   form.onsubmit=run(async()=>{
     const p=Object.fromEntries(new FormData(form))
     for(const k of ['terms','promoEmail','promoSms'])p[k]=form.elements[k].checked
     if(!p.first.trim()||!p.last.trim()||!/^\+?[0-9 ().-]+$/.test(p.cell)||!/^\d{10,15}$/.test(p.cell.replace(/\D/g,''))){
       dialog.querySelector('[role=status]').textContent='Enter both names and a cell number with 10 to 15 digits.';return false
     }
     const response=await rpc('rider_account',{action:'save',p})
     if(!account.profile)window.swGrowth?.joined()
     account.profile=response.profile
     unlock()
   })
   $('logout').onclick=run(logout)
   $('erase').onclick=run(async()=>{
     if(!confirm('Permanently delete your SnowWatch account?'))return
     await rpc('rider_account',{action:'delete'})
     await logout()
   })
   if(account.owner)$('stats').onclick=run(report)
 }
 async function logout(){
   await result(client.auth.signOut({scope:'local'}))
   dialog.close()
 }
 async function report(){
   const r=await rpc('owner_report')
   const growth=window.swGrowth?await rpc('growth_report').then(window.swGrowth.report).catch(()=>'<p>Sharing stats unavailable</p>'):''
   function bars(data){
     const rows=Object.entries(data||{}).sort((a,b)=>b[1]-a[1])
     return rows.map(([key,n])=>'<div class="metric"><span>'+(areaNames[key]||key)+'</span><b>'+n+'</b><i style="width:'+100*n/rows[0][1]+'%"></i></div>').join('')||'<p>No activity yet.</p>'
   }
   function chart(i){
     const max=Math.max(1,...r.growth.map(row=>row[i]))
     return '<div class="trend">'+r.growth.map(row=>'<i title="'+row[0]+' · '+row[i]+'" style="height:'+row[i]*100/max+'%"></i>').join('')+'</div><small>'+r.growth[0][0]+' – '+r.through+' · peak '+max+'/day</small>'
   }
   open('Owner dashboard',`<p>Through ${r.through} · Utah time</p><h3>${r.members} verified riders · ${r.installs} estimated installs</h3>
   <table><thead><tr><th>Days</th><th>Installs</th><th>New</th><th>Active</th><th>Sessions</th></tr></thead><tbody>
   ${r.windows.map(w=>'<tr>'+[w.days,w.installs,w.new,w.active,w.sessions].map(n=>'<td>'+n+'</td>').join('')+'</tr>').join('')}</tbody></table>
   ${growth}<h3>New riders · 30 days</h3>${chart(1)}<h3>Install signals · 30 days</h3>${chart(2)}
   <h3>Riders by area selected · 30 days</h3>${bars(r.areas)}
   <h3>Riders by device · 30 days</h3>${bars(r.devices)}
   <p>Each rider can select multiple areas or devices. Installs count distinct installation IDs, including first detected launches. Reinstalls may count again.</p><button id="backAccount">My profile</button>`)
   $('backAccount').onclick=profile
 }
 let session,last=0
 const platform=/Android/i.test(navigator.userAgent)?'Android':/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'Apple mobile':'Desktop / other'
 function visit(area_id=0){
   if(!member||document.hidden||!navigator.onLine)return
   const now=Date.now()
   if(now-last>=1800000||!session)session=crypto.randomUUID()
   last=now
   rpc('rider_visit',{sid:session,device:platform,area_id}).catch(()=>{})
 }
 function unlock(){
   access(true)
   visit()
   const target=pendingTab
   if(dialog.open)dialog.close()
   if(target)tabs[target].click()
 }
 async function load(s){
   const n=++epoch
   account=null;access(false);userId=s?.user.id;session=null
   if(!s){if(dialog.open&&!$('emailForm')&&!$('verify'))dialog.close();return}
   try{
     let submission
     try{submission=localStorage.getItem('rider:regID')}catch{}
     const info=await rpc('rider_account',{p:{submission}})
     if(n!==epoch)return
     account={...info,email:s.user.email}
     if(info.profile)unlock()
     else if(dialog.open)profile()
   }catch{
     if(n===epoch&&dialog.open)open('Connection needed','<p>Reconnect and select sign in to retry. Depths and avalanche links remain open.</p>')
   }
 }
 join.onclick=banner.firstElementChild.onclick=()=> {
   if(account)return profile()
   if(!client)return open('Sign-in unavailable','<p>Refresh to retry.</p>')
   signIn()
   if(userId)client.auth.getSession().then(({data})=>load(data.session))
 }
 for(const i of [1,3])tabs[i].addEventListener('click',e=>{
   if(!member){e.stopImmediatePropagation();pendingTab=i;join.click()}
 },true)
 for(const t of tabs)t.addEventListener('click',()=>visit())
 for(const id of ['mapArea','jumpArea'])$(id).addEventListener('change',e=>{
   const v=e.target.value
   if(v!==''&&seed[v])visit(seed[v][1])
 },true)
 $('pins').addEventListener('click',e=>{
   const pin=e.target.closest('.pin')
   const idx=pin?.getAttribute('onclick')?.match(/focusSite\((\d+)\)/)?.[1]
   if(seed[idx])visit(seed[idx][1])
 },true)
 $('cards').addEventListener('click',e=>{
   const card=e.target.closest('article')
   if(card)visit(Number(card.id.split('-')[1]))
 })
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)visit()})
 window.addEventListener('online',()=>{if(member)visit();else if(userId)client.auth.getSession().then(({data})=>load(data.session))})
 client=window.supabase.createClient(cfg.url,cfg.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}})
 window.swGrowth?.connect(rpc)
 client.auth.onAuthStateChange((event,s)=>{
   if(event==='INITIAL_SESSION'||event==='SIGNED_OUT'||s?.user.id!==userId||(!account&&event==='SIGNED_IN'))setTimeout(()=>load(s),0)
 })
})()
