import {exportMobileLibrary,saveTransfer} from './mobile-export.js'

const form=document.querySelector('#export')
const status=document.querySelector('#status')
const fileKey=(name,size)=>JSON.stringify([name,size])
form.addEventListener('submit',async(event)=>{
  event.preventDefault()
  const [backup]=document.querySelector('#backup').files
  const originals=[...document.querySelector('#originals').files]
  const buttons=[...form.querySelectorAll('button')]
  const pairing=event.submitter?.value==='pair'
  buttons.forEach(button=>button.disabled=true)
  document.querySelector('#pair-result').hidden=true
  status.textContent='Preparing library and audio…'
  try {
    if(backup.size>12*1024*1024)throw Error('Library backup exceeds 12 MB')
    const data=JSON.parse(await backup.text())
    if(!Array.isArray(data?.tracks)||!Array.isArray(data?.playlists))throw Error('Choose a RAVE ONE Studio Suite metadata backup')
    const files=new Map()
    for(const file of originals){
      const key=fileKey(file.name,file.size)
      files.set(key,files.has(key)?null:file)
    }
    const result=await exportMobileLibrary({
      tracks:data.tracks,crates:data.playlists,
      readCues:id=>data.cues&&Object.hasOwn(data.cues,id)?data.cues[id]:[],
      getAudio:track=>files.get(fileKey(track.file,track.size))
    })
    if(result.file&&pairing){
      status.textContent='Preparing the private link…'
      const response=await fetch('/pair',{method:'POST',headers:{'X-RAVE-Transfer':'1'},body:result.file})
      const reply=await response.json()
      if(!response.ok)throw Error(reply.error||'Could not create a pairing link')
      const link=new URL('/mobile/',location.origin)
      link.hash='receive='+reply.token
      document.querySelector('#pair-link').value=link.href
      document.querySelector('#pair-result').hidden=false
    }else if(result.file)saveTransfer(result.file)
    const skipped=[...result.missing,...result.unavailable]
    status.textContent=(result.file?`Packaged ${result.trackCount} tracks and ${result.crateCount} crates.`:'No matching audio files.')+
      (skipped.length?' Skipped '+skipped.map(track=>track.title).join(', ')+'.':'')+
      (result.file&&pairing?' Open the link on your phone within 15 minutes.':'')
  } catch(error){status.textContent='Export failed: '+error.message}
  finally{buttons.forEach(button=>button.disabled=false)}
})

document.querySelector('#copy-link').addEventListener('click',async()=>{
  const link=document.querySelector('#pair-link')
  try{await navigator.clipboard.writeText(link.value);status.textContent='Private link copied.'}
  catch{link.select();status.textContent='Select and copy the link.'}
})
