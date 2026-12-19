export function checkQuota({used=0,limit=0,requested=0}={}) {
 if([used,limit,requested].some(v=>!Number.isFinite(v)||v<0))return {allowed:false,reason:"invalid_quota_values"};
 const remaining=Math.max(0,limit-used);return {allowed:requested<=remaining,used,limit,requested,remaining:Math.max(0,remaining-requested)};
}