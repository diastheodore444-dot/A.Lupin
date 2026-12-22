"""Extracts the CC0 KayKit rig + animation clips into one compact file (src/data/rig.json).
Usage: python extract_anims.py <Rogue_Hooded.glb> <Skeleton_Rogue.glb> <out.json>"""
import json,struct,sys,base64,numpy as np
FPS=30
def load(path):
    b=open(path,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); bn=b[20+n+8:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];ct={5126:'f',5123:'H',5121:'B',5125:'I'}[a['componentType']];k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        return np.frombuffer(bn,dtype=ct,count=a['count']*k,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k).astype(np.float64)
    return j,acc
def slerp(a,b,t):
    d=(a*b).sum(-1,keepdims=True); b=np.where(d<0,-b,b); q=a*(1-t)+b*t; return q/np.linalg.norm(q,axis=-1,keepdims=True)
def sample(ti,va,ts,quat):
    i=np.clip(np.searchsorted(ti,ts,side='right')-1,0,len(ti)-1); k=np.clip(i+1,0,len(ti)-1)
    dt=np.where(ti[k]>ti[i],ti[k]-ti[i],1); f=np.clip((ts-ti[i])/dt,0,1)[:,None]
    return slerp(va[i],va[k],f) if quat else va[i]*(1-f)+va[k]*f
A,accA=load(sys.argv[1]); B,accB=load(sys.argv[2])
names=[A['nodes'][i]['name'] for i in A['skins'][0]['joints'][:23]]
nodesA={x['name']:x for x in A['nodes']}; par={A['nodes'][c]['name']:x['name'] for x in A['nodes'] for c in x.get('children',[])}
parent=[names.index(par[n]) if par.get(n) in names else -1 for n in names]
rest=[[nodesA[n].get('translation',[0,0,0]),nodesA[n].get('rotation',[0,0,0,1])] for n in names]
WANT={'A':['Idle','Unarmed_Idle','Walking_A','Walking_B','Walking_C','Walking_Backwards','Running_A','Running_B','Running_Strafe_Left','Running_Strafe_Right','Jump_Start','Jump_Idle','Jump_Land','Dodge_Forward','Dodge_Backward','Dodge_Left','Dodge_Right','Interact','PickUp','Throw','Use_Item','Cheer','Hit_A','Hit_B','Death_A','Death_B','Lie_Idle','Lie_StandUp','Sit_Chair_Idle','Sit_Chair_Down','Sit_Chair_StandUp','Sit_Floor_Idle','Sit_Floor_Down','Sit_Floor_StandUp','Spellcast_Raise','Spellcasting','Spellcast_Long','Blocking','1H_Melee_Attack_Chop','1H_Melee_Attack_Slice_Horizontal','Unarmed_Melee_Attack_Punch_A','Unarmed_Melee_Attack_Kick','2H_Melee_Attack_Spinning','1H_Ranged_Aiming','1H_Ranged_Shoot'],
      'B':['Idle_B','Idle_Combat','Running_C','Taunt','Taunt_Longer','Spawn_Air','Walking_D_Skeletons']}
blob=bytearray(); clips={}
restT=np.array([r[0] for r in rest]); 
for src,(G,acc) in {'A':(A,accA),'B':(B,accB)}.items():
    nm=[x.get('name') for x in G['nodes']]
    for a in G['animations']:
        if a['name'] not in WANT[src]: continue
        dur=max(acc(s['input'])[-1,0] for s in a['samplers']); nf=int(round(dur*FPS))+1; ts=np.linspace(0,dur,nf)
        Q=np.tile(np.array([r[1] for r in rest])[None],(nf,1,1)); T=np.tile(restT[None],(nf,1,1)); smax=0
        for c in a['channels']:
            bn=nm[c['target']['node']]
            if bn not in names: continue
            k=names.index(bn); s=a['samplers'][c['sampler']]; ti=acc(s['input'])[:,0]; va=acc(s['output'])
            p=c['target']['path']
            if p=='rotation': Q[:,k]=sample(ti,va,ts,True)
            elif p=='translation': T[:,k]=sample(ti,va,ts,False)
            else: smax=max(smax,np.abs(va-1).max())
        dev=np.abs(T-restT[None]).max((0,2)); tb=[int(k) for k in np.where(dev>0.004)[0]]
        off=len(blob); blob+= (np.clip(Q,-1,1)*32767).round().astype('<i2').tobytes()
        blob+= (T[:,tb]*8192).round().clip(-32767,32767).astype('<i2').tobytes()
        clips[a['name']]=[nf,round(float(dur),4),off,tb]
        print(f"{a['name']:36s} {nf:4d}f {dur:5.2f}s  moving:{[names[k] for k in tb]} scaleDev={smax:.3f}")
json.dump({'names':names,'parent':parent,'rest':[[ [round(float(v),5) for v in r[0]],[round(float(v),6) for v in r[1]] ] for r in rest],'clips':clips,'data':base64.b64encode(bytes(blob)).decode()},open(sys.argv[3],'w'),separators=(',',':'))
print('blob KB',len(blob)//1024,'clips',len(clips))
