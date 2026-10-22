export class HevyError extends Error { constructor(public status:number,message:string){super(message)} }
export async function hevyFetch(url:string,init:RequestInit={},attempt=0):Promise<Response> {
  let response:Response
  try { response=await fetch(url,{...init,cache:'no-store',signal:AbortSignal.timeout(20000)}) } catch { throw new HevyError(504,'Hevy did not respond in time. Please retry.') }
  if((response.status===429||response.status>=500)&&attempt<3){
    const retry=response.headers.get('Retry-After'),seconds=retry?Number(retry):NaN
    const delay=retry&&!Number.isFinite(seconds)?Math.max(0,Date.parse(retry)-Date.now()):Number.isFinite(seconds)?seconds*1000:500*2**attempt
    if(delay>8000)throw new HevyError(429,'Hevy is busy. Please wait before syncing again.')
    await new Promise(resolve=>setTimeout(resolve,Math.max(100,delay)))
    return hevyFetch(url,init,attempt+1)
  }
  if(!response.ok)throw new HevyError(response.status,response.status===401||response.status===403?'Hevy did not accept this session. Check your key or sign in again.':response.status===429?'Hevy rate limit reached. Try again shortly.':'Hevy could not complete this request.')
  return response
}
