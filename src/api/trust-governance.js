import { validateAssetRightsRecord, validateServiceAccessProfile } from "../platform/trust-rights-access.js";

const SOURCE_TYPES = new Set(["official_api_terms","oauth_consent","written_contract","open_license","public_domain_evidence","user_owned_resource","partner_authorization"]);
const DATA_CLASSES = new Set(["public","internal","confidential","restricted"]);
const RIGHTS_BASES = new Set(["owned","licensed","open_license","public_domain","third_party_restricted","unknown"]);
const json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const text = (v, max = 512) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;
const list = (v, max = 20) => Array.isArray(v) && v.length > 0 && v.length <= max && v.every(x => text(x, 160));

async function audit(env, userId, eventType, targetType, targetId, details = {}) {
  await env.DB.prepare(
    "INSERT INTO trust_governance_audit (id,actor_user_id,tenant_id,event_type,target_type,target_id,outcome,details_json,created_at) VALUES (?,?,?,?,?,?,?,?,?)"
  ).bind(crypto.randomUUID(), userId, userId, eventType, targetType, targetId, "accepted_for_review", JSON.stringify(details), new Date().toISOString()).run();
}

async function listOwn(env, userId) {
  const [grants, assets] = await Promise.all([
    env.DB.prepare("SELECT id,resource_id,service_name,grantor,source_type,evidence_ref,actions_json,purposes_json,data_class,starts_at,expires_at,status,verified,created_at,updated_at,revoked_at FROM trust_access_grants WHERE owner_user_id=? ORDER BY updated_at DESC LIMIT 100").bind(userId).all(),
    env.DB.prepare("SELECT id,asset_type,title,rights_holder,rights_basis,provenance_ref,license_id,permitted_uses_json,commercial_use,commercial_use_cleared,review_status,created_at,updated_at FROM trust_asset_records WHERE owner_user_id=? ORDER BY updated_at DESC LIMIT 100").bind(userId).all()
  ]);
  return { grants: grants.results || [], assets: assets.results || [] };
}

async function createGrant(request, env, userId) {
  let body;
  try { body = await request.json(); } catch { return json({ success: false, error: "JSON body tidak valid." }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ success:false,error:"JSON body harus berupa objek." },400);
  const profile = {
    serviceId: body.serviceId,
    serviceName: body.serviceName,
    accessMethod: body.accessMethod,
    termsUrl: body.termsUrl,
    authorizationServer: body.authorizationServer,
    scopes: body.scopes,
    allowedOperations: body.actions,
    credentialMode: body.credentialMode || "none"
  };
  if (!text(body.serviceId, 128) || !text(body.serviceName, 200) || !list(body.actions, 20)) return json({ success:false,error:"Identitas layanan dan daftar operasi wajib valid." },400);
  for (const candidate of [body.termsUrl, body.authorizationServer].filter(Boolean)) {
    try { if (new URL(candidate).protocol !== "https:") throw new Error("https required"); }
    catch { return json({ success:false,error:"Referensi layanan dan authorization server harus URL HTTPS yang valid." },400); }
  }
  const profileCheck = validateServiceAccessProfile(profile);
  if (!profileCheck.valid) return json({ success: false, error: "Profil layanan belum memenuhi kebijakan.", details: profileCheck.errors }, 400);
  if (!SOURCE_TYPES.has(body.sourceType)) return json({ success: false, error: "Sumber otorisasi tidak dikenal." }, 400);
  if (!text(body.grantor, 200) || !text(body.evidenceRef, 1000)) return json({ success: false, error: "Nama pemberi izin dan referensi bukti wajib diisi." }, 400);
  if (!list(body.purposes, 10)) return json({ success: false, error: "Tujuan penggunaan harus dinyatakan secara eksplisit." }, 400);
  if (body.accessMethod === "oauth" && (!list(body.scopes, 20) || body.scopes.some(scope => scope === "*"))) return json({ success:false,error:"OAuth memerlukan scope spesifik tanpa wildcard." },400);
  const startsAt = body.startsAt ? Date.parse(body.startsAt) : Date.now();
  const expiresAt = body.expiresAt ? Date.parse(body.expiresAt) : NaN;
  if (!Number.isFinite(startsAt) || !Number.isFinite(expiresAt) || expiresAt <= startsAt || expiresAt <= Date.now()) return json({ success:false,error:"Masa berlaku izin harus valid dan memiliki tanggal kedaluwarsa di masa depan." },400);
  if (!DATA_CLASSES.has(body.dataClass || "public")) return json({ success: false, error: "Klasifikasi data tidak valid." }, 400);
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const resourceId = "service:" + body.serviceId;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO trust_access_grants (id,owner_user_id,tenant_id,resource_id,service_name,grantor,source_type,evidence_ref,actions_json,purposes_json,data_class,starts_at,expires_at,status,verified,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'pending_review',0,?,?)")
      .bind(id,userId,userId,resourceId,body.serviceName.trim(),body.grantor.trim(),body.sourceType,body.evidenceRef.trim(),JSON.stringify(body.actions),JSON.stringify(body.purposes),body.dataClass || "public",new Date(startsAt).toISOString(),new Date(expiresAt).toISOString(),now,now),
    env.DB.prepare("INSERT INTO trust_governance_audit (id,actor_user_id,tenant_id,event_type,target_type,target_id,outcome,details_json,created_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(crypto.randomUUID(),userId,userId,"grant.submitted","access_grant",id,"pending_independent_review",JSON.stringify({sourceType:body.sourceType,serviceId:body.serviceId}),now)
  ]);
  return json({ success: true, grant: { id, status: "pending_review", verified: false }, message: "Permohonan izin tersimpan. Belum memberi akses sampai diverifikasi secara independen." }, 201);
}

async function createAsset(request, env, userId) {
  let body;
  try { body = await request.json(); } catch { return json({ success: false, error: "JSON body tidak valid." }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ success:false,error:"JSON body harus berupa objek." },400);
  const rightsBasis = body.rightsBasis;
  if (!RIGHTS_BASES.has(rightsBasis)) return json({ success: false, error: "Dasar hak aset tidak valid." }, 400);
  if (body.commercialUse === true) return json({ success:false,error:"Penggunaan komersial harus menunggu pemeriksaan dan bukti hak terpisah." },403);
  const record = {
    assetId: crypto.randomUUID(), assetType: body.assetType, title: body.title,
    rightsHolder: body.rightsHolder, rightsBasis, provenanceRef: body.provenanceRef,
    licenseId: body.licenseId, licenseEvidenceRef: body.licenseEvidenceRef,
    publicDomainEvidenceRef: body.publicDomainEvidenceRef, permittedUses: body.permittedUses,
    commercialUse: body.commercialUse === true, commercialUseCleared: body.commercialUseCleared === true
  };
  if (!list(body.permittedUses, 20)) return json({ success:false,error:"Daftar penggunaan aset wajib eksplisit." },400);
  const checked = validateAssetRightsRecord(record);
  if (!checked.valid) return json({ success: false, error: "Catatan hak aset belum lengkap atau belum bersih.", details: checked.errors }, 400);
  for (const [key,value,max] of [["assetType",body.assetType,80],["title",body.title,240],["rightsHolder",body.rightsHolder,240],["provenanceRef",body.provenanceRef,1000]]) {
    if (!text(value,max)) return json({ success:false,error:"Field " + key + " tidak valid." },400);
  }
  const now = new Date().toISOString(), id = record.assetId;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO trust_asset_records (id,owner_user_id,asset_type,title,rights_holder,rights_basis,provenance_ref,license_id,license_evidence_ref,permitted_uses_json,commercial_use,commercial_use_cleared,review_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'pending_review',?,?)")
      .bind(id,userId,body.assetType.trim(),body.title.trim(),body.rightsHolder.trim(),rightsBasis,body.provenanceRef.trim(),body.licenseId || null,body.licenseEvidenceRef || null,JSON.stringify(body.permittedUses),body.commercialUse === true ? 1 : 0,0,now,now),
    env.DB.prepare("INSERT INTO trust_governance_audit (id,actor_user_id,tenant_id,event_type,target_type,target_id,outcome,details_json,created_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(crypto.randomUUID(),userId,userId,"asset.submitted","asset",id,"pending_independent_review",JSON.stringify({rightsBasis}),now)
  ]);
  return json({ success: true, asset: { id, reviewStatus: "pending_review", commercialUseCleared: false }, message: "Aset tercatat untuk pemeriksaan. Pencatatan bukan pengesahan kepemilikan atau lisensi." }, 201);
}

async function revokeGrant(env, userId, id) {
  const now = new Date().toISOString();
  const result = await env.DB.prepare("UPDATE trust_access_grants SET status='revoked',revoked_at=?,updated_at=? WHERE id=? AND owner_user_id=? AND status IN ('draft','pending_review','active','suspended')")
    .bind(now,now,id,userId).run();
  if (!result.meta?.changes) return json({ success:false,error:"Izin tidak ditemukan atau sudah tidak dapat dicabut." },404);
  await audit(env,userId,"grant.revoked","access_grant",id);
  return json({ success:true,revoked:true,id });
}

export async function handleTrustGovernance(request, env, userId) {
  if (!env?.DB) return json({ success:false,error:"Database governance belum tersedia." },503);
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/,"");
  if (request.method === "GET" && path === "/api/trust") {
    const data = await listOwn(env,userId);
    return json({ success:true, policyVersion:"1.0.0", data, capabilities:{
      permissionRegistry:true, assetRegistry:true, independentVerification:false,
      activeGrantIssuance:false, providerConnections:"existing provider-specific OAuth only"
    }});
  }
  if (request.method === "POST" && path === "/api/trust/grants") return createGrant(request,env,userId);
  if (request.method === "POST" && path === "/api/trust/assets") return createAsset(request,env,userId);
  const match = path.match(/^\/api\/trust\/grants\/([a-f0-9-]{36})\/revoke$/i);
  if (request.method === "POST" && match) return revokeGrant(env,userId,match[1]);
  return json({ success:false,error:"Endpoint governance tidak ditemukan." },404);
}
