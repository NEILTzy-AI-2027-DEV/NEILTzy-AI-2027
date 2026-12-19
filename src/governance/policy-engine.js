const HIGH_IMPACT=new Set(["production_deploy","delete_data","send_external_message","spend_money","change_security"]);
export function evaluatePolicy({action,approved=false,permissions=[]}={}) {
 if(!action)return {allowed:false,reason:"missing_action"};
 if(HIGH_IMPACT.has(action)&&approved!==true)return {allowed:false,requiresApproval:true,reason:"explicit_approval_required"};
 if(Array.isArray(permissions)&&permissions.length&&!permissions.includes(action))return {allowed:false,reason:"permission_not_granted"};
 return {allowed:true,requiresApproval:false,reason:"policy_allowed"};
}