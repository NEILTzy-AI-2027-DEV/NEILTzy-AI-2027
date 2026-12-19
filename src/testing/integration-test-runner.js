export async function runIntegrationScenario({name="scenario",steps=[]}={}) {
 const results=[];
 for(const step of steps){try{const value=await step.run();results.push({name:step.name,status:"passed",value});}
 catch(error){results.push({name:step.name,status:"failed",error:error?.message||"step_failed"});break;}}
 return {name,status:results.every(x=>x.status==="passed")?"passed":"failed",results};
}