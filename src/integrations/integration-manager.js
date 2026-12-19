import {openAIAdapter} from "./openai-adapter.js";
import {geminiAdapter} from "./gemini-adapter.js";
import {cloudflareAdapter} from "./cloudflare-adapter.js";
const adapters={openai:openAIAdapter,gemini:geminiAdapter,cloudflare:cloudflareAdapter};
export function getIntegration(name){return adapters[name]||null;}
export function listIntegrations(){return Object.keys(adapters);}
export async function invokeIntegration(name,input){
 const adapter=getIntegration(name);if(!adapter)return {status:"unavailable",provider:name};
 try{return {status:"completed",provider:name,response:await adapter(input)};}
 catch(error){return {status:"failed",provider:name,error:error?.message||"integration_failed"};}
}