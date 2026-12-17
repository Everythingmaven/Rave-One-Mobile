import {readTransfer} from './transfer.js'
import {receiveTransfer} from './pairing.js'
import {importLibrary,readLibrary} from './library.js'

const $=selector=>document.querySelector(selector)
const status=$('#status'), picker=$('#transfer'), player=$('#player'), audio=$('audio')
let library={tracks:[],crates:[]}, activeId, objectURL, busy=false, cueRequest=0
const time=value=>Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0')
function render() {
  const crateId=$('#crates').value
  const crate=library.crates.find(item=>item.id===crateId)
  const ids=crate?new Set(crate.tracks):null
  const query=$('#search').value.trim().toLowerCase()
  const trackMap=new Map(library.tracks.map(track=>[track.id,track]))
  const source=ids?[...ids].map(id=>trackMap.get(id)).filter(Boolean):library.tracks
  const visible=source.filter(track=>[track.title,track.artist,track.album,track.genre,track.key].join(' ').toLowerCase().includes(query))
  $('#tracks').replaceChildren(...visible.map(track=>{
    const li=document.createElement('li')
    const button=document.createElement('button')
    button.type='button'
    button.setAttribute('aria-pressed',track.id===activeId)
    const title=document.createElement('strong'), detail=document.createElement('small')
    title.textContent=track.title
    detail.textContent=[track.artist,track.bpm&&track.bpm+' BPM',track.key,time(track.duration)].filter(Boolean).join(' · ')
    button.append(title,detail);li.append(button)
    button.addEventListener('click',()=>openTrack(track))
    return li
  }))
}
async function refresh() {
  library=await readLibrary()
  const select=$('#crates'), current=select.value
  select.replaceChildren(new Option('All tracks',''),...library.crates.map(crate=>new Option(crate.name,crate.id)))
  if(library.crates.some(crate=>crate.id===current))select.value=current
  render()
}
function openTrack(track) {
  if(objectURL)URL.revokeObjectURL(objectURL)
  activeId=track.id
  cueRequest++
  objectURL=URL.createObjectURL(track.audio)
  audio.src=objectURL
  $('#playing').textContent=track.title
  const grid=track.beatgrid
  const meta=[track.album,track.genre,track.rating&&track.rating+'/5',grid&&`Beatgrid ${grid.bpm} BPM · first beat ${grid.offset.toFixed(2)} s`]
  $('#details').textContent=meta.filter(Boolean).join(' · ')
  $('#cues').replaceChildren(...track.cues.flatMap((position,index)=>{
    if(position==null)return []
    const button=document.createElement('button')
    button.textContent='Cue '+(index+1)+' · '+time(position)
    button.addEventListener('click',()=>{
      const request=++cueRequest
      const seek=()=>{if(request!==cueRequest)return;audio.currentTime=Math.min(position,Number.isFinite(audio.duration)?audio.duration:position)}
      if(audio.readyState)seek()
      else audio.addEventListener('loadedmetadata',seek,{once:true})
    })
    return [button]
  }))
  player.hidden=false
  render()
}
$('#import').addEventListener('click',()=>picker.click())
picker.addEventListener('change',async()=>{
  const [file]=picker.files
  picker.value=''
  if(file)await receive(()=>saveLibrary(file),'Reading transfer…')
})
const receiveForm=$('#receive')
const pairInput=$('#pair-link')
if(location.hash.startsWith('#receive=')){
  pairInput.value=location.href
  $('#paired').open=true
  history.replaceState(null,'',location.pathname+location.search)
}
receiveForm.addEventListener('submit',async event=>{
  event.preventDefault()
  await receive(()=>receiveTransfer(pairInput.value,saveLibrary),'Receiving library…')
})
async function saveLibrary(file){
  const data=await readTransfer(file)
  status.textContent='Saving audio to this device…'
  await importLibrary(data)
  await refresh()
  status.textContent='Imported '+data.tracks.length+' tracks and '+data.crates.length+' crates.'
}
async function receive(action,message){
  if(busy)return
  busy=true
  const controls=[picker,$('#import'),receiveForm.querySelector('button')]
  controls.forEach(control=>control.disabled=true)
  status.textContent=message
  try {await action()}
  catch(error){
    status.textContent=error.name==='QuotaExceededError'?'This device has too little storage for the transfer.':error.message
  } finally {busy=false;controls.forEach(control=>control.disabled=false)}
}
$('#crates').addEventListener('change',render)
$('#search').addEventListener('input',render)
audio.addEventListener('error',()=>{status.textContent='This device could not play the audio encoding. Try a supported format such as MP3 or WAV.'})
refresh().then(()=>{
  if(library.tracks.length&&!busy)status.textContent=`${library.tracks.length} tracks on this device.`
}).catch(error=>{if(!busy)status.textContent='Local library unavailable: '+error.message})
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
