
const get=id=>document.getElementById(id)
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
function field(){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,2)
 canvas.width=w*d;canvas.height=h*d;ctx.scale(d,d)
 const Y=(x,i)=>h*(.75+.15*i-.13*Math.sin(5*x-1+i*2)-.22*Math.exp(-((x-.82+i*.12)**2)*35)+.04*Math.sin(x*10+i*5))
 for(let i=0;i<94;i++){
  let t=i/94
  ctx.fillStyle='rgba('+(100-72*t)+','+(255-95*t)+','+(204+51*t)+','+(.85-.72*t)+')'
  for(let x=0;x<w;x+=5)ctx.fillRect(x,Y(x/w,t),1.7,1.7)
 }
 for(const x of [.18,.52,.83]){
  const y=Y(x,0)
  ctx.strokeStyle='#72eac956';ctx.beginPath();ctx.moveTo(x*w,y-h*.12);ctx.lineTo(x*w,y+h*.16);ctx.stroke()
  for(const r of [18,9,4]){ctx.beginPath();ctx.arc(w*x,y,r,0,Math.PI*2);ctx.fillStyle=r===4?'#bcffdc':'#63ffc22a';ctx.fill()}
 }
}
const observer=new ResizeObserver(field);observer.observe(canvas)
function reveal(yes){
 get('pass').type=yes?'text':'password'
 get('show').textContent=yes?'Hide':'Show'
 get('show').setAttribute('aria-label',get('show').textContent+' password')
}
document.querySelector('#show').onclick=()=>reveal(get('pass').type==='password')


import {dashboard} from './view.js?v=signals4'
const {url,key}=window.RADAR||{}
let token='',timer
const page=new URL('.',location.href).href
const fragment=new URLSearchParams(location.hash.slice(1))
if(location.hash)history.replaceState(null,'',page)
const configured=/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)&&/^sb_publishable_[\w-]+$/.test(key)
function exit(message=''){
 clearTimeout(timer)
 if(message)sessionStorage.setItem('radar-notice',message)
 const old=token
 token=''
 document.body.replaceChildren()
 if(old)fetch(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+old},keepalive:true,redirect:'error'}).catch(()=>{})
 location.replace(page)
}
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
async function rpc(name,args={}){
 const result=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',cache:'no-store',redirect:'error',
  headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(args)})
 if(result.status===401||result.status===403){
  exit('Your session ended or this account lacks access. Sign in again.')
  throw Error('Access denied')
 }
 if(!result.ok)throw Error(result.status===409?'This buyer has already been claimed. Refresh the queue.':'Request failed. Check the review window and refresh.')
 return result.status===204?null:result.json()
}
const msg=get('msg')
msg.textContent=sessionStorage.getItem('radar-notice')||''
sessionStorage.removeItem('radar-notice')
get('entry').onsubmit=async event=>{
 event.preventDefault()
 const btn=get('submitBtn')
 btn.disabled=true
 const body=JSON.stringify({email:get('user').value.trim(),password:get('pass').value})
 get('pass').value=''
 reveal(false)
 try{
  if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key))throw Error('Setup pending')
  msg.textContent='Signing in…'
  const r=await fetch(url+'/auth/v1/token?grant_type=password',{method:'POST',redirect:'error',cache:'no-store',headers:{apikey:key,'Content-Type':'application/json'},body})
  if(!r.ok){msg.textContent=r.status===429?'Too many attempts. Please wait.':'Check your email and password.';return}
  const auth=await r.json()
  token=auth.access_token
  timer=setTimeout(()=>exit('Session expired. Sign in to continue.'),auth.expires_in*1000)
  const feed=await rpc('radar_read')
  const view=await fetch('./view.html?v=signals4',{redirect:'error',cache:'no-store'})
  if(!view.ok)throw Error()
  const layout=await view.text()
  observer.disconnect();document.getElementById('loginStyle').remove()
  function mount(data){
   if(!token)return
   document.body.innerHTML=layout
   dashboard(data,rpc,exit,mount,async details=>{
    const response=await fetch(url+'/functions/v1/radar-invite',{method:'POST',redirect:'error',
     headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(details)})
    if(!response.ok)throw Error('Invitations unavailable. Check access and email setup.')
    return response.json()
   },auth.user?.id)
  }
  mount(feed)
 }catch(err){
  if(token)exit('Unable to load the workspace. Check the data sync and sign in again.')
  else msg.textContent=err.message==='Setup pending'?'Supabase setup is pending.':'Unable to connect. Please retry.'
 }finally{btn.disabled=false}
}
const forgot=get('forgot')
if(!configured){
 get('entry').querySelectorAll('button,input').forEach(control=>control.disabled=true)
 get('entry').querySelector('h2').textContent='Workspace setup'
 get('entry').querySelector('p').textContent='Sign-in will open once the workspace is connected.'
 get('submitBtn').textContent='Sign-in unavailable'
 forgot.hidden=true
}
forgot.onclick=async()=>{
 if(!get('user').reportValidity())return
 if(!configured){msg.textContent='Supabase setup is pending.';return}
 forgot.disabled=true
 try{
  const response=await fetch(url+'/auth/v1/recover?redirect_to='+encodeURIComponent(page),{
   method:'POST',redirect:'error',headers:{apikey:key,'Content-Type':'application/json'},
   body:JSON.stringify({email:get('user').value.trim()})})
  if(!response.ok)throw Error()
  msg.textContent='If the account is eligible, check your inbox for a reset link.'
 }catch{msg.textContent='Reset unavailable. Please retry later.'}
 finally{forgot.disabled=false}
}
if(fragment.has('error'))msg.textContent='This link is invalid or expired. Request a new link.'
if(configured&&fragment.has('access_token')&&['invite','recovery','magiclink'].includes(fragment.get('type'))){
 token=fragment.get('access_token')
 fragment.delete('access_token')
 fragment.delete('refresh_token')
 const reset=fragment.get('type')!=='magiclink'
 if(!reset)exit('Invitation confirmed. Sign in to open your workspace.')
 else{
  forgot.hidden=true
  document.querySelector('h2').textContent='Set your password'
  document.querySelector('#entry p').textContent='Confirm your email and choose at least 16 characters.'
  get('pass').minLength=16
  get('pass').autocomplete='new-password'
  get('submitBtn').textContent='Save password'
  get('entry').onsubmit=async e=>{
   e.preventDefault()
   const headers={apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'}
   get('submitBtn').disabled=true
   try{
    const user=await fetch(url+'/auth/v1/user',{headers,redirect:'error',cache:'no-store'})
    if(!user.ok||(await user.json()).email.toLowerCase()!==get('user').value.trim().toLowerCase())throw Error()
    const result=await fetch(url+'/auth/v1/user',{headers,redirect:'error',method:'PUT',body:JSON.stringify({password:get('pass').value})})
    if(!result.ok)throw Error()
    exit('Password saved. Sign in to continue.')
   }catch{
    msg.textContent='Check the email and password or request a fresh link.'
    get('submitBtn').disabled=false
   }
  }
 }
}
