export function resolveLearningConsent({explicitConsent=false,retainRequested=false}={}) {
 const allowed=explicitConsent===true&&retainRequested===true;
 return {allowed,reason:allowed?"explicit_consent":"consent_not_granted",trainingEligible:false};
}