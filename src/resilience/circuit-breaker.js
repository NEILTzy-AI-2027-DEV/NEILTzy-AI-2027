export function createCircuitBreaker({failureThreshold=3,resetAfterMs=30000,now=()=>Date.now()}={}) {
 let failures=0,openedAt=0;
 return {
  canRequest(){return openedAt===0||now()-openedAt>=resetAfterMs;},
  success(){failures=0;openedAt=0;},
  failure(){failures++;if(failures>=failureThreshold)openedAt=now();},
  state(){return {status:openedAt===0?"closed":now()-openedAt>=resetAfterMs?"half_open":"open",failures};}
 };
}