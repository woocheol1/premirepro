import os,sys,pathlib,socket,importlib.util,json
root=pathlib.Path.cwd(); ev=root/'harnesses/offline-installer-release/runs/2026-09-09-runtime-notices/evidence'; pack=root/'dist/internal/self-contained-runtime-pack/runtime-root/TFAgent'
os.environ['PATH']=str(pack/'tools/ffmpeg/8.0.1')+os.pathsep+os.environ.get('SystemRoot','C:/Windows')+'/System32'
os.environ.update(HF_HUB_OFFLINE='1',TRANSFORMERS_OFFLINE='1',PYTHONDONTWRITEBYTECODE='1')
def denied(*a,**k):raise RuntimeError('NETWORK DISABLED FOR OFFLINE PROBE')
socket.socket.connect=denied
spec=importlib.util.spec_from_file_location('cutout_worker',root/'client/cutout-worker.py'); worker=importlib.util.module_from_spec(spec); spec.loader.exec_module(worker)
original=worker.create_session
providers=[]
def observed_session(name):
 session=original(name)
 actual=session.inner_session.get_providers(); providers.append(actual)
 print('ACTUAL_SESSION_PROVIDERS',actual,flush=True)
 return session
worker.create_session=observed_session
result=worker.process_image(root/'image.png',ev/'runtime-cutout.png',None,pack/'models/rembg',quality_mode='fast',selection_mode='automatic',progress_path=ev/'runtime-cutout-progress.json')
from PIL import Image
im=Image.open(ev/'runtime-cutout.png')
assert im.mode=='RGBA' and im.getchannel('A').getextrema()==(0,255)
summary=dict(report=result,actualSessionProviders=providers,verifiedMode=im.mode,verifiedSize=im.size,verifiedAlphaExtrema=im.getchannel('A').getextrema())
(ev/'runtime-cutout-result.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf-8')
print('CUTOUT PASS',json.dumps(summary,ensure_ascii=False),flush=True)
