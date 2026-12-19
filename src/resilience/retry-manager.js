export async function withRetry(operation,{attempts=2,delayMs=100,shouldRetry=()=>true}={}) {
 let lastError;const limit=Math.max(1,Math.min(attempts,4));
 for(let i=0;i<limit;i++){try{return {status:"completed",attempts:i+1,result:await operation(i)};}
 catch(error){lastError=error;if(i+1>=limit||!shouldRetry(error))break;if(delayMs>0)await new Promise(resolve=>setTimeout(resolve,Math.min(delayMs,1000)));}}
 return {status:"failed",attempts:limit,error:lastError?.message||"operation_failed"};
}