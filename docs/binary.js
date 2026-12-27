export const bytes = (...values) => Uint8Array.of(...values)
export const utf = s => new TextEncoder().encode(s)
export function join(...parts) {
  const out = new Uint8Array(parts.reduce((n,p)=>n+p.length,0))
  let pos=0
  for(const p of parts){ out.set(p,pos); pos+=p.length }
  return out
}
export const word = n => bytes(n,n>>>8,n>>>16,n>>>24)
export const half = n => bytes(n,n>>>8)
export const u16 = (b,i) => new DataView(b.buffer,b.byteOffset,b.length).getUint16(i,true)
export const u32 = (b,i) => new DataView(b.buffer,b.byteOffset,b.length).getUint32(i,true)
export function check(ok,msg='Неверная структура APK или манифеста.'){ if(!ok) throw Error(msg) }
export const valid = s => s.length<=255 && /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(s)
