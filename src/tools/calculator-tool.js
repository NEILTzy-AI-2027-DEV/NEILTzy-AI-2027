import {calculateDeterministically} from "../engines/mathematics-engine.js";
export async function calculatorTool({expression}={}) {
 if(typeof expression!=="string")return {status:"invalid_input"};
 return calculateDeterministically(expression);
}