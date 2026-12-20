"""Finalize browser assets before a commit, and reject stale publication data.

This changes derived browser/report files only. Raw financial JSON is read-only.
"""
from pathlib import Path
import argparse,hashlib,json,subprocess,sys,tempfile,shutil
from build_fast_views import fingerprint_sources,SOURCE_FILES
from refresh_analysis_supplements import FILES as SUPPLEMENTS
from html_indexing import verify_noindex

def git(root,*args):
    return subprocess.check_output(['git','-C',str(root),*args],text=True,encoding='utf-8').strip()

def read(path):return json.loads(path.read_text('utf-8-sig'))

def descriptors(index):
    names=['campaign_view','current_view','comparison_view','historical_comparison_view','history_view','analysis_view']
    return [index[k]for k in names]+list(index['institutions'].values())

def verify(root):
    verify_noindex(root)
    ix=read(root/'r1_data/browser_data_index.json')
    if ix.get('browser_view_version')!=2:raise RuntimeError('Lightweight browser views are missing.')
    app=(root/'app.js').read_text('utf-8-sig')
    if 'window.DepositData.campaigns()'not in app or 'window.DepositData.comparisonView()'not in app:raise RuntimeError('The frontend reverted to full-data loading. Preserve lazy-loading changes when merging code.')
    heatmap=(root/'web_heatmap_unified_patch.js').read_text('utf-8-sig')
    load=heatmap.split('async function loadRates()',1)[-1]
    if 'R1.rawHistoryRows] = await Promise.all'in load:raise RuntimeError('Current heatmap loading reverted to full nationwide history.')
    actual=fingerprint_sources(root)
    if ix.get('source_fingerprints')!=actual:
        changed=[n for n,h in actual.items()if ix.get('source_fingerprints',{}).get(n)!=h]
        raise RuntimeError('Browser data must be regenerated after final changes: '+', '.join(changed))
    for n in SUPPLEMENTS:
        h=hashlib.sha256(json.dumps(read(root/n),ensure_ascii=False,separators=(',',':')).encode('utf-8')).hexdigest()
        if ix.get('analysis_supplement_fingerprints',{}).get(n)!=h:raise RuntimeError('Stale analysis supplement: '+n)
    for d in descriptors(ix):
        p=root/'r1_data'/d['path']
        b=p.read_bytes()
        if len(b)!=d['bytes']or hashlib.sha256(b).hexdigest()!=d['sha256']:raise RuntimeError('Invalid browser asset: '+str(p))
    campaign=read(root/'campaign_all.json');events=read(root/'r1_data/ordinary_campaign_events.json');report=read(root/'r1_data/deposit_analysis.json');release=read(root/'r1_data/release_status.json');manifest=read(root/'r1_data/base_rate_history.json')
    assert ix['campaign_view']['record_count']==len(campaign['records'])+len(events['records'])
    assert ix['record_count']==manifest['record_count']
    assert report['metadata']['campaignRawCount']==len(campaign['records'])
    assert report['metadata']['normalRawCount']==manifest['record_count']
    assert report['metadata']['releaseVersion']==release['release_version']
    products=read(root/'analysis_research.json')['products']
    assert all('\x1f'.join([o['bank'],o['name'],o['start']or'',o['end']or''])in products for o in report['offers']),'Missing report product classification'
    assert ix['analysis_view']['record_count']==len(report['offers'])+len(report['normals'])
    assert ix['campaign_view']['bytes']<=25_000_000,'Initial browser view exceeds the 25 MB budget; partition it before publication.'
    total=sum(ix[k]['bytes']for k in ['campaign_view','current_view','comparison_view'])
    assert total<=40_000_000,'Current views exceed the 40 MB budget; refine the loading partitions.'
    for part in manifest['parts']:
        b=(root/'r1_data'/part['path']).read_bytes()
        assert len(b)==part['bytes']and hashlib.sha256(b).hexdigest()==part['sha256']
    return ix

def generated_names(ix):
    return SUPPLEMENTS+['r1_data/browser_data_index.json','r1_data/deposit_analysis.json','r1_data/campaign_news.json']+['r1_data/'+d['path']for d in descriptors(ix)]

def stage_names(root,names):
    with tempfile.NamedTemporaryFile(suffix='.paths',delete=False)as f:
        p=Path(f.name);f.write(b'\0'.join(n.encode('utf-8')for n in dict.fromkeys(names))+b'\0')
    try:subprocess.run(['git','-C',str(root),'add','--pathspec-from-file='+str(p),'--pathspec-file-nul'],check=True)
    finally:p.unlink(missing_ok=True)

def prepare(root,stage=False):
    # Do not silently overwrite a partly staged source file.
    if stage:
        dirty=git(root,'diff','--name-only','--',*SOURCE_FILES).splitlines()
        if dirty:raise RuntimeError('Stage complete source changes before commit; unstaged inputs: '+', '.join(dirty))
    mirror=git(root,'config','--get','deposit.browserMirror')if subprocess.run(['git','-C',str(root),'config','--get','deposit.browserMirror'],stdout=subprocess.DEVNULL).returncode==0 else ''
    primary=[n for n in SOURCE_FILES if n.endswith('.json')and n!='r1_data/deposit_analysis.json']
    raw_before={n:hashlib.sha256((root/n).read_bytes()).hexdigest()for n in primary}
    if mirror:
        mirror=Path(mirror)
        if not mirror.is_dir():raise RuntimeError('Configured local website does not exist.')
        for n in primary:
            if read(root/n)!=read(mirror/n):raise RuntimeError('Local and public financial sources differ: '+n)
    subprocess.run(['node',str(root/'tools/compile_browser_report.cjs'),str(root)],check=True)
    subprocess.run([sys.executable,str(root/'tools/build_browser_data.py'),'--source',str(root),'--output',str(root)],check=True,stdout=subprocess.DEVNULL)
    assert all(hashlib.sha256((root/n).read_bytes()).hexdigest()==h for n,h in raw_before.items())
    ix=verify(root);names=generated_names(ix)
    if mirror:
        for n in names:
            target=mirror/n;target.parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(root/n,target)
    if stage:stage_names(root,names)
    print('Browser views rebuilt after final JSON/report changes; source data preserved.',flush=True)
    return ix

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);ap.add_argument('--prepare',action='store_true');ap.add_argument('--before-commit',action='store_true');ap.add_argument('--before-push',action='store_true');args=ap.parse_args();root=args.root.resolve()
    verify_noindex(root)
    if args.prepare:ix=prepare(root)
    elif args.before_commit:
        try:ix=verify(root)
        except Exception:ix=prepare(root,stage=True)
    else:ix=verify(root)
    if args.before_push:
        names=SOURCE_FILES+generated_names(ix)+verify_noindex(root)+['deposit_data.js','web_heatmap_unified_patch.js']
        relevant=set(names)
        dirty=[n for n in git(root,'diff','HEAD','--name-only').splitlines()if n in relevant]
        if dirty:raise RuntimeError('Commit the final browser data before pushing: '+', '.join(dirty))
        tracked=set(git(root,'ls-tree','-r','--name-only','HEAD').splitlines())
        missing=set(generated_names(ix))-tracked
        if missing:raise RuntimeError('Generated data is not in the commit: '+', '.join(sorted(missing)))
    print('Browser publication check PASS: campaign='+str(ix['campaign_view']['record_count'])+', history='+str(ix['record_count']),flush=True)

if __name__=='__main__':
    try:main()
    except Exception as e:print('Browser publication stopped: '+str(e),file=sys.stderr);sys.exit(1)
