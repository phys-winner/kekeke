import test from './test-key.js'
import {bytes,join,utf,word,check} from './binary.js'

const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const lp=b=>join(word(b.length),b)
const long=n=>join(word(n),word(0))
const hash=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b))
const algorithm={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}
const sign=async (key,b)=>new Uint8Array(await crypto.subtle.sign(algorithm,key,b))

async function identity(){
  const key=await crypto.subtle.importKey('pkcs8',decode(test.pkcs8),algorithm,false,['sign'])
  return {key,cert:decode(test.der),spki:decode(test.spki)}
}

// v2 and v3 share a content digest computed before shifting the directory.
export async function signed(local,central,eocd,progress){
  check(globalThis.crypto?.subtle,'Откройте сайт через HTTPS или localhost.')
  const chunks=[], step=1048576
  let processed=0
  const total=local.size+central.size+eocd.length
  progress('SHA-256',0,total)
  for(const section of [local,central,new Blob([eocd])]){
    for(let i=0;i<section.size;i+=step){
      const data=new Uint8Array(await section.slice(i,i+step).arrayBuffer())
      chunks.push(await hash(join(bytes(0xa5),word(data.length),data)))
      processed+=data.length
      progress('SHA-256',processed,total)
    }
  }

  const digest=await hash(join(bytes(0x5a),word(chunks.length),...chunks))
  progress('RSA')
  const {key,cert,spki}=await identity()
  const record=b=>lp(lp(join(word(0x103),lp(b))))
  async function scheme(id,range,attributes){
    const payload=join(record(digest),lp(lp(cert)),range,lp(attributes))
    const signer=join(lp(payload),range,record(await sign(key,payload)),lp(spki))
    const value=lp(lp(signer))
    return join(long(value.length+4),word(id),value)
  }
  // v2 announces v3 to guard against stripping. No rotation or extra signer.
  const v2=await scheme(0x7109871a,bytes(),lp(join(word(0xbeeff00d),word(3))))
  const v3=await scheme(0xf05368c0,join(word(28),word(0x7fffffff)),bytes())
  const pair=join(v2,v3)
  const size=long(pair.length+24)
  const block=join(size,pair,size,utf('APK Sig Block 42'))
  check(local.size+block.length+central.size+eocd.length<2**32,'ZIP64 не поддерживается.')
  eocd.set(word(local.size+block.length),16)
  return new Blob([local,block,central,eocd],{type:'application/vnd.android.package-archive'})
}
