import names from './names.js'
import dates from './dates.js'
import groups from './profiles.js'
import {valid} from './binary.js'

const popular=['com.mobile.legends','com.tencent.ig','com.activision.callofduty.shooter','com.kiloo.subwaysurf','com.miHoYo.GenshinImpact']

const sections={
  games:['game','game2','pubg','yuanshen'],
  power:['power_app_cfg','SUPER CORE','list60_game','list60','game_app_category_emotion','game_app_category_night','packageForNativeThread']
}
export const lists={quick:popular,...groups,bench:[...new Set([...groups.evaluation,...groups.arvr])]}
export function bindCatalog({category,profile,target,remembered,defaultProfile}){
  function order(a,b){
    const first=dates[a]?.date||'9999', second=dates[b]?.date||'9999'
    return first.localeCompare(second)||(names[a]||a).localeCompare(names[b]||b,'en')
  }
  function profiles(){
    profile.replaceChildren()
    for(const name of [...(lists[category.value]||[])].sort(order)){
      profile.add(new Option(names[name]||name,name))
    }
    document.getElementById('apps').hidden=category.value==='custom'
    target.readOnly=category.value!=='custom'
  }
  function categories(t){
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
