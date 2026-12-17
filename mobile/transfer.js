const magic = 'RAVE1TX\n'
const maxManifest = 8 * 1024 * 1024
const text = new TextEncoder()
const decoder = new TextDecoder('utf-8', {fatal:true})
const validId = id => typeof id === 'string' && /^[\w.-]{1,100}$/.test(id)
const label = (value, required=false) => typeof value === 'string' && value.length <= 1024 && (!required || Boolean(value.trim()))
const number = (value,min,max) => Number.isFinite(value) && value >= min && value <= max
const optional = (value, check) => value == null || check(value)

function validate(library, payloadSize) {
  if (!library || library.version !== 1 || !Array.isArray(library.tracks) || !library.tracks.length ||
      !Array.isArray(library.crates) || library.tracks.length > 20000 || library.crates.length > 2000) {
    throw Error('Unsupported or empty RAVE ONE transfer')
  }
  let size = 0
  const seen = new Set()
  for (const track of library.tracks) {
    if (!track || !validId(track.id) || seen.has(track.id) || !label(track.title,true) ||
        !number(track.duration,0.001,86400) || !Number.isSafeInteger(track.bytes) || track.bytes <= 0 ||
        !['artist','album','genre','key','file','mime'].every(key=>optional(track[key],label)) ||
        !optional(track.bpm,value=>number(value,1,999)) || !optional(track.rating,value=>Number.isInteger(value)&&number(value,0,5)) ||
        !Array.isArray(track.cues) || track.cues.length > 8 ||
        track.cues.some(value=>!optional(value,position=>number(position,0,track.duration))) ||
        !optional(track.beatgrid,grid=>number(grid?.bpm,1,999)&&number(grid?.offset,0,track.duration))) {
      throw Error('Invalid track or beatgrid in transfer')
    }
    seen.add(track.id)
    size += track.bytes
    if (!Number.isSafeInteger(size) || size > payloadSize) throw Error('Transfer audio is truncated')
  }
  if (size !== payloadSize) throw Error('Transfer audio length does not match the manifest')
  const crateIds = new Set()
  for (const crate of library.crates) {
    if (!crate || !validId(crate.id) || crateIds.has(crate.id) || !label(crate.name,true) ||
        !Array.isArray(crate.tracks) || crate.tracks.length > library.tracks.length ||
        new Set(crate.tracks).size !== crate.tracks.length || crate.tracks.some(id=>!seen.has(id))) {
      throw Error('Invalid crate in transfer')
    }
    crateIds.add(crate.id)
  }
}

export function createTransfer(entries, crates) {
  const manifest = {version:1,tracks:entries.map(({track,audio})=>({...track,mime:track.mime||audio.type,bytes:audio.size})),crates}
  const size = entries.reduce((sum,{audio})=>sum+audio.size,0)
  validate(manifest,size)
  const json = text.encode(JSON.stringify(manifest))
  if (json.byteLength > maxManifest) throw Error('Transfer manifest is too large')
  const header = new Uint8Array(12)
  header.set(text.encode(magic))
  new DataView(header.buffer).setUint32(8,json.byteLength)
  return new Blob([header,json,...entries.map(entry=>entry.audio)],{type:'application/octet-stream'})
}

export async function readTransfer(file) {
  if (file.size < 12) throw Error('File is too short to be a RAVE ONE transfer')
  const header = await file.slice(0,12).arrayBuffer()
  const bytes = new Uint8Array(header)
  if (!text.encode(magic).every((value,index)=>value===bytes[index])) throw Error('Choose a .ravetransfer file exported by RAVE ONE')
  const length = new DataView(header).getUint32(8)
  if (!length || length > maxManifest || length > file.size-12) throw Error('Invalid transfer manifest size')
  let manifest
  try { manifest = JSON.parse(decoder.decode(await file.slice(12,12+length).arrayBuffer())) }
  catch { throw Error('Invalid transfer manifest') }
  validate(manifest,file.size-12-length)
  let offset = 12+length
  const tracks = manifest.tracks.map(track=>{
    const audio=file.slice(offset,offset+track.bytes,track.mime||'application/octet-stream')
    offset+=track.bytes
    return {...track,audio}
  })
  return {tracks,crates:manifest.crates}
}
