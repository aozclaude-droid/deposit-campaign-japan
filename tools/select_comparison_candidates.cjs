/* Select only source rows required by current comparisons, including future
   validity boundaries. No financial value or condition is rounded or rewritten. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const [site,indexFile,currentFile,outFile,asOf]=process.argv.slice(2);
vm.runInThisContext(fs.readFileSync(path.join(site,'official_rate_authorization.js'),'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(site,'base_rate_comparison.js'),'utf8'));
const ix=JSON.parse(fs.readFileSync(indexFile,'utf8'));
const packed=JSON.parse(fs.readFileSync(path.join(path.dirname(indexFile),ix.history_view.path),'utf8'));
const all=packed.records.map(c=>{const r={};for(let i=0;i<c.length;i+=2)r[packed.keys[c[i]]]=packed.values[c[i+1]];return r;});
const history=DepositRateComparison.withoutSuperseded(all),current=JSON.parse(fs.readFileSync(currentFile,'utf8'));
const ordinary=history.filter(r=>r.product_family==='ORDINARY_DEPOSIT');
const conditional=history.filter(r=>/^CURRENT_(STANDARD|CONDITIONAL)$/.test(r.comparison_category||''));
const dates=new Set([asOf]);const iso=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)?v:'';
for(const r of [...history,...current]){
 for(const v of [r.published_valid_from,r.effective_from,DepositRateComparison.snapshotDate(r)])if(iso(v)&&v>asOf)dates.add(v);
 for(const v of [r.published_valid_to,r.effective_to])if(iso(v)&&v>=asOf){const d=new Date(v+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);dates.add(d.toISOString().slice(0,10));}
}
const terms=[6,12,36,60],ids=new Set(),checks=[];
function retain(rows){for(const r of rows)for(const v of [r,r._comparisonStandardRow,r._comparisonMaximumRow])if(v?.base_rate_record_id)ids.add(String(v.base_rate_record_id));}
for(const today of [...dates].sort()){
 retain(DepositRateComparison.select(ordinary,{family:'ordinary',today}));
 for(const termMonths of terms)retain(DepositRateComparison.select([...current,...conditional],{family:'term',termMonths,today,standardRows:current}));
}
const selected=history.filter(r=>ids.has(String(r.base_rate_record_id)));
const comparable=r=>({bank:r.institution_name,id:r.base_rate_record_id,rate:r._comparableRate,standard:r._standardComparableRate,maximum:r._maximumComparableRate,label:r.selected_condition_label,date:DepositRateComparison.snapshotDate(r)});
const serialize=rows=>JSON.stringify(rows.map(comparable).sort((a,b)=>a.bank.localeCompare(b.bank)));
for(const today of [...dates].sort())for(const basis of ['standard','maximum']){
 const opts={family:'ordinary',today,basis};
 if(serialize(DepositRateComparison.select(ordinary,opts))!==serialize(DepositRateComparison.select(selected,opts)))throw Error('Ordinary comparison changed: '+today+' '+basis);
 for(const termMonths of terms){
  const opts={family:'term',today,basis,termMonths,standardRows:current};
  if(serialize(DepositRateComparison.select([...current,...conditional],opts))!==serialize(DepositRateComparison.select([...current,...selected.filter(r=>/^CURRENT_(STANDARD|CONDITIONAL)$/.test(r.comparison_category||''))],opts)))throw Error('Term comparison changed: '+today+' '+basis+' '+termMonths);
 }
 checks.push({today,basis});
}
fs.writeFileSync(outFile,JSON.stringify({record_ids:[...new Set(selected.map(r=>String(r.base_rate_record_id)))],as_of:asOf,query_terms:terms,checked_boundaries:[...dates].sort(),verified_comparisons:checks.length*5}));
console.log(JSON.stringify({all:history.length,candidates:selected.length,boundaries:dates.size,comparisons:checks.length*5}));
