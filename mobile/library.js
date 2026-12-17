function open() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('rave-one-mobile',1)
    request.onupgradeneeded=()=>{
      request.result.createObjectStore('tracks',{keyPath:'id'})
      request.result.createObjectStore('crates',{keyPath:'id'})
    }
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
}

export async function importLibrary(library) {
  const db=await open()
  try {
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(['tracks','crates'],'readwrite')
      tx.oncomplete=resolve
      tx.onabort=()=>reject(tx.error||Error('Import canceled'))
      try {
        for(const track of library.tracks)tx.objectStore('tracks').put(track)
        for(const crate of library.crates)tx.objectStore('crates').put(crate)
      } catch(error) {
        tx.abort()
        reject(error)
      }
    })
  } finally { db.close() }
}

export async function readLibrary() {
  const db=await open()
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(['tracks','crates'])
      const tracks=tx.objectStore('tracks').getAll(), crates=tx.objectStore('crates').getAll()
      tx.oncomplete=()=>resolve({tracks:tracks.result,crates:crates.result})
      tx.onabort=()=>reject(tx.error)
    })
  } finally { db.close() }
}
