export function validateObject(value,requiredFields=[]) {
 const errors=[];if(!value||typeof value!=="object"||Array.isArray(value))return {valid:false,errors:["expected_object"]};
 for(const field of requiredFields)if(!(field in value))errors.push("missing:"+field);
 return {valid:errors.length===0,errors};
}