const registry=new Map();
export function registerTool(name,handler,metadata={}) {
 if(!/^[a-z][a-z0-9_.-]{1,63}$/.test(name)||typeof handler!=="function")throw new TypeError("Invalid tool registration");
 registry.set(name,{name,handler,metadata:{...metadata}});return name;
}
export function getTool(name){return registry.get(name)||null;}
export function listTools(){return [...registry.values()].map(({name,metadata})=>({name,metadata}));}
export async function invokeTool(name,input,context={}) {
 const tool=registry.get(name);if(!tool)return {status:"rejected",error:"tool_not_registered"};
 if(context.allowedTools&&!context.allowedTools.includes(name))return {status:"rejected",error:"permission_denied"};
 try{return {status:"completed",result:await tool.handler(input,context)};}
 catch(error){return {status:"failed",error:error?.message||"tool_failed"};}
}