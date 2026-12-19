export async function runWorkflow({steps=[],context={},executeStep,shouldStop=()=>false}={}) {
 if(!Array.isArray(steps)||typeof executeStep!=="function")return {status:"invalid",results:[]};
 const results=[];
 for(let index=0;index<Math.min(steps.length,20);index++){
  if(shouldStop(context,results))return {status:"stopped",results};
  const step=steps[index];
  try{const result=await executeStep(step,{...context,previousResults:results});results.push({index,step,status:"completed",result});}
  catch(error){results.push({index,step,status:"failed",error:error?.message||"step_failed"});return {status:"failed",results};}
 }
 return {status:"completed",results};
}