export async function testChatEndpoint({url,token,message,fetchImpl=globalThis.fetch}={}) {
 if(typeof fetchImpl!=="function"||typeof url!=="string"||typeof message!=="string")return {status:"invalid_test_configuration"};
 const headers={"Content-Type":"application/json"};if(token)headers.Authorization="Bearer "+token;
 try{const response=await fetchImpl(url,{method:"POST",headers,body:JSON.stringify({message})});const body=await response.json();
 return {status:response.ok&&body?.success!==false?"passed":"failed",httpStatus:response.status,success:body?.success===true,provider:body?.provider||null,error:body?.error||null};}
 catch(error){return {status:"failed",error:error?.message||"chat_test_failed"};}
}