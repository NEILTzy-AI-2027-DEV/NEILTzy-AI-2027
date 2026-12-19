export function evaluateOutput({ response, expected = null, tests = [] } = {}) {
  const nonEmpty=typeof response==="string"&&response.trim().length>0;
  const checks=[{name:"non_empty",passed:nonEmpty},{name:"test_suite",passed:Array.isArray(tests)&&tests.length>0?tests.every(t=>t?.passed===true):null}];
  return { status:!nonEmpty?"failed":checks[1].passed===true?"tested": "needs_review", checks, factualVerification:"not_performed", trainingApproval:false };
}
