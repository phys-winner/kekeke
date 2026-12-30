import names from './names.js'
import dates from './dates.js'
import groups from './profiles.js'
import oneplus from './oneplus.js'
import {valid} from './binary.js'

const popular=['com.mobile.legends','com.tencent.ig','com.activision.callofduty.shooter','com.kiloo.subwaysurf','com.miHoYo.GenshinImpact']

const hyper={
  games:['game','game2','pubg','yuanshen'],
  power:['power_app_cfg','SUPER CORE','list60_game','list60','game_app_category_emotion','game_app_category_night','packageForNativeThread']
}
const plus='OnePlus · '
const sections={
  HyperOS:hyper,
  OnePlus:{
    games:['thermal_control','Game Space'],
    power:['refresh_rate · 7','refresh_rate · 4','refresh_rate · 3','ColorX']
  }
}
export const lists={quick:popular,...groups,bench:[...new Set([...groups.evaluation,...groups.arvr])]}
for(const [key,list] of Object.entries(oneplus))lists[plus+key]=list
const known={
  HyperOS:new Set([...Object.values(hyper).flat(),'bench'].flatMap(key=>lists[key])),
  OnePlus:new Set(Object.values(oneplus).flat())
}
const brandOf=key=>key.startsWith(plus)?'OnePlus':'HyperOS'
const shared=name=>known.HyperOS.has(name)&&known.OnePlus.has(name)
export function bindCatalog({category,profile,target,remembered,defaultProfile,refresh}){
  let text
  const filters={HyperOS:document.getElementById('hyper'),OnePlus:document.getElementById('plus')}
  for(const box of Object.values(filters))box.onchange=()=>{
    if(!text)return
    categories(text)
    if(category.value==='custom')return
    if(!profile.value)profiles()
    if(profile.value===target.value)return
    remembered.hidden=true
    target.value=profile.value
    refresh()
  }
  function visible(key){
    const list=lists[key]||[]
    if(key==='quick')return list.filter(name=>Object.keys(known).some(brand=>filters[brand].checked&&known[brand].has(name)))
    return filters[brandOf(key)].checked?list:[]
  }
  function order(a,b){
    const first=dates[a]?.date||'9999', second=dates[b]?.date||'9999'
    return first.localeCompare(second)||(names[a]||a).localeCompare(names[b]||b,'en')
  }
  function profiles(){
    profile.replaceChildren()
    for(const name of [...visible(category.value)].sort(order)){
      profile.add(new Option((names[name]||name)+(shared(name)?' ⭐':''),name))
    }
    document.getElementById('apps').hidden=category.value==='custom'
    target.readOnly=category.value!=='custom'
  }
  function categories(t){
    text=t
    const current=category.value||defaultProfile.category
    category.replaceChildren(new Option(t.custom,'custom'))
    if(visible('quick').length)category.prepend(new Option(t.quick,'quick'))
    for(const [brand,parts] of Object.entries(sections)){
      if(!filters[brand].checked)continue
      const prefix=brand==='OnePlus'?plus:''
      for(const [section,items] of Object.entries(parts)){
        const group=document.createElement('optgroup')
        group.label=brand+' · '+t[section]
        for(const item of items){
          const key=prefix+item
          const label=item.replace('game_app_category_','Display · ').replace(/^list/,'SmartFPS · list')
          group.append(new Option(prefix+(section==='power'?'':t[section]+' · ')+label+' ('+lists[key].length+')',key))
        }
        category.append(group)
        if(section==='games'){
          const key=prefix+'bench'
          category.add(new Option(brand+' · '+t.bench+' ('+lists[key].length+')',key))
        }
      }
    }
    category.value=current
    for(const key of ['bench',plus+'bench','custom'])if(category.selectedIndex<0)category.value=key
    profiles()
    profile.value=visible(category.value).includes(target.value)?target.value:''
  }
  const historyKey=original=>'kekeke.last.'+original
  function restore(original){
    try{
      const saved=JSON.parse(localStorage.getItem(historyKey(original)))
      if(!saved || typeof saved.target!=='string' || typeof saved.category!=='string' ||
         !valid(saved.target) || original===saved.target)return
      const key=saved.category
      if(key!=='custom' && (!Object.hasOwn(lists,key) || !lists[key].includes(saved.target)))return
      if(key!=='custom' && !visible(key).includes(saved.target)){
        // An update needs the same package name, so a disabled filter must not hide it.
        for(const box of Object.values(filters))box.checked=true
        categories(text)
      }
      if(!Array.from(category.options).some(option=>option.value===key))return
      category.value=key
      profiles()
      if(key!=='custom')profile.value=saved.target
      target.value=saved.target
      remembered.hidden=false
    }catch{} // Storage may be disabled or contain a stale record.
  }
  function remember(original,name,selection){
    try{
      localStorage.setItem(historyKey(original),JSON.stringify({target:name,category:selection}))
    }catch{} // A denied write must not interrupt a download.
  }
  return {categories,profiles,remember,restore}
}
