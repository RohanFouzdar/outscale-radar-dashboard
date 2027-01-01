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
function reset(){q.value='';filter=null;scope.selectedIndex=0}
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
 if(tender){
 const only=list.filter(r=>r.kind===1),today=list.filter(r=>r.day===todayIST())
 metric('Tender listings',list.length,cities.length+' districts')
 metric('Listed chairs',sum(list),'Across all categories')
 metric('Chair-only units',sum(only),only.length+' listings')
 metric('Closing today',sum(today),today.length+' listings · chair units')
 $('#finding').textContent=feed.review_by<=todayIST()?'Tender research has expired. Refresh the source list before acting.':!list.length?'No active tenders are available to this account.':cities[0][0]+' accounts for '+Math.round(cities[0][1]*100/sum(list))+'% of listed chairs. Check the required categories and delivery terms before prioritising a bid.'
 panel('Where demand is concentrated','Top five districts by chairs · Select a district',cities.slice(0,5),(r,n)=>r.city===n)
 panel('Closing calendar','Next five closing dates by chairs · Select a date',roll(list.map(r=>[r.day,r.n])).sort((a,b)=>a[0].localeCompare(b[0])).slice(0,5),(r,n)=>r.day===n)
 $('#notice').textContent=!feed.review_by?'Awaiting first research sync.':'Deadlines reflect the snapshot in IST. Source review due '+feed.review_by+'. Verify amendments and eligibility on GeM before acting.'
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
 reset();scope.hidden=tab!=='Tenders'
 sort.replaceChildren()
 for(const text of tab==='Tenders'?['Review priority','Earliest close','Volume first','Name A–Z']:tab==='Hiring'?['Volume first','Name A–Z']:['Name A–Z'])node(sort,'option',text)
 q.placeholder=tab==='Tenders'?'Search buyer, district or bid':tab==='Hiring'?'Search employer or location':'Search company or city'
 render()
}
tabs.forEach(b=>b.onclick=()=>choose(b))
q.oninput=scope.onchange=sort.onchange=render
$('#reset').onclick=()=>choose(tabs.find(b=>b.textContent===tab))

const todayIST=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
const local=stamp=>new Date(stamp).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST'
let busy=false
async function sync(command,item,payload={}){
 if(busy)return
 busy=true
 const status=$('#status')
 status.textContent=command?'Saving…':'Refreshing…'
 try{
  if(command)await rpc('radar_update',{command,reference:item.bid,payload,space:feed.workspace})
  feed=await rpc('radar_read',{space:feed.workspace})
  if(feed.role!==initial.role)return mount(feed)
  populate()
  render()
  status.textContent=command?'Changes saved.':'Dashboard refreshed.'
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
 node(box,'p',t.bid+' · '+(t.chair_only?'Chair only':'Check bundle'))
 link(box,'Listing',t.source);link(box,'GeM document',t.document)
 node(box,'p',t.chair_only?'Chair-only specification. Verify delivery terms and seller eligibility before bidding.':'Mixed procurement. Check whether the buyer allows a separate furniture lot.')
 if(feed.role==='viewer'||(t.assigned&&!t.mine))return
 const bar=node(box,'div','');bar.className='edit'
 action(bar,t.saved?'Unsave':'Save',()=>sync('save',t,{saved:!t.saved}))
 if(!t.mine){if(feed.role==='sales')return;action(bar,'Claim buyer',()=>sync('claim',t));return}
 const date=node(bar,'input','');date.type='date';date.min=todayIST()
 date.setAttribute('aria-label','Follow-up date')
 date.max=t.close.slice(0,10);date.value=t.due||''
 action(bar,'Set follow-up',()=>{date.required=true;if(date.reportValidity())sync('followup',t,{due:date.value})})
 if(t.due)action(bar,'Clear date',()=>sync('followup',t,{due:null}))
 const form=node(box,'form','');form.className='edit'
 const stage=node(form,'select','');stage.setAttribute('aria-label','Outcome')
 for(const choice of ['accepted','deferred','wrong_buyer','won','lost'])node(stage,'option',choice.replace('_',' ')).value=choice
 const reason=node(form,'input','');reason.type='text';reason.placeholder='Reason for outcome';reason.required=true;reason.maxLength=500
 node(form,'button','Record outcome')
 const id=crypto.randomUUID()
 form.onsubmit=e=>{e.preventDefault();if(['won','lost','wrong_buyer'].includes(stage.value)&&!confirm('This closes the listing for the team. Continue?'))return
 sync('outcome',t,{request_id:id,stage:stage.value,reason:reason.value.trim()})}
 for(const h of t.history)node(box,'p',local(h.logged)+' · '+h.stage+' · '+h.reason)
}
function populate(){
 rows.length=0
 $('#stamp').textContent=feed.actor+' · '+(feed.observed?local(feed.observed):'Awaiting first sync')+(Date.now()-Date.parse(feed.observed)>36*3600000?' · Stale sync':'')
 for(const t of feed.tenders){
  const days=Math.round((Date.parse(t.close.slice(0,10))-Date.parse(todayIST()))/86400000)
  const urgency=days===0?'Today':days===1?'Tomorrow':days+' days left'
  const caption=urgency+' · '+t.city+' · '+local(t.close)+(t.mine?' · Mine':t.assigned?' · Assigned':'')+(t.saved?' · Saved':'')+(t.due?' · Follow up '+t.due:'')
  const r=row('Tenders',t.buyer,t.city,caption,t.units,t.units+' chairs')
  r.item=t;r.day=t.close.slice(0,10);r.kind=t.chair_only?1:2
  r.priority=(t.chair_only?40:0)+(t.document?15:0)+Math.min(25,Math.round(Math.log2(1+t.units)*3))+Math.min(20,days*5)
  const badge=node(r.querySelector('summary span'),'small',(t.chair_only?'Chair only':'Mixed lot')+' · '+(t.document?'Document linked':'Check source')+' · '+(t.history[0]?.stage||'Open'))
  badge.className='signal'
  node(r.box,'small','Review priority '+r.priority+'/100 · Chair fit 40, document 15, quantity up to 25 and preparation time up to 20. This ranks research effort, not purchase probability.')
  controls(r,t)
 }
 for(const p of feed.projects){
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
choose(tabs[0])
}
