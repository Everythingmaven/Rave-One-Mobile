import {randomBytes} from 'node:crypto'
import {createReadStream,createWriteStream} from 'node:fs'
import {mkdtemp,unlink,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Transform} from 'node:stream'
import {pipeline} from 'node:stream/promises'

const tokenPattern=/^[a-f0-9]{48}$/
const headers={
  'Cache-Control':'no-store',
  'Referrer-Policy':'no-referrer',
  'Access-Control-Allow-Origin':'*',
  'Access-Control-Allow-Methods':'GET, DELETE, OPTIONS',
  'Access-Control-Max-Age':'300'
}
export function createRelay({lifetime=15*60*1000,maxBytes=512*1024*1024,slots=4}={}) {
  const pairs=new Map()
  let directory
  const discard=async(token,entry)=>{
    pairs.delete(token)
    if(entry.path)await unlink(entry.path).catch(()=>{})
  }
  const timer=setInterval(()=>{
    const now=Date.now()
    for(const [token,entry] of pairs)if(entry.ready&&!entry.reading&&entry.expires<=now)void discard(token,entry)
  },30000)
  timer.unref()
  return {
    async handle(req,res,path) {
      const respond=(status,value)=>res.writeHead(status,{...headers,'Content-Type':'application/json'}).end(value?JSON.stringify(value):undefined)
      if(path==='/pair'&&req.method==='POST'){
        if(req.headers['x-rave-transfer']!=='1'||req.headers['sec-fetch-site']==='cross-site')
          return respond(403,{error:'Start pairing from the RAVE ONE exporter.'})
        const bytes=Number(req.headers['content-length'])
        if(!Number.isSafeInteger(bytes)||bytes<12||bytes>maxBytes)
          return respond(413,{error:'The library exceeds this server’s pairing limit. Use a file transfer for larger libraries.'})
        if(pairs.size>=slots)return respond(503,{error:'All pairing slots are busy. Try again after a transfer expires.'})
        const token=randomBytes(24).toString('hex'), entry={bytes}
        pairs.set(token,entry)
        try {
          directory??=mkdtemp(join(tmpdir(),'rave-pair-'))
          entry.path=join(await directory,token)
          let received=0
          const validate=new Transform({
            transform(chunk,_encoding,callback){
              received+=chunk.length
              callback(received>bytes?Error('Transfer exceeded its declared size'):null,chunk)
            }
          })
          await pipeline(req,validate,createWriteStream(entry.path,{flags:'wx',mode:0o600}))
          if(received!==bytes)throw Error('Transfer did not finish')
          entry.expires=Date.now()+lifetime
          entry.ready=true
          return respond(201,{token,expires:entry.expires})
        } catch {
          await discard(token,entry)
          if(!res.destroyed)return respond(400,{error:'Transfer upload did not complete.'})
          return
        }
      }
      const token=path.slice('/pair/'.length)
      if(!path.startsWith('/pair/')||!tokenPattern.test(token))return respond(404,{error:'Pairing link not found'})
      if(req.method==='OPTIONS')return respond(204)
      const entry=pairs.get(token)
      if(!entry?.ready||entry.expires<=Date.now())return respond(404,{error:'Pairing link expired or was already used.'})
      if(req.method==='DELETE'){
        await discard(token,entry)
        return respond(204)
      }
      if(req.method!=='GET')return respond(405)
      if(entry.reading)return respond(409,{error:'A device is already receiving this transfer.'})
      entry.reading=true
      try{
        res.writeHead(200,{...headers,'Content-Type':'application/octet-stream','Content-Length':entry.bytes})
        await pipeline(createReadStream(entry.path),res)
      } catch {res.destroy()}
      finally {entry.reading=false}
    },
    async close(){
      clearInterval(timer)
      if(directory)await rm(await directory,{recursive:true,force:true})
    }
  }
}
