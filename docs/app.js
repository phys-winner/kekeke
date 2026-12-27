import {openAPK} from './apk.js'
import {valid} from './binary.js'
import names from './names.js'
import groups from './profiles.js'
import dates from './dates.js'
import translations from './translations.js'

const el=id=>document.getElementById(id)
const profile=el('profile'),target=el('target'),category=el('category'),lang=el('lang')
const drop=el('drop'),file=el('file'),build=el('build'),save=el('save')
const status=el('status'),progress=document.querySelector('progress')
let apk,busy=false,url,source,t,state='',statusKey='',error=false,resultSize
const defaultProfile={category:'bench',target:'com.antutu.ABenchMark'}
const popular=['com.mobile.legends','com.tencent.ig','com.activision.callofduty.shooter','com.kiloo.subwaysurf','com.miHoYo.GenshinImpact']
const lists={quick:popular,...groups,bench:[...new Set([...groups.evaluation,...groups.arvr])]}
const sections={
  games:['game','game2','pubg','yuanshen'],
  power:['power_app_cfg','SUPER CORE','list60_game','list60','game_app_category_emotion','game_app_category_night','packageForNativeThread']
}
function match(code){
  try{
    const locale=new Intl.Locale(code)
    const base=locale.language
    if(base==='zh') return locale.maximize().script==='Hant'?'zh-Hant':'zh-Hans'
    if(base==='sr' && locale.script==='Latn')return 'sr-Latn'
    if(base==='no') return 'nb'
    if(Object.hasOwn(translations,base))return base
  }catch{}
}
const languages=Object.keys(translations).map(id=>{
  const label=new Intl.DisplayNames([id],{type:'language'}).of(id)
  return [id,label]
}).sort((a,b)=>a[1].localeCompare(b[1]))
lang.add(new Option('',''))
for(const [id,label] of languages)lang.add(new Option(label,id))
try{lang.value=localStorage.getItem('kekeke.language')||''}catch{}
function size(n){
  const small=n<1048576
  return new Intl.NumberFormat(document.documentElement.lang,{maximumFractionDigits:1}).format(n/(small?1024:1048576))+(small?' KiB':' MiB')
}
function renderFile(){
  for(const area of [el('options'),el('info')])area.hidden=!apk
  document.querySelector('.grid').classList.toggle('single',!apk)
  build.hidden=!apk || !!url
  el('privacy').hidden=!apk || !!statusKey
  document.querySelector('.bottom').hidden=!apk && !statusKey
  el('filename').textContent=source?source.name:t.pick
  el('hint').textContent=state==='reading'?t.reading:source?size(source.size)+' · '+t.other:t.drag
  el('original').textContent=apk?.original||t[state||'empty']
  el('original').classList.toggle('loaded',!!apk)
  el('original').dir=apk?'ltr':'auto'
}
function message(key,isError=false){
  statusKey=key
  status.parentElement.classList.toggle('ready',key==='ready')
  el('privacy').hidden=!apk || !!key
  document.querySelector('.bottom').hidden=!apk && !key
  error=isError
  status.textContent=key?t[key]+(key==='working'?' · '+progress.value+'%':key==='ready'?' · '+size(resultSize):''):''
  if(key==='crc')status.textContent+=' (CRC-32)'
  if(key==='invalid')status.textContent+=' (A–Z, a–z, 0–9, _ · ≤ 255)'
  status.classList.toggle('error',error)
}
function order(a,b){
  const first=dates[a]?.date||'9999', second=dates[b]?.date||'9999'
  return first.localeCompare(second)||(names[a]||a).localeCompare(names[b]||b,'en')
}
function profiles(){
  profile.replaceChildren()
  for(const name of [...(lists[category.value]||[])].sort(order)){
    profile.add(new Option(names[name]||name,name))
  }
  el('apps').hidden=category.value==='custom'
  target.readOnly=category.value!=='custom'
}
function language(){
  const id=lang.value||Array.from(navigator.languages||[navigator.language]).map(match).find(Boolean)||'en'
  t=translations[id]
  document.documentElement.lang=id
  document.documentElement.dir=['ar','fa','he','ur'].includes(id)?'rtl':'ltr'
  document.title='kekeke · '+t.title+' APK'
  lang.options[0].textContent=t.auto
  el('langLabel').textContent=languages.find(([code])=>code===id)[1]
  lang.setAttribute('aria-label',t.language)
  for(const node of document.querySelectorAll('[data-i]'))node.textContent=t[node.dataset.i]
  const [before,ports,after]=t.notice.split('|')
  el('before').textContent=before
  el('ports').textContent=ports
  el('after').textContent=after
  const current=category.value||defaultProfile.category
  category.replaceChildren(new Option(t.quick,'quick'),new Option(t.custom,'custom'))
  for(const [section,items] of Object.entries(sections)){
    const group=document.createElement('optgroup')
    group.label=t[section]
    for(const key of items){
      const label=key.replace('game_app_category_','Display · ').replace(/^list/,'SmartFPS · list')
      group.append(new Option((section==='power'?'':t[section]+' · ')+label+' ('+lists[key].length+')',key))
    }
    category.append(group)
    if(section==='games')category.add(new Option(t.bench+' ('+lists.bench.length+')','bench'))
  }
  category.value=current
  profiles()
  profile.value=lists[current]?.includes(target.value)?target.value:''
  renderFile()
  message(statusKey,error)

}
lang.onchange=()=>{
  try{localStorage.setItem('kekeke.language',lang.value)}catch{}
  language()
}
function lock(value){
  busy=value
  for(const control of [profile,target,category,drop,file])control.disabled=value
  build.disabled=value || !apk || !!problem()
}
function problem(){
  if(!valid(target.value))return 'invalid'
  if(apk?.original===target.value)return 'same'
  return ''
}
const historyKey=original=>'kekeke.last.'+original
function restore(original){
  try{
    const saved=JSON.parse(localStorage.getItem(historyKey(original)))
    if(!saved || typeof saved.target!=='string' || typeof saved.category!=='string' ||
       !valid(saved.target) || original===saved.target)return
    const key=saved.category
    if(key!=='custom' && (!Object.hasOwn(lists,key) || !lists[key].includes(saved.target)))return
    if(!Array.from(category.options).some(option=>option.value===key))return
    category.value=key
    profiles()
    if(key!=='custom')profile.value=saved.target
    target.value=saved.target
    el('remembered').hidden=false
  }catch{} // Storage may be disabled or contain a stale record.
}
function remember(original,name,selection){
  try{
    localStorage.setItem(historyKey(original),JSON.stringify({target:name,category:selection}))
  }catch{} // A denied write must not interrupt a download.
}
function refresh(){
  if(url)URL.revokeObjectURL(url)
  url=null
  save.hidden=true
  save.removeAttribute('href')
  save.removeAttribute('download')
  save.textContent=''
  build.hidden=!apk
  const name=target.value
  el('heat').hidden=!(/antutu/i.test(name)||groups.evaluation.includes(name)||groups.arvr.includes(name))
  target.setAttribute('aria-invalid',String(!!problem()))
  const issue=apk?problem():''
  message(issue,!!issue)
  lock(false)
}
category.onchange=()=>{profiles();profile.onchange()}
profile.onchange=()=>{
  el('remembered').hidden=true
  target.value=profile.value
  if(!profile.value)target.focus()
  refresh()
}
target.oninput=()=>{
  el('remembered').hidden=true
  profile.value=lists[category.value]?.includes(target.value)?target.value:''
  refresh()
}
async function select(f){
  if(!f || busy)return
  el('remembered').hidden=true
  category.value=defaultProfile.category
  profiles()
  target.value=defaultProfile.target
  profile.value=target.value
  source=f
  apk=null
  refresh()
  lock(true)
  state='reading'
  renderFile()
  try{
    apk=await openAPK(f)
    restore(apk.original)
    state=''
    refresh()
  }catch(e){
    source=null
    state='empty'
    message(e.message==='crc'?'crc':'bad',true)
  }finally{renderFile();lock(false)}
}
drop.onclick=()=>file.click()
file.onchange=()=>{select(file.files[0]);file.value=''}
drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
drop.ondragleave=()=>drop.classList.remove('over')
drop.ondrop=e=>{e.preventDefault();drop.ondragleave();select(e.dataTransfer.files[0])}
build.onclick=async()=>{
  if(!apk || busy || problem())return
  lock(true)
  progress.hidden=false
  progress.value=3
  message('working')
  try{
    const out=await apk.build(target.value,n=>{
      if(n===progress.value)return
      progress.value=n
      message('working')
    })
    url=URL.createObjectURL(out)
    save.href=url
    save.download=source.name.replace(/\.apk$/i,'')+'-'+target.value+'.apk'
    save.textContent=save.download
    save.hidden=false
    build.hidden=true
    resultSize=out.size
    remember(apk.original,target.value,category.value)
    message('ready')
    save.focus()
  }catch{message('fail',true)}
  finally{lock(false);progress.hidden=true}
}
language()
refresh()
