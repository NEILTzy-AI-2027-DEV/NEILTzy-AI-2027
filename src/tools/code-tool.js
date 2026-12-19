import {inspectCode} from "../engines/coding-engine.js";
export async function codeTool({source}={}) {
 if(typeof source!=="string")return {status:"invalid_input",executed:false};
 return inspectCode(source);
}