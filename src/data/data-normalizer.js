export function normalizeText(value,{maxLength=12000,trim=true}={}) {
 if(typeof value!=="string")return {valid:false,value:""};
 const normalized=trim?value.trim():value;return {valid:normalized.length>0,value:normalized.slice(0,Math.max(1,maxLength))};
}
export function normalizeProviderResult(provider,response) {
 return {provider:String(provider||"unknown"),response:typeof response==="string"?response:"",receivedAt:new Date().toISOString()};
}