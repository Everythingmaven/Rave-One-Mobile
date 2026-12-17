import {exportMobileLibrary,saveTransfer} from './mobile-export.js'

export function mountMobileTransfer(container, options) {
  const button = document.createElement('button')
  button.textContent = 'Export to RAVE Mobile'
  const status = document.createElement('p')
  status.setAttribute('role','status')
  container.append(button,status)
  button.addEventListener('click',async()=>{
    button.disabled = true
    status.textContent = 'Preparing audio and library…'
    try {
      const result = await exportMobileLibrary(typeof options === 'function' ? options() : options)
      if (result.file) saveTransfer(result.file)
      const skipped = [...result.missing,...result.unavailable]
      status.textContent = (result.file ? `Packaged ${result.trackCount} tracks in ${result.crateCount} crates.` : 'No tracks with audio to transfer.')+
        (skipped.length ? ' Skipped '+skipped.map(track=>track.title).join(', ')+'.' : '')
    } catch(error) { status.textContent = 'Export failed: '+error.message }
    finally { button.disabled = false }
  })
}
