import {bytes,utf,join,half,word,u16,u32,check,valid} from './binary.js'

// Keep existing string indices (including the resource map) intact.
export function manifest(input,target){
  const b=input.slice()
  check(u16(b,0)===3 && u32(b,4)===b.length,'Нужен бинарный AndroidManifest.xml.')
  const start=u16(b,2), pool=b.subarray(start,start+u32(b,start+4))
  check(u16(pool,0)===1 && pool.length===u32(pool,4))
  const header=u16(pool,2), count=u32(pool,8), flags=u32(pool,16)
  const data=u32(pool,20), style=u32(pool,24), end=style||pool.length
  const is8=flags&256, decoder=new TextDecoder(is8?'utf-8':'utf-16le')
  const split=header+4*count
  check(split<=data && data<=end && end<=pool.length)
  function string(idx){
    check(idx<count)
    let p=data+u32(pool,header+4*idx)
    function length(){
      if(is8){
        const n=pool[p++]
        return n&128 ? ((n&127)<<8)+pool[p++] : n
      }
      const n=u16(pool,p); p+=2
      if(!(n&32768)) return n
      p+=2
      return (n&32767)*65536+u16(pool,p-2)
    }
    const units=length(), size=is8?length():2*units
    check(p+size<=end)
    return decoder.decode(pool.subarray(p,p+size))
  }
  const offsets=[], extra=[]
  let size=end-data, original
  function replace(pos,value){
    const raw=utf(value)
    check(raw.length<32768)
    const len=n=>n<128?bytes(n):bytes(128|(n>>8),n)
    const item=is8?join(len(value.length),len(raw.length),raw,bytes(0)):
      join(half(value.length),new Uint8Array(new Uint16Array([...Array(value.length)].map((_,i)=>value.charCodeAt(i))).buffer),half(0))
    const index=word(count+offsets.length)
    offsets.push(word(size)); extra.push(item); size+=item.length
    if(u32(b,pos+8)!==0xffffffff) b.set(index,pos+8)
    b.set(index,pos+16)
  }
  const stack=[]
  for(let p=start+pool.length;p<b.length;){
    const next=p+u32(b,p+4)
    check(next>=p+8 && next<=b.length)
    if(u16(b,p)===0x102){
      const ext=p+u16(b,p+2), tag=string(u32(b,ext+4))
      if(!stack.length)check(!original && tag==='manifest')
      stack.push(tag)
      const stride=u16(b,ext+10), total=u16(b,ext+12)
      let a=ext+u16(b,ext+8)
      check(stride>=20 && a+stride*total<=next)
      for(let i=0;i<total;i++,a+=stride){
        if(b[a+15]!==3) continue
        const attr=string(u32(b,a+4)), value=string(u32(b,a+16))
        if(tag==='manifest' && attr==='package' && u32(b,a)===0xffffffff){
          check(!original && valid(value),'Не удалось прочитать имя пакета.')
          original=value
          if(!target)continue
          check(valid(target) && target!==original,'Укажите новое имя пакета.')
          replace(a,target)
        }
        if(!original || !target || u32(b,a)===0xffffffff || string(u32(b,a))!=='http://schemas.android.com/apk/res/android')continue
        const component=['application','activity','activity-alias','service','receiver','provider','instrumentation'].includes(tag)
        if(component && ['name','targetActivity','parentActivityName','backupAgent','appComponentFactory','manageSpaceActivity','zygotePreloadName'].includes(attr)){
          if(value.startsWith('.') || !value.includes('.')) replace(a,original+(value.startsWith('.')?'':'.')+value)
        }

      }
    }
    if(u16(b,p)===0x103)check(stack.pop()===string(u32(b,p+u16(b,p+2)+4)))
    p=next
  }
  check(original && stack.length===0)
  if(!target)return original
  const added=join(...extra,new Uint8Array((-size)&3)), shift=offsets.length*4
  const rebuilt=join(pool.slice(0,split),...offsets,pool.slice(split,end),added,pool.slice(end))
  rebuilt.set(word(rebuilt.length),4); rebuilt.set(word(count+offsets.length),8)
  rebuilt.set(word(flags&~1),16); rebuilt.set(word(data+shift),20)
  if(style) rebuilt.set(word(style+shift+added.length),24)
  const out=join(b.slice(0,start),rebuilt,b.slice(start+pool.length))
  out.set(word(out.length),4)
  return out
}

