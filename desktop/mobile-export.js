import {createTransfer} from '../mobile/transfer.js'

export async function exportMobileLibrary({tracks, crates, readCues, getAudio, crateIds, includeUnfiled=true}) {
  const selected = crateIds ? crates.filter(crate=>crateIds.includes(crate.id)) : crates
  const members = new Set(selected.flatMap(crate=>crate.tracks))
  const entries = [], missing = [], unavailable = []
  for (const track of tracks) {
    if (!includeUnfiled && !members.has(track.id)) continue
    const audio = await getAudio(track)
    if (!audio?.size) {
      const skipped = track.demo === undefined ? missing : unavailable
      skipped.push({id:track.id,title:track.title})
      continue
    }
    const cues = readCues(track.id)
    entries.push({audio,track:{
      id:track.id,title:track.title,artist:track.artist,album:track.album,genre:track.genre,
      bpm:track.bpm,key:track.key,duration:track.duration,rating:track.rating,
      estimatedBpm:track.estimatedBpm===true,estimatedKey:track.estimatedKey===true,
      file:track.file,mime:audio.type, cues:Array.from(cues || []).slice(0,8).map(value=>
        Number.isFinite(value)&&value>=0&&value<=track.duration?value:null),
      beatgrid:track.beatgrid ?? (track.bpm ? {bpm:track.bpm,offset:0} : null)
    }})
  }
  const included = new Set(entries.map(({track})=>track.id))
  const exported = selected.map(crate=>({id:crate.id,name:crate.name,tracks:[...new Set(crate.tracks.filter(id=>included.has(id)))]}))
  const file = entries.length ? createTransfer(entries,exported) : null
  return {file,missing,unavailable,trackCount:entries.length,crateCount:exported.length}
}

export function saveTransfer(file) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = 'RAVE-ONE-Library.ravetransfer'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
