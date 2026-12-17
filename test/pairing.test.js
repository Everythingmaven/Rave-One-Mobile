import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {createRequestHandler} from '../server.mjs'
import {createRelay} from '../pairing/relay.mjs'
import {receiveEndpoint,receiveTransfer} from '../mobile/pairing.js'
import {createTransfer,readTransfer} from '../mobile/transfer.js'

test('pairing URLs keep the token in the fragment and require HTTPS off-origin',()=>{
  const token='ab'.repeat(24)
  assert.equal(receiveEndpoint('https://laptop.example/mobile/#receive='+token,'https://app.example/').href,'https://laptop.example/pair/'+token)
  assert.throws(()=>receiveEndpoint('http://laptop.example/mobile/#receive='+token,'https://app.example/'),/HTTPS/)
  assert.throws(()=>receiveEndpoint('https://laptop.example/mobile/#receive=bad','https://app.example/'),/complete/)
})

test('relay protects upload, preserves bytes, and consumes the link after a successful import',async()=>{
  const relay=createRelay({slots:1,maxBytes:1024})
  const server=createServer(createRequestHandler(relay))
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const file=createTransfer([{track:{id:'a',title:'Night',duration:2,cues:[null,.5]},audio:new Blob(['tone'])}],[])
  const upload=(headers={},body=file)=>fetch(origin+'/pair',{method:'POST',headers,body})
  try {
    assert.equal((await upload()).status,403)
    assert.equal((await upload({'X-RAVE-Transfer':'1'},new Uint8Array(1025))).status,413)
    const response=await upload({'X-RAVE-Transfer':'1'})
    assert.equal(response.status,201)
    const {token}=await response.json()
    assert.equal((await upload({'X-RAVE-Transfer':'1'})).status,503)
    const link=origin+'/mobile/#receive='+token
    const base=globalThis.location
    globalThis.location=new URL(origin)
    try {
      await assert.rejects(receiveTransfer(link,()=>{throw Error('Storage quota')}),/Storage quota/)
      await receiveTransfer(link,async blob=>{
        const result=await readTransfer(blob)
        assert.deepEqual(result.tracks[0].cues,[null,.5])
        assert.equal(await result.tracks[0].audio.text(),'tone')
      })
      await assert.rejects(receiveTransfer(link,()=>{}),/already used/)
    } finally {
      if(base===undefined)delete globalThis.location
      else globalThis.location=base
    }
  } finally {
    server.closeAllConnections()
    await new Promise(resolve=>server.close(resolve))
    await relay.close()
  }
})
