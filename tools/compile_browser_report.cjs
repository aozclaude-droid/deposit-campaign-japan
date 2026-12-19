/* Rebuild the existing editorial model after canonical JSON has been updated. */
const fs=require('fs'),path=require('path'),assert=require('assert'),crypto=require('crypto');
const [site,output]=process.argv.slice(2),root=path.resolve(site);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
// Match the existing nationwide report builder's model initialization exactly.
require(path.join(root,'analysis_model.js'));
const campaign=read(path.join(root,'campaign_all.json')),manifest=read(path.join(root,'r1_data/base_rate_history.json')),release=read(path.join(root,'r1_data/release_status.json'));
let history=manifest;
if(manifest.storage==='partitioned-base-rate-history'){
 history=[];
 for(const part of manifest.parts){
  assert(/^base_rate_history_parts\/[a-f0-9-]+\.json$/.test(part.path));
  const bytes=fs.readFileSync(path.join(root,'r1_data',part.path));assert.equal(bytes.length,part.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),part.sha256);
  const rows=JSON.parse(bytes);assert.equal(rows.length,part.record_count);history.push(...rows);
 }
 assert.equal(history.length,manifest.record_count);
}
const asOf=String(release.updated_at||release.campaign_last_release||'').slice(0,10);assert(/^\d{4}-\d{2}-\d{2}$/.test(asOf));
const data=DepositAnalysis.buildData(campaign,history,release,asOf);
assert.equal(data.metadata.campaignRawCount,campaign.records.length);assert.equal(data.metadata.normalRawCount,history.length);
const target=output||path.join(root,'r1_data/deposit_analysis.json'),existing=path.join(root,'r1_data/deposit_analysis.json');
if(fs.existsSync(existing)){
 const previous=read(existing),signature=rows=>JSON.stringify(rows.map(r=>{const v={...r};delete v.key;return JSON.stringify(v);}).sort());
 // Hash partitions change traversal order, not the observed financial values.
 // Preserve stable grouping IDs and order when the financial multiset is equal.
 if(signature(previous.normals)===signature(data.normals))data.normals=previous.normals;
}
fs.writeFileSync(target,JSON.stringify(data));
console.log(JSON.stringify({status:'PASS',asOf,offers:data.offers.length,normals:data.normals.length}));
