export function team(feed,rpc,mount,invite){
 const area=document.querySelector('#team')
 function add(parent,tag,text=''){
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
 }
 function select(parent,label,options,current){
  const el=add(parent,'select')
  el.setAttribute('aria-label',label)
  for(const [id,name] of options)el.add(new Option(name,id,false,current===id))
  return el
 }
 const space=feed.workspace
 const load=async id=>mount(await rpc('radar_read',{space:id}))
 if(!space)return
 const picker=select(area,'Workspace',feed.workspaces.map(w=>[w.id,w.company]),space)
 picker.onchange=async()=>{
  picker.disabled=true
  try{await load(picker.value)}catch(e){
   picker.value=space
   document.querySelector('#status').textContent=e.message
  }finally{picker.disabled=false}
 }
 add(area,'small',feed.role.replace('_',' '))
 const owner=feed.role==='super_admin'
 if(!owner&&feed.role!=='client_admin')return
 const roles=[['viewer','Viewer'],['sales','Sales']]
 if(owner)roles.push(['analyst','Analyst'],['client_admin','Client admin'])
 const dialog=add(document.body,'dialog')
 dialog.setAttribute('aria-label','Workspace team')
 const head=add(dialog,'div')
 head.className='teamRow'
 add(head,'h2',picker.selectedOptions[0].text+' · Team')
 add(head,'button','Done').onclick=()=>dialog.close()
 const note=add(dialog,'p')
 note.setAttribute('role','status')
 const content=add(dialog,'section')
 let dirty=false
 dialog.onclose=()=>{if(dirty)load(space).catch(e=>document.querySelector('#status').textContent=e.message)}
 const admin=(operation='list',target=null,choice=null)=>rpc('radar_admin',{space,operation,target,choice})
 async function run(fn){
  if(content.inert)return
  content.inert=true
  note.textContent='Working…'
  try{note.textContent=(await fn())||''}
  catch(e){note.textContent=e.message}
  finally{content.inert=false}
 }
 add(area,'button','Manage team').onclick=()=>{
  dialog.showModal()
  run(async()=>draw(await admin()))
 }
 function draw(data){
  content.replaceChildren()
  const line=()=>{const r=add(content,'div');r.className='teamRow';return r}
  function change(row,label,operation,target,choice=()=>null){
   add(row,'button',label).onclick=()=>run(async()=>{
    if(!confirm(label+' in '+picker.selectedOptions[0].text+'?'))return
    draw(await admin(operation,target(),choice()))
    dirty=true
    return 'Workspace updated.'
   })
  }
  add(content,'h3','Invite people')
  const box=add(content,'textarea')
  box.placeholder='One person per line, e.g. Asha, asha@example.org'
  box.setAttribute('aria-label','Names and emails')
  box.rows=3
  const row=line(),role=select(row,'Invitation role',roles)
  add(row,'button','Send invitations').onclick=()=>run(async()=>{
   const people=box.value.trim().split(/\n/).map(s=>{
    const [name,email,extra]=s.split(',').map(t=>t.trim())
    if(extra!==undefined||!name||name.length>80||!/^\S+@[^@\s]+\.\S+$/.test(email)||/\.labs$/i.test(email))
     throw Error('Enter a name and working email separated by a comma on each line.')
    return {name,email,role:role.value}
   })
   if(people.length>20)throw Error('Invite up to 20 people at once.')
   if(!confirm('Email '+people.length+' invitation(s) for '+role.selectedOptions[0].text+' access?'))return
   const {results}=await invite({space,people})
   const failed=results.filter(r=>!r.ok)
   draw(await admin())
   return failed.length?'Check invitation status for '+failed.map(r=>r.email).join(', '):'Invitations submitted.'
  })
  add(content,'h3','Members · '+data.members.length)
  for(const m of data.members){
   const r=line(),label=add(r,'div',m.name+' · '+m.role.replace('_',' '))
   add(label,'small',m.email+' · '+(m.last_login?'Signed in '+new Date(m.last_login).toLocaleString():'No sign-in recorded'))
   if(m.self||!roles.some(([id])=>id===m.role))continue
   const pick=select(r,'Role for '+m.name,roles,m.role)
   change(r,'Update role','role',()=>m.id,()=>pick.value)
   change(r,'Revoke access','revoke',()=>m.id)
  }
  const buyers=[...new Set(feed.tenders.map(t=>t.buyer))]
  const people=data.members.filter(m=>m.role!=='viewer')
  if(buyers.length&&people.length){
   add(content,'h3','Assign or transfer all listings for a buyer')
   const r=line(),buyer=select(r,'Buyer',buyers.map(b=>[b,b]))
   const assignee=select(r,'Reviewer',people.map(m=>[m.id,m.name+' · '+m.email]))
   change(r,'Assign buyer','assign',()=>assignee.value,()=>buyer.value)
  }
  add(content,'h3','Pending · '+data.pending.length)
  for(const i of data.pending){
   const r=line()
   add(r,'div',i.email+' · '+i.role+' · '+(i.sent?'Expires '+new Date(i.expires).toLocaleDateString():'Delivery unconfirmed'))
   if(roles.some(([id])=>id===i.role))change(r,'Cancel invitation','cancel',()=>i.id)
  }
  if(owner){
   add(content,'h3','New workspace')
   const r=line(),name=add(r,'input')
   name.placeholder='Company name';name.maxLength=100
   add(r,'button','Create workspace').onclick=()=>run(async()=>{
    if(!name.value.trim())throw Error('Enter a company name.')
    await load((await admin('create',null,name.value.trim())).id)
   })
  }
 }
}
