export function createVersionRecord({name,version,contentHash,previousVersion=null}={}) {
 if(!name||!version||!contentHash)return {valid:false,error:"missing_version_metadata"};
 return {valid:true,name,version,contentHash,previousVersion,createdAt:new Date().toISOString()};
}