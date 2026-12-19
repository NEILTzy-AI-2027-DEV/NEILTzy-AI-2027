export async function documentTool({text,format="plain"}={}) {
 if(typeof text!=="string"||!text.trim())return {status:"invalid_input"};
 if(!["plain","markdown"].includes(format))return {status:"unsupported_format"};
 return {status:"prepared",format,content:text.slice(0,100000),downloadCreated:false};
}