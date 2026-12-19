"""Enable the repository's automatic browser-data maintenance once per clone."""
from pathlib import Path
import argparse,subprocess
root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--mirror',type=Path);a=p.parse_args()
old=subprocess.run(['git','-C',str(root),'config','--get','core.hooksPath'],capture_output=True,text=True)
if old.returncode==0 and old.stdout.strip()!='tools/githooks':raise SystemExit('Existing Git hooks are configured; preserve them before integrating this check.')
subprocess.run(['git','-C',str(root),'config','--local','core.hooksPath','tools/githooks'],check=True)
if a.mirror:subprocess.run(['git','-C',str(root),'config','--local','deposit.browserMirror',str(a.mirror.resolve())],check=True)
print('Automatic browser rebuild before commit and verification before push enabled.')
