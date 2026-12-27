import locales from './translations.js'

let engine,openAPK,valid,groups,lists,catalog
function prepare(){
  return engine??=Promise.all([
    import('./apk.js'),import('./binary.js'),import('./profiles.js'),import('./catalog.js')
  ]).then(([apk,binary,g,c])=>{
    openAPK=apk.openAPK
    valid=binary.valid
    groups=g.default
    lists=c.lists
    catalog=c.bindCatalog({category,profile,target,defaultProfile,remembered:el('remembered')})
  })
}

const el=id=>document.getElementById(id)
const profile=el('profile'),target=el('target'),category=el('category'),lang=el('lang')
const drop=el('drop'),file=el('file'),build=el('build'),save=el('save')
const status=el('status'),progress=document.querySelector('progress')
let apk,busy=false,url,source,t,state='',statusKey='',error=false,resultSize
const defaultProfile={category:'bench',target:'com.antutu.ABenchMark'}
function match(code){
  try{
    const locale=new Intl.Locale(code)
    const base=locale.language
    if(base==='zh') return locale.maximize().script==='Hant'?'zh-Hant':'zh-Hans'
    if(base==='sr' && locale.script==='Latn')return 'sr-Latn'
    if(base==='no') return 'nb'
    if(locales.includes(base))return base
  }catch{}
}
const languages=locales.map(id=>{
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
let stage='',fraction=''
function stageLabel(){
  const label=stage==='reading'?'':stage
  return [label,fraction].filter(Boolean).map(x=>' · '+x).join('')
}
function report(name,current,total){
  const amount=total?Math.floor(100*current/total):null
  const label=amount===null?'':amount+'%'
  if(name===stage && label===fraction)return
  stage=name
  fraction=label
  if(amount===null)progress.removeAttribute('value')
  else progress.value=amount
  message(name==='reading'?'reading':name==='ZIP'?'zip':'working')
}
function message(key,isError=false){
  statusKey=key
  status.parentElement.classList.toggle('ready',key==='ready')
  el('privacy').hidden=!apk || !!key
  document.querySelector('.bottom').hidden=!apk && !key
  error=isError
  status.textContent=key?(key==='zip'?'APK':t[key])+(stage?stageLabel():key==='ready'?' · '+size(resultSize):''):''
  if(key==='crc')status.textContent+=' (CRC-32)'
  if(key==='invalid')status.textContent+=' (A–Z, a–z, 0–9, _ · ≤ 255)'
  status.classList.toggle('error',error)
}
let revision=0
async function language(){
  const token=++revision
  const id=lang.value||Array.from(navigator.languages||[navigator.language]).map(match).find(Boolean)||'en'
  let next
  try{next=(await import('./lang/'+id+'.js')).default}
  catch{
    if(token!==revision)return
    if(t){lang.value=document.documentElement.lang;return}
    if(id==='en')throw Error('Missing language module')
    lang.value='en'
    return language()
  }
  if(token!==revision)return
  t=next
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
  renderFile()
  message(statusKey,error)
  if(lists)catalog.categories(t)
}
lang.onchange=()=>{
  language().then(()=>{
    try{localStorage.setItem('kekeke.language',lang.value)}catch{}
  })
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
function refresh(){
  if(url)URL.revokeObjectURL(url)
  url=null
  save.hidden=true
  save.removeAttribute('href')
  save.removeAttribute('download')
  save.textContent=''
  build.hidden=!apk
  if(!groups){message('');return}
  const name=target.value
  el('heat').hidden=!(/antutu/i.test(name)||groups.evaluation.includes(name)||groups.arvr.includes(name))
  target.setAttribute('aria-invalid',String(!!problem()))
  const issue=apk?problem():''
  message(issue,!!issue)
  lock(false)
}
category.onchange=()=>{catalog.profiles();profile.onchange()}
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
  if(!f || busy || !t)return
  el('remembered').hidden=true
  source=f
  apk=null
  refresh()
  lock(true)
  state='reading'
  el('hint').classList.add('active')
  renderFile()
  try{
    await prepare()
    catalog.categories(t)
    category.value=defaultProfile.category
    catalog.profiles()
    target.value=defaultProfile.target
    profile.value=target.value
    apk=await openAPK(f)
    catalog.restore(apk.original)
    state=''
    refresh()
  }catch(e){
    source=null
    state='empty'
    if(!groups)engine=null
    message(!groups?'fail':e.message==='crc'?'crc':'bad',true)
  }finally{el('hint').classList.remove('active');renderFile();lock(false)}
}
drop.onclick=()=>{
  file.click()
  prepare().catch(()=>{engine=null})
}
file.onchange=()=>{select(file.files[0]);file.value=''}
drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
drop.ondragleave=()=>drop.classList.remove('over')
drop.ondrop=e=>{e.preventDefault();drop.ondragleave();select(e.dataTransfer.files[0])}
build.onclick=async()=>{
  if(!apk || busy || problem())return
  lock(true)
  progress.hidden=false
  progress.removeAttribute('value')
  message('zip')
  status.classList.add('active')
  try{
    // Make the busy state visible before starting work, even on a slow phone.
    await new Promise(resolve=>{
      const fallback=setTimeout(resolve,100)
      requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(fallback);resolve()}))
    })
    const out=await apk.build(target.value,report)
    stage=''
    url=URL.createObjectURL(out)
    save.href=url
    save.download=source.name.replace(/\.apk$/i,'')+'-'+target.value+'.apk'
    save.textContent=save.download
    save.hidden=false
    build.hidden=true
    resultSize=out.size
    catalog.remember(apk.original,target.value,category.value)
    message('ready')
    save.focus()
  }catch{stage='';message('fail',true)}
  finally{status.classList.remove('active');lock(false);progress.hidden=true}
}
await language()
drop.disabled=false
refresh()
