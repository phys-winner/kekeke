import names from './names.js'
import dates from './dates.js'
import hyper from './profiles.js'
import oxygen from './oneplus.js'
import {valid} from './binary.js'

const popular=['com.mobile.legends','com.tencent.ig','com.activision.callofduty.shooter','com.kiloo.subwaysurf','com.miHoYo.GenshinImpact']
const pick=(groups,...keys)=>[...new Set(keys.flatMap(key=>groups[key]))]
// Every category keeps one list per firmware, so the switches can filter it.
const lists={
  games:{HyperOS:pick(hyper,'game','game2','pubg','yuanshen'),OxygenOS:pick(oxygen,'thermal_control')},
  // Speedtest measures the network, and OxygenOS limits its frame rate.
  bench:{HyperOS:pick(hyper,'evaluation','arvr').filter(name=>!name.includes('speedtest')),OxygenOS:pick(oxygen,'bench')}
}
// Settings that exist in one firmware only.
const rest=['power_app_cfg','SUPER CORE','game_app_category_emotion','game_app_category_night','packageForNativeThread','Game Space','Refresh Rate','ColorX']
for(const key of rest)lists[key]=oxygen[key]?{OxygenOS:oxygen[key]}:{HyperOS:hyper[key]}
// OxygenOS pins these HyperOS names to 60 Hz.
const capped=new Set(oxygen['60 Hz'])
const known={}
for(const os of ['HyperOS','OxygenOS'])known[os]=new Set(Object.values(lists).flatMap(list=>list[os]||[]))
lists.quick={}
for(const os in known)lists.quick[os]=popular.filter(name=>known[os].has(name))
export const benchmarks=new Set(Object.values(lists.bench).flat())

export function bindCatalog({category,profile,target,remembered,defaultProfile,refresh}){
  let text
  const el=id=>document.getElementById(id)
  const filters={HyperOS:el('hyper'),OxygenOS:el('oxygen')}
  const boxes=Object.values(filters)
  for(const box of boxes)box.onchange=()=>{
    // One firmware always stays on.
    if(!box.checked)boxes.find(other=>other!==box).checked=true
    categories(text)
    if(category.value==='custom')return
    if(!profile.value)profiles()
    if(profile.value===target.value)return
    remembered.hidden=true
    target.value=profile.value
    refresh()
  }
  const all=()=>boxes.every(box=>box.checked)
  function visible(key){
    const list=[...new Set(Object.keys(filters).flatMap(os=>filters[os].checked&&lists[key]?.[os]||[]))]
    return filters.OxygenOS.checked&&!rest.includes(key)?list.filter(name=>!capped.has(name)):list
  }
  const starred=name=>all()&&known.HyperOS.has(name)&&known.OxygenOS.has(name)
  function order(a,b){
    const first=dates[a]?.date||'9999', second=dates[b]?.date||'9999'
    return starred(b)-starred(a)||first.localeCompare(second)||(names[a]||a).localeCompare(names[b]||b,'en')
  }
  function profiles(){
    profile.replaceChildren()
    for(const name of visible(category.value).sort(order)){
      profile.add(new Option((starred(name)?'⭐ ':'')+(names[name]||name),name))
    }
    el('apps').hidden=category.value==='custom'
    target.readOnly=category.value!=='custom'
  }
  function categories(t){
    text=t
    const current=category.value||defaultProfile.category
    const option=(key,label)=>new Option(label+' ('+visible(key).length+')',key)
    const group=document.createElement('optgroup')
    group.label=t.rest
    for(const key of rest)if(visible(key).length)group.append(option(key,key.replace('game_app_category_','Display · ')))
    category.replaceChildren(new Option(t.quick,'quick'),new Option(t.custom,'custom'),
      option('games',t.games),option('bench',t.bench),group)
    category.value=current
    if(category.selectedIndex<0)category.value=defaultProfile.category
    el('both').hidden=!all()
    profiles()
    profile.value=visible(category.value).includes(target.value)?target.value:''
  }
  const historyKey=original=>'kekeke.last.'+original
  function restore(original){
    try{
      const saved=JSON.parse(localStorage.getItem(historyKey(original)))
      if(!saved || typeof saved.target!=='string' || typeof saved.category!=='string' ||
         !valid(saved.target) || original===saved.target)return
      const has=key=>Object.values(lists[key]||{}).some(list=>list.includes(saved.target))
      let key=saved.category
      // The lists were regrouped. An update still needs the name saved under an old category.
      if(key!=='custom' && !has(key))key=Object.keys(lists).find(has)||'custom'
      if(key!=='custom' && !visible(key).includes(saved.target)){
        filters.HyperOS.checked=true
        filters.OxygenOS.checked=!capped.has(saved.target)
        categories(text)
      }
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
