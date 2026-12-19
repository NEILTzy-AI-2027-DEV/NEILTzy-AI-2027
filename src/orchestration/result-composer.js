export function composeResult({answer,task,provider,toolResults=[],warnings=[]}={}) {
 return {success:typeof answer==="string"&&Boolean(answer.trim()),response:typeof answer==="string"?answer:"",task:task||"general",provider:provider||"unknown",toolResults,warnings,authority:"NEILTzy Core"};
}