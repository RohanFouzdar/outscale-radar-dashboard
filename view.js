import {team} from './admin.js'
export function dashboard(initial,rpc,exit,mount,invite){
let feed=initial

const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s))
const  tabs=all('nav button'), rows=[], q=$('input'), sort=$('#sort'),scope=$('#scope')
const fmt=n=>n.toLocaleString('en-IN'), sum=r=>r.reduce((a,b)=>a+b.n,0)
const roll=(pairs)=>{
 const map=new Map()
 for(const [key,n] of pairs)map.set(key,(map.get(key)||0)+n)
 return [...map].sort((a,b)=>b[1]-a[1])
}
const node=(el,tag,text)=>{let n=document.createElement(tag);n.textContent=text;el.append(n);return n}
let tab,filter=null
function panel(title,note,values,test){
 const box=node($('.charts'),'div','')
 box.className='panel'
 node(box,'h2',title);node(box,'small',note)
 let max=Math.max(...values.map(x=>x[1]),1)
 for(const [name,n] of values){
  let b=node(box,'button','');b.className='row'
  node(b,'span',name);node(node(b,'i',''),'em','').style.width=(100*n/max)+'%'
  node(b,'b',fmt(n));b.onclick=()=>{reset();filter={name,match:r=>test(r,name)};render();$('#title').scrollIntoView({block:'start'})}
 }
}
function reset(){lane="All";limit=30;q.value='';filter=null;scope.selectedIndex=0}
const routes=['Overview','Predictive','Partners','Markets','Watchlist','Pipeline']
const stages=['Relevant','Irrelevant','Already purchased','Unable to contact','Contacted','Meeting scheduled','Proposal submitted','Won','Lost']
const stageOf=h=>h?.reason?.match(/^\[Radar:([^\]]+)\]/)?.[1]||({accepted:'Relevant',deferred:'Deferred',wrong_buyer:'Irrelevant',won:'Won',lost:'Lost'}[h?.stage])
const active=t=>Date.parse(t.close)>Date.now()
const recent=e=>Date.parse(e.date+'T00:00:00+05:30')>=Date.now()-7*86400000
const marketTab=()=>routes.includes(tab)
let lane='All',limit=30
function coveragePanel(items){
 const section=node($('.charts'),'section','');section.className='audit'
 const sources=Object.entries(feed.coverage||{}).sort()
 const boards=Object.keys(feed.boards).length
 const available=boards+sources.filter(([,n])=>typeof n==='number').length
 node(section,'h2','Source health')
 node(section,'small',available+' of '+(boards+sources.length)+' automated inputs available · '+boards+' employer boards. Searches can share a publisher.')
 const table=node(section,'table','')
 const head=node(table,'tr','')
 for(const h of ['Source or search','Status','Schedule'])node(head,'th',h)
 function source(name,state,frequency){
   const tr=node(table,'tr','')
   for(const v of [name,state,frequency])node(tr,'td',v)
 }
 source('Hiring boards',boards+' available','6 hours')
 for(const [name,count] of sources){
   source(name,typeof count==='number'?feed.cached?.includes(name)?'Daily snapshot':'Available':'Unavailable',
         ['Office expansion','Coworking expansion','Mint','ET Realty','Business Standard'].includes(name)?'6 hours':'Daily')
 }
 source('Tender register',feed.tender_review_by<=todayIST()?'Expired':'Checked '+feed.checked,'Manual')
 source('Project register','Curated','Manual')
 const section2=node($('.charts'),'section','');section2.className='audit'
 const labels=feed.signals||[...new Set(items.flatMap(t=>t.events.map(e=>e.signal)))]
 const totals=labels.map(name=>[name,items.filter(t=>t.events.some(e=>e.signal===name)).length]).sort((a,b)=>b[1]-a[1])
 node(section2,'h2',totals.filter(([,n])=>n).length+' of '+totals.length+' signal types represented')
 node(section2,'small','Visible open records by event type. Zero means no visible match. Check source availability separately.')
 const table2=node(section2,'table','')
 for(const [name,n] of totals){
   const tr=node(table2,'tr','')
   const b=node(node(tr,'td',''),'button',name)
   b.disabled=!n
   b.onclick=()=>{reset();filter={name,match:t=>t.events.some(e=>e.signal===name)};render();$('#title').scrollIntoView()}
   node(tr,'td',n)
 }
}
function outcomePanel(){
 const section=node($('.charts'),'section','');section.className='audit'
 node(section,'h2','90-day outcomes')
 const b=node(section,'button','Load closed and open results')
 const note=node(section,'small','Includes records that have left the live queue.')
 b.onclick=async()=>{
   b.disabled=true;note.textContent='Checking availability…'
   let data
   try{data=await rpc('radar_performance',{space:feed.workspace})}
   catch{note.textContent='Historical reporting is unavailable. The active cohort above is still accessible.';b.disabled=false;return}
   b.remove()
   note.textContent=(data.team?'Team activity':'My activity')+' · One record per reviewed project. Meetings and proposals count only when logged.'
   if(!data.rows.length){node(section,'p','No recorded outcomes in the last 90 days.');return}
   const groups=data.rows.filter(r=>r.dimension==='signals')
   const total=k=>groups.reduce((n,row)=>n+Number(row[k]),0)
   const rate=(a,b)=>b?Math.round(100*a/b)+'%':'—'
   node(section,'p','Explicit relevance · '+rate(total('relevant'),total('relevant')+total('irrelevant'))+
        '   /   Meetings per contacted project · '+rate(total('meetings'),total('contacted'))+
        '   /   Won · '+total('won')+'   /   Lost · '+total('lost'))
   const select=node(section,'select','')
   select.setAttribute('aria-label','Historical breakdown')
   for(const [k,v] of Object.entries({signals:'Primary signal',industry:'Industry',city:'Location',band:'Score band'}))node(select,'option',v).value=k
   const table=node(section,'table','')
   function draw(){
     table.replaceChildren()
     const head=node(table,'tr','')
     for(const name of ['Group','Reviewed','Relevant','Irrelevant','Contacted','Meetings','Proposals','Won','Lost'])node(head,'th',name)
     for(const r of data.rows.filter(r=>r.dimension===select.value)){
       const row=node(table,'tr','')
       for(const key of ['label','reviewed','relevant','irrelevant','contacted','meetings','proposals','won','lost'])node(row,'td',r[key])
     }
   }
   select.onchange=draw;draw()
 }
}
const approvalTag='[Radar:Sales Ready] '
function proofOf(h){
 if(h?.stage!=='accepted'||!h.reason.startsWith(approvalTag))return null
 try{return JSON.parse(h.reason.slice(approvalTag.length))}catch{return null}
}
function ready(t){
 if(!t.mine||!t.review?.eligible||!active(t)||feed.role==='viewer')return false
 const last=t.history.find(h=>proofOf(h)||h.stage==='deferred'||stageOf(h)==='Review reopened')
 const proof=proofOf(last)
 return !!proof&&proof.revision===t.review.revision&&Date.now()<Date.parse(last.logged)+7*86400000
}
function showReview(box,t){
 const review=t.review
 if(!review)return
 const pane=node(box,'section','');pane.className='checklist'
 node(pane,'h3',ready(t)?'Sales Ready · reviewer confirmed':review.label)
 const specs=t.requirements
 if(specs){
   const fields=[['Delivery',specs.days?.length?specs.days.join(' / ')+' days':null],['BIS',specs.bis?.join(', ')],
     ['Back',specs.back?.join(', ')],['Upholstery',specs.fabric?.join(', ')],['Experience',specs.experience_years?specs.experience_years+' years':null],
     ['Bidder turnover',specs.min_bidder_turnover?'₹'+fmt(specs.min_bidder_turnover):null],
     ['OEM turnover',specs.oem_turnover?'₹'+fmt(specs.oem_turnover):null]]
   node(pane,'small',fields.filter(([,v])=>v).map(([k,v])=>k+' · '+v).join('   /   '))
   node(pane,'small','Listing matched '+t.listing_checked+' · Check the current GeM document before bidding.')
 }
 if(t.website)link(pane,'Company reference',t.website)
 if(!review.eligible){node(pane,'p','Hold for additional evidence. This record cannot be marked Sales Ready.');return}
 if(feed.role==='viewer')return
 if(!t.mine){node(pane,'small','Only the assigned reviewer can confirm readiness.');return}
 if(ready(t)){
   node(pane,'small','Valid for up to seven days while the evidence and opportunity remain current.')
   action(pane,'Reopen review',()=>sync('outcome',t,{stage:'deferred',request_id:crypto.randomUUID(),reason:'[Radar:Review reopened] Recheck before proceeding'}))
   return
 }
 const form=node(pane,'form','')
 node(form,'small','Confirm each point from current evidence. No messages will be sent.')
 const checks=[['need','Open seating requirement and buying window confirmed'],['access','Purchasing authority and submission route verified'],['fit','Product, quantity, delivery and supplier eligibility checked'],['permitted','Account exclusions and contact permissions checked']]
 if(t.kind==='Direct'&&!t.chair_only)checks.push(['bundle','Full bundle feasible or a separate chair lot is permitted'])
 for(const [name,label] of checks){
   const wrap=node(form,'label',''),check=node(wrap,'input','')
   check.type='checkbox';check.name=name;check.required=true
   node(wrap,'span',label)
 }
 const source=node(form,'input','');source.type='url';source.required=true;source.maxLength=190
 source.placeholder='Evidence URL · https://';source.setAttribute('aria-label','Qualification source')
 if(t.kind==='Direct')source.value=t.document
 const note=node(form,'textarea','');note.required=true;note.minLength=12;note.maxLength=130
 note.placeholder='Confirmed need, buyer function and next step. Omit personal information.'
 note.setAttribute('aria-label','Qualification evidence')
 const message=node(form,'small','');message.setAttribute('role','status')
 node(form,'button','Confirm Sales Ready')
 const id=crypto.randomUUID()
 form.onsubmit=e=>{
   e.preventDefault()
   if(!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}([/?#]\S*)?$/i.test(source.value)||note.value.trim().length<12){
     message.textContent='Enter a public HTTPS reference and at least 12 characters of evidence.';return
   }
   const data={revision:review.revision,source:source.value,note:note.value.trim()}
   for(const [name] of checks)data[name]=form.elements.namedItem(name).checked
   const reason=approvalTag+JSON.stringify(data)
   if(reason.length>500){message.textContent='Shorten the note or source URL.';return}
   sync('outcome',t,{request_id:id,stage:'accepted',reason})
 }
}
function showOutcome(box,h){
 const proof=proofOf(h)
 const text=proof?proof.note:h.reason.replace(/^\[Radar:[^\]]+\] /,'')
 const line=node(box,'p',local(h.logged)+' · '+(stageOf(h)||h.stage)+' · '+text+' ')
 if(proof)link(line,'Review evidence',proof.source)
}

function intelligence(metric){
 const partners=tab==='Partners',markets=tab==='Markets',pipeline=tab==='Pipeline'
 const allItems=feed.tenders.filter(active)
 const research=allItems.filter(t=>t.kind!=='Partner')
 const directory=allItems.filter(t=>t.kind==='Partner')
 const matches=t=>research.filter(r=>r.partner===t.buyer)
 const stage=t=>proofOf(t.history[0])?(ready(t)?'Sales Ready':'Recheck'):stageOf(t.history[0])||(t.mine?'Assigned':'Open')
 const reviewed=t=>t.history.length>0
 const met=t=>t.history.some(h=>stageOf(h)==='Meeting scheduled')
 const contacted=t=>met(t)||t.history.some(h=>['Contacted','Proposal submitted','Won'].includes(stageOf(h)))
 const tracked=t=>t.saved
 const items=partners?directory:tab==='Predictive'?research.filter(t=>t.kind==='Predictive'):
    tab==='Watchlist'?allItems.filter(tracked):pipeline?allItems.filter(t=>t.mine):research
 const count=test=>items.filter(test).length
 const locations=t=>t.directory?Object.keys(t.directory.locations):[t.city]
 const signals=t=>t.events.map(e=>e.signal)
 const group=(name,note,keys,ordered=false)=>{
   const data=roll(items.flatMap(t=>keys(t).map(key=>[key,1])))
   if(ordered)data.sort((a,b)=>b[0].localeCompare(a[0]))
   panel(name,note,data.slice(0,5),(t,k)=>keys(t).includes(k))
 }
 const checked=feed.market_checked
 const failures=Object.entries(feed.coverage||{}).filter(([,v])=>typeof v!=='number').map(([k])=>k)
 const warning=!checked?'Market feed unavailable. ':failures.length?'Missing coverage · '+failures.join(', ')+'. ':''
 const headline=$('#finding')
 const valuation=items.reduce((n,t)=>n+(t.chair_only?t.units:0),0)
 if(partners){
   metric('Operators',items.length,'Distinct directory names')
   metric('Same city',count(t=>Object.keys(t.directory.matches||{}).length>0),'Second listing matches')
   metric('Project signals',count(t=>matches(t).length),'Candidate matches')
   metric('Source checked',count(t=>t.directory.verified||t.directory.listing),count(t=>t.directory.verified)+' first-party records')
   headline.textContent='Review the second listing before treating two similar names as the same operator. A directory entry alone indicates no purchase intent.'
   group('Operator footprint','Brands by metro · a brand can appear in several cities',locations)
   group('Partner segments','Select a segment to inspect its evidence',t=>[t.industry])
 }else if(pipeline){
   metric('Assigned',items.length,'My open records')
   metric('Contacted',count(contacted),'Including meetings')
   metric('Meetings',count(met),'Explicitly scheduled')
   metric('Meeting rate',count(contacted)?Math.round(100*count(met)/count(contacted))+'%':'—','Of contacted records')
   headline.textContent='Your active assignments. Record an outcome to update the next step. Terminal outcomes close the record for everyone.'
   group('Current stage','Your latest recorded outcome',t=>[stage(t)])
   group('Review by score','Open assignments by priority',t=>[t.band])
 }else{
   metric('Signals',items.length,'Active research records')
   metric('Last 7 days',count(t=>t.events.some(recent)),'Recent evidence')
   metric('Sales Ready',count(ready),'My confirmed records')
   metric('Listed value',valuation?'₹'+(valuation*8000/100000).toLocaleString('en-IN',{maximumFractionDigits:1})+'L':'—','Chair-only units × ₹8,000')
   headline.textContent=markets?'Explore where signals cluster. One opportunity can have multiple evidence types.':
     'Review '+count(t=>t.kind==='Direct')+' open tenders and '+count(t=>t.kind==='Predictive')+' early signals. Estimated value excludes mixed lots and unconfirmed capacity.'
   if(markets){
     group('Industry mix','Classification from available evidence',t=>[t.industry])
     group('Signal timeline','Latest five publication dates · IST',t=>[...new Set(t.events.map(e=>e.date))],true)
   }else{
     group('Market concentration','Top locations · select to filter',locations)
     group('Signals by type','Top triggers · select to filter',signals)
   }
 }
 if(markets||pipeline){
   const audit=node($('.charts'),'section','');audit.className='audit'
   node(audit,'h2','Active cohort performance')
   const dimension=node(audit,'select','')
   dimension.setAttribute('aria-label','Performance breakdown')
   for(const label of ['Signal','Industry','Location','Score band'])node(dimension,'option',label)
   const table=node(audit,'table','')
   function breakdown(){
     table.replaceChildren()
     const keys=[signals,t=>[t.industry],locations,t=>[t.band]][dimension.selectedIndex]
     const head=node(table,'tr','')
     for(const name of [dimension.value,'Open','Reviewed','Contacted','Meetings','Meeting rate'])node(head,'th',name)
     for(const [name,num] of roll(items.flatMap(t=>keys(t).map(k=>[k,1])))){
       const group=items.filter(t=>keys(t).includes(name))
       const calls=group.filter(contacted).length,meetings=group.filter(met).length
       const row=node(table,'tr','')
       for(const v of [name,num,group.filter(reviewed).length,calls,meetings,calls?Math.round(100*meetings/calls)+'%':'—'])node(row,'td',v)
     }
   }
   dimension.onchange=breakdown;breakdown()
   node(audit,'small','Your recorded activity on visible, open records only. Closed outcomes leave the active cohort.')
 }
 if(markets)coveragePanel(items)
 if(pipeline&&feed.performance)outcomePanel()
 if(!items.length)headline.textContent=partners?'No corroborated partner listings in this snapshot.':
   pipeline?'Claim a record to start tracking your pipeline.':tab==='Watchlist'?'Save an opportunity to monitor its evidence here.':'No open research records in this view.'
 $('#notice').textContent=warning+(feed.tender_review_by<=todayIST()?'Tender source review expired. ':'')+
   (partners?'Directory checks · '+(checked||'pending'): 'Research priority is a heuristic. Verify the buyer, buying window and need before outreach.')
 $('#title').textContent=partners?'Channel directory':pipeline?'My pipeline':tab==='Watchlist'?'Saved records':'Opportunity register'
 const choices=partners?{'Same city':t=>Object.keys(t.directory.matches||{}).length,'With signals':t=>matches(t).length,'Official source':t=>t.directory.verified,'Listing checked':t=>t.directory.listing,'Needs checks':t=>!t.directory.verified&&!t.directory.listing}:
   pipeline?Object.fromEntries([...new Set(items.map(stage))].map(s=>[s,t=>stage(t)===s])):
   {'Direct':t=>t.kind==='Direct','Predictive':t=>t.kind==='Predictive','High priority':t=>t.score>=70,'Low priority':t=>t.band==='Low','Reviewed':reviewed}
 if(!partners){
   choices['Sales Ready']=ready
   choices['Check BIS fit']=t=>t.review?.label==='Check BIS fit'
   choices['Mixed lot']=t=>t.review?.label==='Mixed lot'
   choices['Context only']=t=>t.review&&!t.review.eligible
 }
 const lanes={...(tab==='Overview'?{'Priority queue':t=>t.score>=30}:{}),'All':()=>true,...choices,'Saved':tracked,'Mine':t=>t.mine}
 if(!Object.hasOwn(lanes,lane))lane='All'
 const bar=$('#pipeline');bar.replaceChildren()
 for(const [label,test] of Object.entries(lanes)){
   if(!count(test)&&label!=='All'&&label!=='Sales Ready'&&label!==lane)continue
   const b=node(bar,'button',label+' · '+count(test))
   b.setAttribute('aria-pressed',lane===label)
   b.onclick=()=>{lane=label;limit=30;render()}
 }
 const term=q.value.toLowerCase().trim()
 const visible=items.filter(t=>(lanes[lane](t)||(lane==='Priority queue'&&term))&&(!filter||filter.match(t))&&
   [t.buyer,t.city,t.bid,t.industry,t.role,t.review?.label,stage(t),...signals(t)].join(' ').toLowerCase().includes(term))
 const latest=t=>t.events.map(e=>e.date).sort().at(-1)||''
 visible.sort((a,b)=>sort.value==='Name A–Z'?a.buyer.localeCompare(b.buyer):
    sort.value==='Latest evidence'?latest(b).localeCompare(latest(a)):
    partners?matches(b).length-matches(a).length||Object.keys(b.directory.locations).length-Object.keys(a.directory.locations).length:
    b.score-a.score||latest(b).localeCompare(latest(a)))
 const records=$('#records');records.replaceChildren()
 $('#count').textContent=(filter?filter.name+' · ':'')+visible.length+' of '+items.length+' records'+(visible.length?'':' · Reset to clear filters')
 for(const t of visible.slice(0,limit)){
   const r=node(records,'details',''),summary=node(r,'summary','')
   const left=node(summary,'span',t.buyer)
   node(left,'small',[t.city,t.directory?t.industry:signals(t).join(' + '),stage(t),ready(t)?'':t.review?.label,t.saved?'Saved':'',t.due?'Due '+t.due:''].filter(Boolean).join(' · '))
   const badge=node(summary,'b',t.directory?(matches(t).length?'Project signal':t.directory.verified?'Official':t.directory.listing?'Listed':'Review'):t.score+' / 100')
   badge.className='rating '+(t.score>=70?'high':'')
   const box=node(r,'div','')
   if(t.points&&t.kind!=='Partner'){
     node(box,'small',t.band+' · '+Object.entries(t.points).map(([k,v])=>k+' '+v).join('  /  '))
     for(const e of t.events){
       node(box,'p',e.date+'   ·   '+e.signal+'   ·   '+e.publisher)
       node(box,'small',[e.review,e.detail,e.area].filter(Boolean).join(' · '))
       link(box,'Evidence',e.url)
       for(const url of e.also||[])link(box,'Related report',url)
     }
   }
   if(t.directory){
     const d=t.directory
     node(box,'small','Source review · '+d.checked+' · '+(d.verified?'Official company page. Verify supplier policy.':d.listing?'Directory name and city matched. Confirm the operator before outreach.':'Potential brand match. Confirm identity before outreach.'))
     if(d.listing)link(box,'Listing checked · '+d.listing.city+' · '+d.listing.date,d.listing.url)
     for(const [city,url] of Object.entries(d.locations)){
       const p=node(box,'p','')
       link(p,city,url)
       if(d.matches?.[city])link(p,'Second listing',d.matches[city])
     }
     if(d.other)link(box,'Additional name match',d.other)
     for(const m of matches(t))link(box,m.city+' · '+m.events[0].signal,m.source)
   }
   if(t.capacity){
     const c=t.capacity
     node(box,'p',fmt(c.sqft)+' sq ft · '+fmt(c.low)+'–'+fmt(c.high)+' possible workstations')
     node(box,'small','Illustrative planning range at 100–150 sq ft per desk. Seating orders remain unconfirmed. Excluded from estimated value and score.')
   }
   if(t.next)node(box,'p',t.next)
   if(t.kind==='Predictive')node(box,'small','Purchase timing and quantity unconfirmed · evidence expires '+(t.evidence_until||t.close.slice(0,10)))
   if(t.role)node(box,'small','Suggested function · '+t.role)
   if(t.route)link(box,(t.route.kind||'Business route')+' · checked '+t.route.checked,t.route.url)
   if(t.kind==='Direct')node(box,'p',fmt(t.units)+' listed chairs · closes '+local(t.deadline||t.close))
   controls({box},t)
 }
 if(visible.length>limit)action(records,'Show more',()=>{limit+=30;render()})
}

function render(){
 let tender=tab==='Tenders',jobs=tab==='Hiring',list=rows.filter(r=>r.dataset.group===tab)
 const k=$('#kpis');k.replaceChildren();$('.charts').replaceChildren()
 if(!feed.observed){
  $('#finding').textContent='Waiting for the first research upload. Refresh after the workflow completes.'
  $('#notice').textContent='No snapshot has been received for this workspace.'
  $('#title').textContent=tab
  for(const id of ['#records','#pipeline','#count'])$(id).replaceChildren()
  $('.tools').hidden=true
  return
 }
 $('.tools').hidden=false
 const metric=(label,n,desc)=>{let a=node(k,'article','');node(a,'small',label);node(a,'strong',fmt(n));node(a,'small',desc)}
  k.style.gridTemplateColumns=tab==='Projects'?'1fr 1fr':'';const cities=roll(list.map(r=>[r.city,r.n]))
 if(marketTab())return intelligence(metric)
 if(tender){
 const only=list.filter(r=>r.kind===1),today=list.filter(r=>r.day===todayIST())
 metric('Tender listings',list.length,cities.length+' districts')
 metric('Listed chairs',sum(list),'Across all categories')
 metric('Chair-only units',sum(only),only.length+' listings')
 metric('Closing today',sum(today),today.length+' listings · chair units')
 $('#finding').textContent=(feed.tender_review_by||feed.review_by)<=todayIST()?'Tender research has expired. Refresh the source list before acting.':!list.length?'No active tenders are available to this account.':cities[0][0]+' accounts for '+Math.round(cities[0][1]*100/sum(list))+'% of listed chairs. Check the required categories and delivery terms before prioritising a bid.'
 panel('Where demand is concentrated','Top five districts by chairs · Select a district',cities.slice(0,5),(r,n)=>r.city===n)
 panel('Closing calendar','Next five closing dates by chairs · Select a date',roll(list.map(r=>[r.day,r.n])).sort((a,b)=>a[0].localeCompare(b[0])).slice(0,5),(r,n)=>r.day===n)
 $('#notice').textContent=!(feed.tender_review_by||feed.review_by)?'Awaiting first research sync.':'Deadlines reflect the snapshot in IST. Source review due '+(feed.tender_review_by||feed.review_by)+'. Verify amendments and eligibility on GeM before acting.'
 }else if(jobs){
 const loc=roll(list.flatMap(r=>r.parts));if(!loc.length)loc.push(['No location',0])
 const delta=feed.previous_total==null?null:sum(list)-feed.previous_total
 metric('Job listings',sum(list),delta==null?'India coverage':(delta>0?'+':'')+fmt(delta)+' since yesterday')
 metric('Boards checked',list.length,'Daily coverage')
 metric('Active boards',list.filter(r=>r.n>0).length,'At least one role')
 metric('Top location',loc[0][1],loc[0][0]+' · roles')
 $('#finding').textContent=loc[0][0]+' accounts for '+Math.round(100*loc[0][1]/Math.max(sum(list),1))+'% of tracked roles. Check for an office move or new lease before treating hiring as a furniture opportunity.'
 panel('Hiring by location','Top five · Select to see employers with roles here',loc.slice(0,5),(r,n)=>r.parts.some(x=>x[0]===n))
 panel('Largest hiring boards','Top five · India listings',roll(list.map(r=>[r.name,r.n])).slice(0,5),(r,n)=>r.name===n)
 $('#notice').textContent='Employer totals cover all tracked locations. Expand a row for the city breakdown.'
 }else{
 metric('Office projects',list.length,'Reported agreements');metric('Cities',cities.length,'Across India')
 $('#finding').textContent='Check who supplies the seating. Managed office operators may already have a furniture contract in place.'
 $('#notice').textContent='Expand each project for the source report and the next question to investigate.'
 }
 $('#title').textContent=tender?'Tender register':jobs?'Employer directory':'Project research'
 const pipeline=$('#pipeline')
 pipeline.replaceChildren()
 if(tender&&list.length){
  for(const [label,index,test] of [['All',0,()=>true],['Saved',3,r=>r.item.saved],['Mine',4,r=>r.item.mine],['Follow-ups due',5,r=>r.item.due&&r.item.due<=todayIST()]]){
   const btn=node(pipeline,'button',label+' · '+list.filter(test).length)
   btn.setAttribute('aria-pressed',scope.selectedIndex===index)
   btn.onclick=()=>{reset();scope.selectedIndex=index;render()}
  }
 }
 const visible=list.filter(r=>(!filter||filter.match(r))&&(!tender||!scope.selectedIndex||r.kind===scope.selectedIndex||(scope.selectedIndex===3&&r.item.saved)||(scope.selectedIndex===4&&r.item.mine)||(scope.selectedIndex===5&&r.item.due&&r.item.due<=todayIST()))&&r.search.toLowerCase().includes(q.value.trim().toLowerCase()))
 visible.sort((a,b)=>sort.value==='Review priority'?b.priority-a.priority:sort.value==='Volume first'?b.n-a.n:sort.value==='Name A–Z'?a.name.localeCompare(b.name):a.order-b.order)
 $('#records').replaceChildren(...visible)
 $('#count').textContent=(filter?filter.name+' · ':'')+visible.length+' of '+list.length+(tender?' listings · '+fmt(sum(visible))+' chairs':' records')+(visible.length?'':' · Reset to clear filters')
}
function choose(b){
 tab=b.textContent
 tabs.forEach(t=>t.setAttribute('aria-pressed',b===t))
 reset();if(tab==='Overview')lane='Priority queue';scope.hidden=tab!=='Tenders'
 sort.replaceChildren()
 for(const text of marketTab()?[tab==='Partners'?'Project signals':'Priority','Latest evidence','Name A–Z']:tab==='Tenders'?['Review priority','Earliest close','Volume first','Name A–Z']:tab==='Hiring'?['Volume first','Name A–Z']:['Name A–Z'])node(sort,'option',text)
 q.placeholder=marketTab()?'Search company, city, industry or signal':tab==='Tenders'?'Search buyer, district or bid':tab==='Hiring'?'Search employer or location':'Search company or city'
 render()
}
tabs.forEach(b=>b.onclick=()=>choose(b))
q.oninput=scope.onchange=sort.onchange=render
$('#reset').onclick=()=>choose(tabs.find(b=>b.textContent===tab))

const todayIST=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
const local=stamp=>new Date(stamp).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST'
let busy=false,refreshCutoffs=()=>{}
async function sync(command,item,payload={}){
 if(busy)return
 busy=true
 const status=$('#status')
 status.textContent=command?'Saving…':'Refreshing…'
 try{
  if(command)await rpc('radar_update',{command,reference:item.bid,payload,space:feed.workspace})
  feed=await rpc('radar_read',{space:feed.workspace})
  if(feed.role!==initial.role||feed.version!==initial.version)return mount(feed)
  populate()
  render()
  refreshCutoffs()
  status.textContent=command==='claim'?'Buyer assigned to you. Find their open records in Pipeline. No message was sent.':command?'Changes saved.':'Dashboard refreshed.'
 }catch(err){status.textContent=err.message+' Refresh to verify the latest state.'}
 finally{busy=false}
}
function link(box,label,target){
 if(!/^https:\/\//.test(target))return
 const a=node(box,'a',label+' ↗  ')
 a.href=target;a.target='_blank';a.rel='noopener noreferrer'
}
function row(group,name,city,caption,n,value){
 const r=document.createElement('details')
 r.dataset.group=group;r.name=name;r.city=city;r.order=rows.length;r.n=n
 const summary=node(r,'summary','')
 node(node(summary,'span',name),'small',caption)
 node(summary,'b',value)
 r.box=node(r,'div','')
 rows.push(r)
 return r
}
function action(parent,label,fn){
 const btn=node(parent,'button',label)
 btn.type='button';btn.onclick=fn
}
function controls(r,t){
 const box=r.box
 if(!t.kind||t.kind==='Direct'){
 node(box,'p',t.bid+' · '+(t.chair_only?'Chair only':'Check bundle'))
 link(box,'Listing',t.source);link(box,'GeM document',t.document)
 node(box,'p',t.chair_only?'Chair-only specification. Verify delivery terms and seller eligibility before bidding.':'Mixed procurement. Check whether the buyer allows a separate furniture lot.')
 }
 showReview(box,t)
 if(feed.role==='viewer'||(t.assigned&&!t.mine))return
 const bar=node(box,'div','');bar.className='edit'
 action(bar,t.saved?'Unsave':'Save',()=>sync('save',t,{saved:!t.saved}))
 if(!t.mine){if(feed.role==='sales')return;const total=feed.tenders.filter(x=>x.buyer===t.buyer&&active(x)).length
 action(bar,'Claim buyer',()=>sync('claim',t))
 node(bar,'small','Assigns '+(total>1?'all '+total+' open records':'this buyer')+' to you in Pipeline. Other analysts will no longer see this buyer in their queue. No outreach is sent.')
 return}
 const date=node(bar,'input','');date.type='date';date.min=todayIST()
 date.setAttribute('aria-label','Follow-up date')
 date.max=t.close.endsWith('T00:00:00+05:30')?new Date(Date.parse(t.close)-1).toISOString().slice(0,10):t.close.slice(0,10);date.value=t.due||''
 action(bar,'Set follow-up',()=>{date.required=true;if(date.reportValidity())sync('followup',t,{due:date.value})})
 if(t.due)action(bar,'Clear date',()=>sync('followup',t,{due:null}))
 const form=node(box,'form','');form.className='edit'
 const stage=node(form,'select','');stage.setAttribute('aria-label','Outcome')
 for(const choice of feed.version===2?stages:['accepted','deferred','wrong_buyer','won','lost'])node(stage,'option',choice.replace('_',' ')).value=choice
 const reason=node(form,'input','');reason.type='text';reason.placeholder='Reason for outcome';reason.required=true;reason.maxLength=450
 node(form,'button','Record outcome')
 const id=crypto.randomUUID()
 form.onsubmit=e=>{e.preventDefault();const label=stage.value
 const code=feed.version!==2?label:({'Won':'won','Lost':'lost','Irrelevant':'wrong_buyer','Already purchased':'lost','Unable to contact':'deferred'}[label]||'accepted')
 if(!reason.value.trim())return
 if(['won','lost','wrong_buyer'].includes(code)&&!confirm('This closes the listing for the team. Continue?'))return
 sync('outcome',t,{request_id:id,stage:code,reason:(feed.version===2?'[Radar:'+label+'] ':'')+reason.value.trim()})}
 for(const h of t.history)showOutcome(box,h)
}
function populate(){
 rows.length=0
 $('#stamp').textContent=feed.actor+' · '+(feed.observed?local(feed.observed):'Awaiting first sync')+(Date.now()-Date.parse(feed.observed)>36*3600000?' · Stale sync':'')
 for(const t of feed.tenders){
  if((t.kind&&t.kind!=='Direct')||!active(t))continue
  const deadline=t.deadline||t.close
  const days=Math.round((Date.parse(deadline.slice(0,10))-Date.parse(todayIST()))/86400000)
  const urgency=days===0?'Today':days===1?'Tomorrow':days+' days left'
  const caption=urgency+' · '+t.city+' · '+local(deadline)+(t.mine?' · Mine':t.assigned?' · Assigned':'')+(t.saved?' · Saved':'')+(t.due?' · Follow up '+t.due:'')
  const r=row('Tenders',t.buyer,t.city,caption,t.units,t.units+' chairs')
  r.item=t;r.day=t.close.slice(0,10);r.kind=t.chair_only?1:2
  r.priority=t.score??((t.chair_only?40:0)+(t.document?15:0)+Math.min(25,Math.round(Math.log2(1+t.units)*3))+Math.min(20,days*5))
  const badge=node(r.querySelector('summary span'),'small',(t.chair_only?'Chair only':'Mixed lot')+' · '+(t.document?'Document linked':'Check source')+' · '+(ready(t)?'Sales Ready':t.review?.label||t.history[0]?.stage||'Open'))
  badge.className='signal'
  node(r.box,'small',t.points?t.band+' · '+Object.entries(t.points).map(([k,v])=>k+' '+v).join(' / '):'Review priority '+r.priority+'/100 · Chair fit 40, document 15, quantity up to 25 and preparation time up to 20. This ranks research effort, not purchase probability.')
  controls(r,t)
 }
 for(const p of feed.projects){
  if(feed.version===2&&!feed.tenders.some(t=>active(t)&&t.events.some(e=>e.url===p.url)))continue
  const r=row('Projects',p.company,p.city,p.city+' · '+p.date,1,'Project')
  node(r.box,'p',p.detail);node(r.box,'p',p.next);link(r.box,'Source',p.url)
 }
 for(const [name,counts] of Object.entries(feed.boards)){
  const n=Object.values(counts).reduce((a,b)=>a+b,0)
  const r=row('Hiring',name,'','India hiring',n,n+' roles')
  r.parts=Object.entries(counts)
  node(r.box,'p','Check where new roles are based and whether the team is adding desks or replacing staff.')
  node(r.box,'small',r.parts.map(([city,num])=>city+' '+num).join(' · ')||'No matching listings')
 }
 for(const r of rows)r.search=r.textContent
}
team(initial,rpc,mount,invite)
$('#refresh').onclick=()=>sync()
$('#logout').onclick=()=>exit()
populate()
if(feed.version===2){
 // Re-evaluate a server cutoff even when the dashboard is left open.
 const root=$('main')
 let timer
 refreshCutoffs=function expire(){
   clearTimeout(timer)
   if(!root.isConnected)return
   const upcoming=feed.tenders.flatMap(t=>[Date.parse(t.close),...t.history.filter(proofOf).map(h=>Date.parse(h.logged)+7*86400000)]).map(d=>d-Date.now()).filter(n=>n>0)
   if(upcoming.length)timer=setTimeout(()=>{if(root.isConnected){populate();render();expire()}},Math.min(2147483000,Math.min(...upcoming)+50))
 }
 refreshCutoffs()
 const nav=$('nav')
 const buttons=routes.map(label=>node(nav,'button',label))
 for(const b of buttons)b.onclick=()=>choose(b)
 nav.replaceChildren(buttons[0],tabs[0],...buttons.slice(1),...tabs.slice(1))
 tabs.push(...buttons)
 choose(buttons[0])
}else choose(tabs[0])
}
