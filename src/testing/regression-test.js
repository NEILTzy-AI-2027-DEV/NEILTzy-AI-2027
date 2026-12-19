export function compareRegression({baseline={},candidate={},keys=Object.keys(baseline)}={}) {
 const differences=keys.filter(key=>JSON.stringify(baseline[key])!==JSON.stringify(candidate[key])).map(key=>({key,baseline:baseline[key],candidate:candidate[key]}));
 return {status:differences.length?"changed":"unchanged",passed:differences.length===0,differences};
}