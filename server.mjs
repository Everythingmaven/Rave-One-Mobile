import {createServer} from 'node:http'
import {createServer as createSecureServer} from 'node:https'
import {readFile} from 'node:fs/promises'
import {createRelay} from './pairing/relay.mjs'

const mime={html:'text/html',js:'text/javascript',css:'text/css',png:'image/png',webmanifest:'application/manifest+json'}
export function createRequestHandler(relay) {
  return async (req,res)=>{
    let pathname
    try { ({pathname}=new URL(req.url,'http://localhost')) }
    catch {return res.writeHead(400).end()}
    if(pathname==='/pair'||pathname.startsWith('/pair/')){
      if(!relay)return res.writeHead(503,{'Content-Type':'application/json'}).end(JSON.stringify({error:'Link pairing is disabled on this server.'}))
      return relay.handle(req,res,pathname)
    }
    if(pathname==='/')return res.writeHead(302,{Location:'/mobile/'}).end()
    const path=['/mobile/','/desktop/'].includes(pathname)?pathname.slice(1)+'index.html':pathname.slice(1)
    if(!/^(mobile|desktop)\/[\w.-]+$/.test(path))return res.writeHead(404).end()
    try {
      const body=await readFile(new URL(path,import.meta.url))
      return res.writeHead(200,{'Content-Type':mime[path.split('.').pop()]||'application/octet-stream'}).end(body)
    } catch {res.writeHead(404).end()}
  }
}
if(import.meta.url===new URL(process.argv[1],'file:').href){
  const relay=(process.argv.includes('--pair')||process.env.RAVE_ENABLE_PAIRING==='1')?createRelay():null
  const handler=createRequestHandler(relay)
  const {RAVE_TLS_CERT:cert,RAVE_TLS_KEY:key}=process.env
  if(Boolean(cert)!==Boolean(key))throw Error('Set both RAVE_TLS_CERT and RAVE_TLS_KEY to enable HTTPS')
  const server=cert?createSecureServer({cert:await readFile(cert),key:await readFile(key)},handler):createServer(handler)
  server.requestTimeout=10*60*1000
  server.listen(Number(process.env.PORT||3000),process.env.RAVE_BIND||'127.0.0.1')
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{
    server.closeAllConnections()
    server.close(async()=>{await relay?.close()})
  })
}
