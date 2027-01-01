import {team} from './admin.js'
export function dashboard(initial,rpc,exit,mount,invite,userId){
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
const paths={
 Guide:'M12 22a10 10 0 1 1 0-20 10 10 0 1 1 0 20 M16 8l-2.4 5.6L8 16l2.4-5.6z',
 Replay:'M4 7V2 M4 7h5 M4 7a9 9 0 1 1-1 8 M10 8l6 4-6 4z',
 External:'M6 18L18 6 M7 6h11v11',
 Overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 Tenders:'M6 2h8l5 5v15H6z M14 2v6h5 M9 12h7 M9 16h5',
 Predictive:'M2 13h5l3-9 4 16 3-7h5',
 Partners:'M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2 M9 3a3.5 3.5 0 1 0 .1 0 M16 4a3 3 0 0 1 0 6 M17 14q4 1 4 6',
 Markets:'M3 20h18 M5 16v-5 M12 16V4 M19 16V8',
 Watchlist:'M6 3h12v18l-6-4-6 4z',
 Pipeline:'M3 4h18l-7 9v6l-4 2v-8z',
 Projects:'M3 21V7l10-4v18 M13 9h8v12H2 M7 10h2 M7 14h2 M17 13h1 M17 17h1',
 Hiring:'M3 7h18v13H3z M9 7V4h6v3 M3 12h18 M11 12v2h2v-2',
 Refresh:'M20 5v5h-5 M20 10a8 8 0 1 0 0 5',
 'Sign out':'M10 4H4v16h6 M9 12h12 M16 7l5 5-5 5',
 Ready:'M21 12a9 9 0 1 1-9-9 M8 11l4 4 9-11',
 Value:'M5 4h14 M5 9h14 M6 4h4a5 5 0 0 1 0 10H6l8 7'
}
function icon(target,name){
 if(!target||!paths[name])return
 const ns='http://www.w3.org/2000/svg'
 const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v)
 path.setAttribute('d',paths[name]);svg.append(path);target.prepend(svg)
}
function atmosphere(){
 const canvas=$('header canvas')
 if(!canvas)return
 canvas.width=1350;canvas.height=230
 const ctx=canvas.getContext('2d')
 for(let i=0;i<34;i++){
   const a=i/34
   ctx.fillStyle='rgba('+(95-55*a)+','+(250-80*a)+','+(196+54*a)+','+(.85-.72*a)+')'
   for(let x=0;x<1350;x+=8){
     const u=x/1350
     const y=130+a*65-33*Math.sin(u*11+a*3)-90*Math.exp(-((u-.56+a*.11)**2)*76)
     ctx.fillRect(x,y,3,3)
   }
 }
}
function fold(box,label){
 const toggle=node(box,'button',label+' +');toggle.type='button';toggle.className='fold'
 const drawer=node(box,'section','');drawer.className='drawer';drawer.hidden=true
 toggle.setAttribute('aria-expanded','false')
 toggle.onclick=()=>{
   drawer.hidden=!drawer.hidden
   toggle.setAttribute('aria-expanded',String(!drawer.hidden))
   toggle.textContent=label+(drawer.hidden?' +':' −')
 }
 return drawer
}
function brief(box,t){
 const direct=t.kind==='Direct'
 if(direct){
   node(box,'p',fmt(t.units)+' chairs · '+(t.chair_only?'Chair only':'Mixed lot')+' · '+local(t.deadline||t.close))
   node(box,'small',t.next||'Check bid requirements and amendments.')
   link(box,'GeM document',t.document);link(box,'Listing',t.source)
 }else{
   node(box,'p',t.next||'Verify the current project and buyer.')
   if(t.role)node(box,'small',t.role)
   if(t.route)link(box,'Business route',t.route.url)
   if(t.website)link(box,'Company',t.website)
   if(!t.directory)link(box,'Source',t.source||t.events[0]?.url)
 }
 const more=node(box,'section','')
 if(direct&&t.requirements){
   const spec=fold(more,'Specs')
   const v=t.requirements
   for(const [key,value] of [['Delivery',v.days?.length?v.days.join(' / ')+' days':null],['BIS',v.bis?.join(', ')],
     ['Back',v.back?.join(', ')],['Upholstery',v.fabric?.join(', ')],['Experience',v.experience_years?v.experience_years+' years':null],
     ['Bidder turnover',v.min_bidder_turnover?'₹'+fmt(v.min_bidder_turnover):null],['OEM turnover',v.oem_turnover?'₹'+fmt(v.oem_turnover):null]]){
     if(value)node(spec,'small',key+' · '+value)
   }
   node(spec,'small','Checked '+t.listing_checked+' · Verify current terms on GeM.')
 }
 if(t.directory){
   const d=t.directory
   const refs=fold(more,'Locations & sources')
   node(refs,'small',d.verified?'Company page · '+d.checked:'Directory match · confirm operator identity')
   if(d.listing)link(refs,'Checked '+d.listing.date,d.listing.url)
   for(const [city,url] of Object.entries(d.locations)){
     const line=node(refs,'p','');link(line,city,url)
     if(d.matches?.[city])link(line,'Second listing',d.matches[city])
   }
   if(d.other)link(refs,'Name match',d.other)
   for(const m of feed.tenders.filter(m=>active(m)&&m.partner===t.buyer))link(refs,m.city+' · '+m.events[0].signal,m.source)
 }else{
   const ev=fold(more,'Evidence')
   if(direct)node(ev,'small',t.bid+' · '+t.role)
   for(const e of t.events){
     node(ev,'p',e.date+' · '+e.signal+' · '+e.publisher)
     if(!direct)node(ev,'small',[e.review,e.detail,e.area].filter(Boolean).join(' · '))
     link(ev,'Source',e.url)
     for(const url of e.also||[])link(ev,'Related report',url)
   }
   if(t.route)node(ev,'small',(t.route.kind||'Business route')+' checked '+t.route.checked)
   if(!direct)node(ev,'small','Unconfirmed demand · review by '+(t.evidence_until||t.close.slice(0,10)))
   if(t.capacity){
     const c=t.capacity
     node(ev,'small',fmt(c.sqft)+' sq ft · '+fmt(c.low)+'–'+fmt(c.high)+' possible desks at 100–150 sq ft per desk. Excluded from value and score.')
   }
   const points=fold(more,'Score')
   node(points,'small',t.band+' · '+Object.entries(t.points).map(([k,v])=>k+' '+v).join(' / '))
   node(points,'small','Research priority only. Buyer intent needs verification.')
 }
 if(t.history.length){
   const history=fold(more,'History ('+t.history.length+')')
   for(const h of t.history)showOutcome(history,h)
 }
}

function showReview(box,t){
 const review=t.review
 if(!review)return
 if(!review.eligible){node(box,'small','On hold · more evidence needed.');return}
 if(feed.role==='viewer'||!t.mine)return
 const pane=fold(box,ready(t)?'Sales Ready':'Qualify')
 pane.classList.add('checklist')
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
   metric('Meeting rate',count(contacted)?Math.round(100*count(met)/count(contacted)):null,'Of contacted records',v=>v+'%')
   headline.textContent='Your active assignments. Record an outcome to update the next step. Terminal outcomes close the record for everyone.'
   group('Current stage','Your latest recorded outcome',t=>[stage(t)])
   group('Review by score','Open assignments by priority',t=>[t.band])
 }else{
   metric('Signals',items.length,'Active research records')
   metric('Last 7 days',count(t=>t.events.some(recent)),'Recent evidence')
   const confirmed=count(ready)
   if(confirmed)metric('Sales Ready',confirmed,'My confirmed records')
   metric('Listed value',valuation?Math.round(valuation*0.8):null,'Chair-only units × ₹8,000',v=>'₹'+fmt(v/10)+'L')
   headline.textContent=markets?'Explore where signals cluster. One opportunity can have multiple evidence types.':
     'Review '+count(t=>t.kind==='Direct')+' tenders and '+count(t=>t.kind==='Predictive')+' early signals. Value excludes mixed lots.'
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
   (partners?'Directory checks · '+(checked||'pending'): 'Scores rank research priority. Confirm demand before outreach.')
 $('#title').textContent=partners?'Channel directory':pipeline?'My pipeline':tab==='Watchlist'?'Saved records':'Opportunity register'
 const choices=partners?{'Same city':t=>Object.keys(t.directory.matches||{}).length,'With signals':t=>matches(t).length,'Official source':t=>t.directory.verified,'Listing checked':t=>t.directory.listing,'Needs checks':t=>!t.directory.verified&&!t.directory.listing}:
   pipeline?Object.fromEntries([...new Set(items.map(stage))].map(s=>[s,t=>stage(t)===s])):
   {'Direct':t=>t.kind==='Direct','Predictive':t=>t.kind==='Predictive','High priority':t=>t.score>=70,'Low priority':t=>t.band==='Low','Reviewed':reviewed}
 if(!partners){
   if(items.some(ready))choices['Sales Ready']=ready
   else delete choices['Sales Ready']
   choices['Check BIS fit']=t=>t.review?.label==='Check BIS fit'
   choices['Mixed lot']=t=>t.review?.label==='Mixed lot'
   choices['Context only']=t=>t.review&&!t.review.eligible
 }
 const lanes={...(tab==='Overview'?{'Priority queue':t=>t.score>=30}:{}),'All':()=>true,...choices,'Saved':tracked,'Mine':t=>t.mine}
 if(!Object.hasOwn(lanes,lane))lane='All'
 const bar=$('#pipeline');bar.replaceChildren()
 const extra=document.createElement('select')
 extra.setAttribute('aria-label','More filters')
 node(extra,'option','More filters').value=''
 extra.onchange=()=>{lane=extra.value||'All';limit=30;render()}
 for(const [label,test] of Object.entries(lanes)){
   if(!count(test)&&label!=='All'&&label!==lane)continue
   if(!partners&&!pipeline&&!['Priority queue','All','Direct','Predictive','Sales Ready','Mine'].includes(label)){
     node(extra,'option',label+' · '+count(test)).value=label
     continue
   }
   const b=node(bar,'button',label+' · '+count(test))
   b.setAttribute('aria-pressed',lane===label)
   b.onclick=()=>{lane=label;limit=30;render()}
 }
 if(extra.options.length>1){
   extra.value=Array.from(extra.options).some(o=>o.value===lane)?lane:''
   if(extra.value)extra.classList.add('selected')
   bar.append(extra)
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
   node(left,'small',[t.directory&&t.city.length>38?Object.keys(t.directory.locations).length+' metros':t.city,t.directory?t.industry:signals(t).join(' + '),stage(t)==='Open'?'':stage(t),ready(t)?'':t.review?.label,t.saved?'Saved':'',t.due?'Due '+t.due:''].filter(Boolean).join(' · '))
   const badge=node(summary,'b',t.directory?(matches(t).length?'Project signal':t.directory.verified?'Official':t.directory.listing?'Listed':'Review'):t.score+' / 100')
   badge.className='rating '+(t.score>=70?'high':'')
   const box=node(r,'div','')
   controls({box},t)
 }
 if(visible.length>limit)action(records,'Show more',()=>{limit+=30;render()})
}

// One visible clock per tab. Renders for filters reuse the elapsed time.
const started=new Map()
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const duration=3500
let frame,observer,replay=()=>{}
function counters(k){
 cancelAnimationFrame(frame)
 observer?.disconnect()
 const view=tab,values=[]
 function paint(progress){
   k.style.setProperty('--progress',progress)
   k.classList.toggle('counting',progress<1)
   for(const {element,target,format,min} of values){
     const text=format(progress===1?target:Math.max(min,Math.floor(target*progress)))
     if(element.textContent!==text)element.textContent=text
   }
 }
 function tick(now){
   if(!k.isConnected||view!==tab)return
   if(document.hidden){
     started.delete(view)
     frame=requestAnimationFrame(tick)
     return
   }
   if(!started.has(view))started.set(view,now+120)
   const elapsed=Math.max(0,Math.min(1,(now-started.get(view))/duration))
   paint(1-Math.pow(1-elapsed,1.5))
   if(elapsed<1)frame=requestAnimationFrame(tick)
 }
 function start(manual=false){
   cancelAnimationFrame(frame)
   observer?.disconnect()
   if(manual)started.delete(view)
   if(!manual&&motion.matches){paint(1);return}
   if(started.has(view)){tick(performance.now());return}
   paint(0)
   function visible(){
     if(!k.isConnected||view!==tab)return
     observer?.disconnect()
     frame=requestAnimationFrame(tick)
   }
   if('IntersectionObserver' in window){
     observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))visible()})
     observer.observe(k)
   }else visible()
 }
 replay=()=>start(true)
 queueMicrotask(()=>{if(k.isConnected&&view===tab)start()})
 return (label,target,desc,format=fmt)=>{
   const card=node(k,'article','')
   icon(card,label==='Listed value'?'Value':['Predictive','Markets','Ready','Value'][k.children.length-1])
   node(card,'small',label)
   const final=target==null?'—':format(target)
   const element=node(card,'strong',final)
   if(target>0){
     element.setAttribute('aria-hidden','true')
     node(card,'span',final).className='accessibleValue'
     values.push({element,target,format,min:label==='Sales Ready'?1:0})
   }
   node(card,'small',desc)
 }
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
 const metric=counters(k)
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
 $('h1').textContent=tab
 tabs.forEach(t=>t.setAttribute('aria-pressed',b===t))
 const switcher=$('#chartSwitch')
 if(switcher){
   switcher.hidden=!['Overview','Predictive','Partners'].includes(tab)
   const setCharts=on=>{
     $('.charts').classList.toggle('compact',!on)
     switcher.textContent=on?'Hide charts −':'Show charts +'
     switcher.setAttribute('aria-expanded',String(on))
   }
   switcher.onclick=()=>setCharts($('.charts').classList.contains('compact'))
   setCharts(switcher.hidden)
 }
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
 const a=node(box,'a',label);icon(a,'External')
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
 if(t.kind)brief(box,t)
 else{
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
 node(bar,'small','Moves '+(total>1?total+' records':'this buyer')+' to your Pipeline. No outreach.')
 return}
 const follow=t.kind?fold(box,t.due?'Follow-up · '+t.due:'Follow-up'):bar
 const date=node(follow,'input','');date.type='date';date.min=todayIST()
 date.setAttribute('aria-label','Follow-up date')
 date.max=t.close.endsWith('T00:00:00+05:30')?new Date(Date.parse(t.close)-1).toISOString().slice(0,10):t.close.slice(0,10);date.value=t.due||''
 action(follow,'Set follow-up',()=>{date.required=true;if(date.reportValidity())sync('followup',t,{due:date.value})})
 if(t.due)action(follow,'Clear date',()=>sync('followup',t,{due:null}))
 const form=node(t.kind?fold(box,'Outcome'):box,'form','');form.className='edit'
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
 if(!t.kind)for(const h of t.history)showOutcome(box,h)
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
  r.item=t;r.day=deadline.slice(0,10);r.kind=t.chair_only?1:2
  r.priority=t.score??((t.chair_only?40:0)+(t.document?15:0)+Math.min(25,Math.round(Math.log2(1+t.units)*3))+Math.min(20,days*5))
  const badge=node(r.querySelector('summary span'),'small',(t.chair_only?'Chair only':'Mixed lot')+' · '+(t.document?'Document linked':'Check source')+' · '+(ready(t)?'Sales Ready':t.review?.label||t.history[0]?.stage||'Open'))
  badge.className='signal'
  if(!t.kind)node(r.box,'small',t.points?t.band+' · '+Object.entries(t.points).map(([k,v])=>k+' '+v).join(' / '):'Review priority '+r.priority+'/100 · Chair fit 40, document 15, quantity up to 25 and preparation time up to 20. This ranks research effort, not purchase probability.')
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
atmosphere();icon($('#logout'),'Sign out');icon($('#refresh'),'Refresh')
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
for(const b of tabs)icon(b,b.textContent)
function setupTour(){
 const launch=$('#guide')
 if(!launch)return
 icon(launch,'Guide')
 icon($('#replay'),'Replay')
 $('#replay').onclick=()=>{if(feed.observed)replay()}
 const viewer=feed.role==='viewer'
 const steps=[
   ['Overview','#kpis','Read the market at a glance','Signals counts open records. Last 7 days counts recent evidence. Listed value estimates chair-only orders at ₹8,000 per chair.'],
   ['Overview','.charts','Find a concentration','Select a bar to narrow the register by city or signal. On a phone, tap Show charts first.'],
   ['Overview','.tools','Find the right account','Search by company, city or signal. Switch the sort order to see recent evidence first. Reset clears your filters.'],
   ['Overview','#records summary','Inspect an opportunity','Open a row for the next step. Evidence links to the source. Score explains the ranking. A high score alone never confirms demand.'],
   ['Tenders','#records summary','Review a live bid','Check the closing date and open the GeM document. For a mixed lot, confirm that chairs can be supplied separately.'],
   ['Predictive','#records summary','Spot early demand','Look for leases, hiring and new locations. Confirm who is furnishing the space before estimating an order.'],
   ['Partners','#records summary','Explore channel partners','Use Locations & sources to check an operator. A listing confirms a public reference, not a purchase or partnership.'],
   ['Markets','.charts','Check market coverage','Compare industries and activity dates. Source health shows unavailable feeds so you can distinguish missing data from zero matches.'],
   ['Watchlist','#title','Save a shortlist',viewer?'This is a read-only account. Reviewers can use Save to track an opportunity privately.':'Save bookmarks a record for you. It stays available to other analysts until someone claims the buyer.'],
   ['Pipeline','#kpis','Understand ownership',viewer?'Reviewers see their assigned opportunities here. Claiming a buyer never sends a message.':'Claim buyer moves all open records for that buyer to your Pipeline. Use Qualify to confirm evidence and Outcome to log progress. No outreach is sent.'],
   ['Projects','#title','Research a workspace','Check the project source and next question. A managed workspace might already include furniture.'],
   ['Hiring','#kpis','Interpret hiring activity','Open an employer to compare locations. A vacancy is a clue, not a chair order. Finish returns you to your starting view.']
 ]
 const key=userId?'radar.tour.v1.'+userId:null
 const tour=node(document.body,'dialog','')
 tour.id='radarTour'
 tour.setAttribute('aria-labelledby','tourTitle')
 tour.setAttribute('aria-describedby','tourCopy')
 const spot=node(document.body,'div','')
 spot.id='tourSpot';spot.hidden=true;spot.setAttribute('aria-hidden','true')
 const top=node(tour,'div',''),step=node(top,'span','')
 const skip=node(top,'button','Skip tour')
 const track=node(tour,'div',''),fill=node(track,'i','')
 track.className='tourTrack'
 const title=node(tour,'h2','');title.id='tourTitle'
 const copy=node(tour,'p','');copy.id='tourCopy'
 const foot=node(tour,'footer','')
 const back=node(foot,'button','Back'),next=node(foot,'button','Next')
 let index=0,target,prior,positionFrame
 function place(){
   if(!tour.open)return
   if(!target?.isConnected)target=$('header')
   const r=target.getBoundingClientRect(),w=innerWidth,h=innerHeight
   const top=Math.max(6,r.top-5),left=Math.max(6,r.left-5)
   const bottom=Math.min(h-6,r.bottom+5,top+h*.4)
   Object.assign(spot.style,{left:left+'px',top:top+'px',width:Math.max(0,Math.min(w-6,r.right+5)-left)+'px',height:Math.max(0,bottom-top)+'px'})
   const dh=tour.offsetHeight
   const y=bottom+dh+20<=h?bottom+12:top>=dh+20?top-dh-12:h-dh-10
   tour.style.top=Math.max(8,y)+'px'
   tour.style.left=Math.max(10,Math.min(w-tour.offsetWidth-10,left+(r.width-tour.offsetWidth)/2))+'px'
 }
 function show(){
   const [name,selector,heading,description]=steps[index]
   const button=tabs.find(b=>b.textContent===name)
   if(button&&tab!==name)choose(button)
   if(name==='Overview'&&index===1)$('.charts').classList.remove('compact')
   if(name==='Overview'&&index!==1&&prior.mobileCharts)$('.charts').classList.add('compact')
   target=$(selector)
   if(!target?.offsetHeight)target=button||$('header')
   button?.scrollIntoView({block:'nearest',inline:'nearest'})
   const rect=target.getBoundingClientRect()
   window.scrollTo(0,Math.max(0,window.scrollY+rect.top-(index===0?125:30)))
   step.textContent=(index+1)+' / '+steps.length+'  ·  '+name
   fill.style.width=100*(index+1)/steps.length+'%'
   title.textContent=heading
   copy.textContent=description
   back.disabled=!index;next.textContent=index===steps.length-1?'Finish':'Next'
   tour.setAttribute('aria-label',heading)
   next.focus({preventScroll:true})
   place()
   cancelAnimationFrame(positionFrame)
   positionFrame=requestAnimationFrame(place)
 }
 function close(){
   if(!tour.open)return
   tour.close()
   spot.hidden=true
   document.documentElement.classList.remove('touring')
   window.removeEventListener('resize',place)
   if(prior){
     choose(prior.button)
     q.value=prior.query;sort.value=prior.sort;scope.selectedIndex=prior.scope
     filter=prior.filter;lane=prior.lane;limit=prior.limit
     render()
     // Restore untouched review forms, including unsaved notes, when still current.
     if(prior.feed===feed&&prior.cutoff>Date.now())$('#records').replaceChildren(...prior.records)
     if(!$('#chartSwitch').hidden&&$('.charts').classList.contains('compact')!==prior.compact)$('#chartSwitch').click()
     $('nav').scrollLeft=prior.nav
     window.scrollTo(0,prior.scroll)
     prior=null
   }
   launch.focus({preventScroll:true})
 }
 function open(){
   if(tour.open||busy)return
   if(key)try{localStorage.setItem(key,'seen')}catch{}
   prior={button:tabs.find(b=>b.textContent===tab),query:q.value,sort:sort.value,scope:scope.selectedIndex,
      filter,lane,limit,feed,records:Array.from($('#records').childNodes),scroll:window.scrollY,nav:$('nav').scrollLeft,
      cutoff:Math.min(Infinity,...feed.tenders.map(t=>Date.parse(t.close))),
      compact:$('.charts').classList.contains('compact'),mobileCharts:matchMedia('(max-width:720px)').matches}
   index=0
   document.documentElement.classList.add('touring')
   spot.hidden=false
   tour.showModal()
   window.addEventListener('resize',place)
   show()
 }
 function advance(){if(index===steps.length-1)close();else{index++;show()}}
 function previous(){if(index){index--;show()}}
 next.onclick=advance;back.onclick=previous;skip.onclick=close
 tour.oncancel=e=>{e.preventDefault();close()}
 tour.onkeydown=e=>{
   if(e.key==='ArrowRight')advance()
   if(e.key==='ArrowLeft')previous()
 }
 launch.onclick=open
 if(key&&feed.observed){
   let seen=false
   try{seen=localStorage.getItem(key)==='seen'}catch{}
   if(!seen)open()
 }
}
setupTour()
}
