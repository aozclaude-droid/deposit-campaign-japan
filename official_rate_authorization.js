/* Evidence-bound user authorization: no blanket relaxation of extreme-rate checks. */
(function(root){
  'use strict';
  const num=x=>x==null||x===''?null:Number.isFinite(Number(x))?Number(x):null;
  function accepts(r,rate){
    const p=r?.high_rate_source_authorization;
    if(!p||p.policy_id!=='USER_AUTHORIZED_OFFICIAL_SOURCE_20261212'||p.approved_on!=='2026-12-12'||!p.authorization_record)return false;
    if(p.rate_condition_conflict!==false||p.critical_conditions_unpublished!==false||r.currency!=='JPY'||!['PRE_TAX','BEFORE_TAX'].includes(r.tax_basis))return false;
    if(!/^[a-f0-9]{64}$/.test(r.source_sha256||'')||p.source_sha256!==r.source_sha256||!r.source_document_id||p.source_document_id!==r.source_document_id)return false;
    if(!/^https?:\/\//.test(p.source_url||'')||p.source_url!==(r.product_url||r.source_url)||p.institution_name!==r.institution_name||p.product!==(r.campaign_name||r.product_label))return false;
    if(r.term_months==null||p.term_months!==r.term_months||!r.eligibility_conditions||p.eligibility_conditions!==r.eligibility_conditions||!p.deposit_amount||p.deposit_amount!==(r.deposit_amount||r.amount_band_label))return false;
    if(num(p.applied_rate)!==num(r.applied_rate)||num(p.margin_rate)!==num(r.margin_rate)||(p.rate_formula||'')!==(r.rate_formula||''))return false;
    if(JSON.stringify([...(p.verified_fields||[])].sort())!==JSON.stringify(['rate','term','eligibility','amount','currency','tax_basis'].sort()))return false;
    const quoted=r.product_label?num(r.rate_percent):num(String(r.interest_rate||'').match(/(-?\d+(?:\.\d+)?)\s*[%％]/)?.[1]);
    const applied=r.product_label?num(r.rate_percent):(num(r.applied_rate)??quoted);
    return quoted!==null&&num(p.checked_numeric_value)===quoted&&num(rate)===applied;
  }
  root.OfficialDepositRateAuthorization=Object.freeze({accepts});
})(typeof window!=='undefined'?window:globalThis);
