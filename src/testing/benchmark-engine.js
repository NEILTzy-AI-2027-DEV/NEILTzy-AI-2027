export function scoreBenchmark(cases=[]) {
 const results=cases.map(item=>({id:item.id,passed:item.expected===item.actual,weight:Number.isFinite(item.weight)&&item.weight>0?item.weight:1}));
 const total=results.reduce((n,x)=>n+x.weight,0),earned=results.filter(x=>x.passed).reduce((n,x)=>n+x.weight,0);
 return {status:results.length?"scored":"no_cases",score:total?Number((earned/total*100).toFixed(2)):0,passed:results.filter(x=>x.passed).length,total:results.length,results};
}