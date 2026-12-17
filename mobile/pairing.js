export function receiveEndpoint(link,base=location.href) {
  const origin=new URL(base)
  const url=new URL(link,origin)
  if(url.username||url.password||!url.pathname.endsWith('/mobile/'))throw Error('Enter a RAVE ONE transfer link')
  if(url.protocol!=='https:'&&(url.protocol!=='http:'||url.origin!==origin.origin))
    throw Error('A transfer from another server requires an HTTPS link')
  const match=/^#receive=([a-f0-9]{48})$/.exec(url.hash)
  if(!match)throw Error('Enter the complete RAVE ONE transfer link')
  return new URL('/pair/'+match[1],url.origin)
}

export async function receiveTransfer(link,save) {
  const endpoint=receiveEndpoint(link)
  const response=await fetch(endpoint,{credentials:'same-origin',redirect:'error',cache:'no-store'})
  if(!response.ok)throw Error((await response.json().catch(()=>null))?.error||'Download failed')
  await save(await response.blob())
  await fetch(endpoint,{method:'DELETE',credentials:'same-origin',redirect:'error'}).catch(()=>{})
}
