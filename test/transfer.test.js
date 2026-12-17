import test from 'node:test'
import assert from 'node:assert/strict'
import {createTransfer,readTransfer} from '../mobile/transfer.js'
import {exportMobileLibrary} from '../desktop/mobile-export.js'

const audio=new Blob(['example audio'],{type:'audio/wav'})
const track={id:'track-1',title:'Night Signal',artist:'Astra',album:'Night',genre:'Techno',rating:5,bpm:128,key:'8A',duration:99,cues:[0,null,42],beatgrid:{bpm:128,offset:.12}}
const crates=[{id:'set-a',name:'Set A',tracks:[track.id]}]

test('transfer preserves audio bytes, ordered crates, sparse cues, metadata and beatgrid offsets',async()=>{
  const second={...track,id:'track-2',title:'Second'}
  const order=[{...crates[0],tracks:[second.id,track.id]}]
  const output=createTransfer([{track,audio},{track:second,audio}],order)
  const result=await readTransfer(output)
  const {audio:restored,bytes,...metadata}=result.tracks[0]
  assert.deepEqual(metadata,{...track,mime:'audio/wav'})
  assert.equal(restored.type,'audio/wav')
  assert.equal(bytes,audio.size)
  assert.equal(await restored.text(),await audio.text())
  assert.deepEqual(result.crates,order)
})

test('invalid packages fail before import and desktop excludes missing audio',async()=>{
  const output=createTransfer([{track,audio}],crates)
  await assert.rejects(readTransfer(output.slice(0,-1)),/truncated/)
  await assert.rejects(readTransfer(new Blob(['this is not a package'])),/exported by RAVE ONE/)
  assert.throws(()=>createTransfer([{track,audio}],[{...crates[0],tracks:['missing']}]),/Invalid crate/)
  const result=await exportMobileLibrary({
    tracks:[track,{...track,id:'missing'}],crates:[{...crates[0],tracks:[track.id,'missing']}],
    readCues:()=>[3,null,200],getAudio:entry=>entry.id===track.id?audio:null
  })
  assert.equal(result.trackCount,1)
  assert.equal(result.missing[0].id,'missing')
  const imported=await readTransfer(result.file)
  assert.deepEqual(imported.crates,crates)
  assert.deepEqual(imported.tracks[0].cues,[3,null,null])
})
