export async function runUnitChecks(checks=[]) {
 const results=[];
 for(const check of checks){try{const value=await check.run();results.push({name:check.name,status:value===false?"failed":"passed"});}
 catch(error){results.push({name:check.name,status:"failed",error:error?.message||"check_failed"});}}
 return {status:results.every(r=>r.status==="passed")?"passed":"failed",passed:results.filter(r=>r.status==="passed").length,failed:results.filter(r=>r.status==="failed").length,results};
}