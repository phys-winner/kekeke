import {check,word,half,u16,u32,join} from './binary.js'
import {manifest} from './manifest.js'
import {signed} from './sign.js'

async function read(file,pos,n){
  check(pos>=0 && pos+n<=file.size,'Повреждён ZIP.')
  return new Uint8Array(await file.slice(pos,pos+n).arrayBuffer())
}
function crc(data){
  let c=-1
  for(const x of data){
    c^=x
    for(let i=0;i<8;i++) c=(c>>>1)^((c&1)?0xedb88320:0)
  }
  return ~c
}
async function unpack(blob,size){
  const reader=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const out=new Uint8Array(size)
  let pos=0
  while(true){
    const {value,done}=await reader.read()
    if(done) break
    out.set(value,pos); pos+=value.length
  }
  check(pos===size)
  return out
}
// Read through the Android document provider once. Flush bounded batches
// to browser-managed storage so no APK-sized ArrayBuffer is required.
async function snapshot(file,progress){
  const reader=file.stream().getReader(), parts=[]
  let total=0,batch=[],pending=0
  progress('reading',0,file.size)
  try{
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      batch.push(value)
      pending+=value.length
      total+=value.length
      if(pending>=4194304){
        parts.push(new Blob(batch))
        batch=[]
        pending=0
      }
      progress('reading',total,file.size)
    }
    check(total===file.size)
    return new Blob([...parts,...batch])
  }finally{reader.releaseLock()}
}

export async function openAPK(file){
  const start=performance.now()
  const tail=await read(file,Math.max(0,file.size-65557),Math.min(file.size,65557))
  let p=tail.length-22
  while(p>=0 && (u32(tail,p)!==0x06054b50 || p+22+u16(tail,p+20)!==tail.length)) p--
  check(p>=0,'Файл не похож на APK. Выберите целый файл .apk.')
  const e=tail.slice(p), cd=u32(e,16), count=u16(e,10)
  check(!u32(e,4) && count===u16(e,8) && count!==65535 && cd+u32(e,12)===file.size-e.length,'Нужен обычный APK без ZIP64.')
  const table=await read(file,cd,u32(e,12)), entries=[], seen=new Set()
  // Two range reads already tell us whether repeated provider access is costly.
  const slow=performance.now()-start>40
  let xml
  p=0
  for(let i=0;i<count;i++){
    check(u32(table,p)===0x02014b50)
    const n=u16(table,p+28), c=table.slice(p,p+46+n)
    p+=46+n+u16(table,p+30)+u16(table,p+32)
    const name=new TextDecoder().decode(c.slice(46))
    check(!seen.has(name) && !(u16(c,8)&1),'Дубликат или зашифрованная запись в APK.')
    seen.add(name)
    if(/^META-INF\/(MANIFEST\.MF|[^/]+\.(SF|RSA|DSA|EC)|SIG-[^/]+)$/i.test(name)||name==='stamp-cert-sha256') continue
    const off=u32(c,42), method=u16(c,10), len=u32(c,20)
    check(off+30+n+len<=cd && (method===8 || (method===0 && len===u32(c,24))))
    async function content(){
      const h=await read(file,off,30+n)
      check(u32(h,0)===0x04034b50 && u16(h,26)===n && u16(h,8)===method && c.subarray(46).every((x,j)=>h[30+j]===x))
      const pos=off+h.length+u16(h,28)
      check(pos+len<=cd)
      if(name==='AndroidManifest.xml' && !(u16(h,6)&8))check(u32(h,14)===u32(c,16),'crc')
      return file.slice(pos,pos+len)
    }
    if(name==='AndroidManifest.xml'){
      const data=await content()
      xml=method?await unpack(data,u32(c,24)):new Uint8Array(await data.arrayBuffer())
      check((crc(xml)>>>0)===u32(c,16),'crc')
    }
    entries.push({name,content,c})
  }
  check(xml && p===table.length,'AndroidManifest.xml не найден. Нужен отдельный APK.')
  const original=manifest(xml)
  return {original,async build(target,progress){
    if(slow && file instanceof File)file=await snapshot(file,progress)
    progress('ZIP',0,entries.length)
    const updated=manifest(xml,target), parts=[], headers=[]
    let offset=0
    for(const entry of entries){
      const {name}=entry, c=entry.c.slice()
      let data
      if(name==='AndroidManifest.xml'){
        data=new Blob([updated])
        c.set(half(0),10); c.set(word(crc(updated)),16)
        c.set(word(data.size),20); c.set(word(data.size),24)
      }else data=await entry.content()
      // Use explicit sizes, discard old data descriptors and offset-dependent extras.
      c[8]&=~8; c.set(word(0),30); c.set(word(offset),42)
      const h=join(word(0x04034b50),c.slice(6,30),half(0),c.slice(46))
      const align=u16(c,10)?1:name.endsWith('.so')?16384:4
      let padding=(-(offset+h.length))&(align-1)
      while(padding && padding<6) padding+=align
      const extra=new Uint8Array(padding)
      if(padding){
        extra.set(join(half(0xd935),half(padding-4),half(align)))
        h.set(half(padding),28)
      }
      headers.push(c); parts.push(h,extra,data)
      offset+=h.length+padding+data.size
      progress('ZIP',headers.length,entries.length)
    }
    const central=new Blob(headers), end=e.slice()
    end.set(half(headers.length),8); end.set(half(headers.length),10)
    end.set(word(central.size),12); end.set(word(offset),16)
    return signed(new Blob(parts),central,end,progress)
  }}
}

