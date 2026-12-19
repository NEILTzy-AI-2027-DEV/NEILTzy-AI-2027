export function normalizeError(error,{exposeDetails=false}={}) {
 const internal=error?.message||"unknown_error";
 return {success:false,error:exposeDetails?internal:"NEILTzy gagal memproses permintaan.",code:"PROCESSING_ERROR",internalCode:internal};
}