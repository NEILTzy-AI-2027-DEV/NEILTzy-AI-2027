export async function withTimeout(operation,ms=15000,label="operation") {
 if(typeof operation!=="function")throw new TypeError("operation must be a function");
 const controller=new AbortController();let timer;
 try{return await Promise.race([operation(controller.signal),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error(label+"_timeout"));},Math.max(1,ms));})]);}
 finally{clearTimeout(timer);}
}