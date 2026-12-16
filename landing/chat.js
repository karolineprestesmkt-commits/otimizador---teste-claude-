const log=document.querySelector('#log'),field=document.getElementById('field')
let edit,session,request
const $=id=>document.getElementById(id),headline=$('headline'),entry=$('entry')
function goChat(){$('chat').scrollIntoView({block:'center'});($('talk').hidden?headline:field).focus({preventScroll:true})}
const drafts=['','']
function mode(v){
if(typeof edit==='boolean')drafts[Number(edit)]=headline.value
edit=v
headline.value=drafts[Number(v)]
headline.setCustomValidity('')
$('specs').hidden=v
$('facts').disabled=v
document.querySelectorAll('.modes button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(!v))))
document.querySelector('.row label').textContent=v?'Qual anúncio vamos melhorar?':'Nome do produto'
headline.placeholder=v?'Nome do produto ou SKU':'Ex.: Garrafa térmica'
$('submitTitle').firstChild.textContent=v?'Revisar anúncio ':'Criar anúncio '}
headline.oninput=()=>headline.setCustomValidity('')
entry.onsubmit=e=>{e.preventDefault();let t=headline.value.trim()
if(!t||/^https?:/i.test(t)){headline.setCustomValidity('Informe o nome do produto em texto.');headline.reportValidity();return}
if(request)return
const market=entry.elements.shop.value
const facts=$('facts').value.trim()
const first=edit?['Quero otimizar um anúncio existente.','Marketplace: '+market,'Nome do produto ou SKU: '+t]:['Quero criar um anúncio do zero.','Marketplace: '+market,'Nome do produto: '+t,...(facts?['Ficha técnica: '+facts]:[])]
session=crypto.randomUUID()
log.replaceChildren()
$('editor').hidden=true
$('talk').hidden=false
$('subject').textContent=(edit?'Revisão':'Novo anúncio')+' · '+market
send(first.join('\n'))
goChat()
}
const endpoint='https://rankup.app.n8n.cloud/webhook/478d7e69-562c-4321-946f-c6fefe70ea6e/chat'
const replyForm=document.querySelector('#talk form')
function say(text,me=false){
 const row=document.createElement('div')
 row.textContent=text
 if(me)row.className='me'
 log.append(row)
 log.scrollTop=log.scrollHeight
 return row
}
function parseReply(raw){
 function extract(v){
  if(typeof v==='string')return v
  if(Array.isArray(v))return v.map(extract).filter(Boolean).join('\n')
  return v?extract(v.output??v.text??v.response??v.message??v.content):''
 }
 try{return extract(JSON.parse(raw)).trim()}catch{
  const lines=raw.trim().split('\n')
  if(lines.every(l=>l.startsWith('{')))return lines.map(l=>JSON.parse(l)).filter(v=>v.type==='item'||v.type==='chunk').map(extract).join('').trim()
  return raw.startsWith('<')?'':raw.trim()
 }
}
async function send(text){
 if(request||!text)return
 const ctrl=new AbortController()
 request=ctrl
 const timer=setTimeout(()=>ctrl.abort(),120000)
 replyForm.querySelector('button').disabled=true
 say(text,true)
 const pending=say('Aguardando a RANKUP…')
 try{
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'sendMessage',sessionId:session,chatInput:text}),signal:ctrl.signal})
  if(!response.ok)throw Error()
  const answer=parseReply(await response.text())
  if(!answer)throw Error()
  if(request!==ctrl)return
  pending.textContent=''
  answer.replace(/^[ \t]*[*-][ \t]+/gm,'• ').split(/\*\*(.+?)\*\*/g).forEach((part,i)=>{
   const t=part.replace(/\*\*/g,'')
   if(i%2){const b=document.createElement('strong');b.textContent=t;pending.append(b)}else pending.append(t)})
  const copy=document.createElement('button')
  copy.type='button'
  copy.textContent='Copiar resposta'
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(answer.replace(/\*\*/g,''));copy.textContent='Copiado ✓'}catch{copy.textContent='Selecione e copie o texto'}}
  pending.append(document.createElement('br'),copy)
 }catch{
  if(request!==ctrl)return
  pending.textContent='Não foi possível confirmar a resposta do agente. Confira antes de reenviar.'
  if(!field.value)field.value=text
 }finally{
  clearTimeout(timer)
  if(request===ctrl){
   request=null
   replyForm.querySelector('button').disabled=false
   log.scrollTop=Math.min(log.scrollHeight-log.clientHeight,pending.offsetTop)
  }
 }
}
replyForm.onsubmit=e=>{
 e.preventDefault()
 const text=field.value.trim()
 if(!text||request)return
 field.value=''
 send(text)
}
$('reset').onclick=()=>{
 request?.abort()
 request=null
 session=null
 field.value=''
 $('editor').hidden=false
 $('talk').hidden=true
 goChat()
}
mode(true)
