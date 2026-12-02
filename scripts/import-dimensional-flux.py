"""Import the mod's shipped JSON geometry and PNGs into the standalone showcase.

Usage: python scripts/import-dimensional-flux.py <mod checkout> [--minecraft-jar <client.jar>]
The source mod is read only. Generated browser assets have no dependency on the checkout.
"""
import argparse
import base64
import io
import json
import math
import shutil
import zipfile
from pathlib import Path
from PIL import Image

SITE = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('mod', type=Path)
parser.add_argument('--minecraft-jar', type=Path, default=Path.home()/'.gradle/caches/neoformruntime/artifacts/minecraft_26.1.2_client.jar')
args = parser.parse_args()
RES = args.mod/'src/main/resources'
ASSETS = RES/'assets'
textures, geometries, resolved = {}, {}, {}
vanilla = zipfile.ZipFile(args.minecraft_jar)

# Chapter of the Dimensional Flux guide (dimensional-flux-guia.html) opened by each catalog entry.
GUIDE_CHAPTERS={'dimensional_controller': 'controller', 'dimensional_battery': 'battery', 'dimensional_emitter': 'emitter', 'dimensional_receiver': 'receiver', 'tesla_broadcaster': 'tesla', 'dimensional_block': 'materials', 'dimensional_flux_shard_ore': 'materials', 'deepslate_dimensional_flux_shard_ore': 'materials', 'dimensional_configurator': 'configurator'}

def resource(rid, folder, suffix):
    namespace, name = rid.split(':', 1)
    path = f'assets/{namespace}/{folder}/{name}{suffix}'
    return vanilla.read(path) if namespace == 'minecraft' else (RES/path).read_bytes()

def load_texture(rid, glow=False, glass=False):
    key = rid + ('@glow' if glow else '') + ('@glass' if glass else '')
    if key in textures:
        return key
    raw = resource(rid, 'textures', '.png')
    entry = {'name': rid + ('_glow' if glow else '') + ('_glass' if glass else ''), 'src': 'data:image/png;base64,'+base64.b64encode(raw).decode()}
    try:
        meta = json.loads(resource(rid, 'textures', '.png.mcmeta')).get('animation')
        if meta:
            entry['meta'] = meta
    except (FileNotFoundError, KeyError):
        pass
    textures[key] = entry
    return key

def resolve_model(rid):
    if rid in resolved:
        return resolved[rid]
    if rid in ('minecraft:block/block', 'minecraft:item/generated', 'minecraft:item/handheld'):
        return {'generated': rid != 'minecraft:block/block'}
    d = json.loads(resource(rid, 'models', '.json'))
    parent = resolve_model(d['parent']) if 'parent' in d else {}
    d = {**parent, **d, 'textures': {**parent.get('textures', {}), **d.get('textures', {})}}
    resolved[rid] = d
    return d

def rotate(p, rotation):
    if not rotation:
        return p
    origin = rotation['origin']; angle = math.radians(rotation['angle'])
    p = [p[i]-origin[i] for i in range(3)]
    axis = 'xyz'.index(rotation['axis']); j, k = ((1,2),(2,0),(0,1))[axis]
    if rotation.get('rescale'):
        for i in (j,k):
            p[i] /= math.cos(angle)
    c, s = math.cos(angle), math.sin(angle)
    p[j], p[k] = p[j]*c-p[k]*s, p[j]*s+p[k]*c
    return [(p[i]+origin[i])/16 for i in range(3)]

def export(rid):
    if rid in geometries:
        return rid
    d = resolve_model(rid); parts = {}
    # The showcase represents one network. Both Tesla corner tint slots use its color.
    network_tints = (0, 1) if rid in (
        'dimensionalflux:block/tesla_broadcaster_base',
        'dimensionalflux:block/tesla_broadcaster_base_idle',
    ) else (0,)
    def quad(points, uv, texture, glow=False, tinted=False, glass=False):
        tid = load_texture(texture, glow, glass)
        key = (tid, tinted)
        part = parts.setdefault(key, {'tex':str(len(parts)), 'p':[], 'n':[], 'uv':[], 'networkTint':tinted})
        a,b,c = points[:3]; ab=[b[i]-a[i] for i in range(3)]; ac=[c[i]-a[i] for i in range(3)]
        # Minecraft face UV order runs clockwise, so reverse triangle winding.
        n=[ac[1]*ab[2]-ac[2]*ab[1],ac[2]*ab[0]-ac[0]*ab[2],ac[0]*ab[1]-ac[1]*ab[0]]
        length=math.sqrt(sum(x*x for x in n));n=[x/length for x in n] if length else [0,1,0]
        for index in (0,2,1,0,3,2):
            part['p'].extend(round(x,8) for x in points[index]); part['n'].extend(round(x,8) for x in n); part['uv'].extend((uv[index][0], 1-uv[index][1]))
    if d.get('generated'):
        # Preserve the actual item sprite and its one-pixel Minecraft thickness.
        for layer, tex in d['textures'].items():
            if not layer.startswith('layer'):
                continue
            glow = isinstance(tex,dict) and tex.get('neoforge_data',{}).get('light_emission',0)>0 or 'animated' in str(tex)
            texture = tex['sprite'] if isinstance(tex,dict) else tex
            layer_index=int(layer[5:]);z=.5-layer_index*.002;back=.5625+layer_index*.002
            quad([(1,1,z),(0,1,z),(0,0,z),(1,0,z)],[(0,0),(1,0),(1,1),(0,1)],texture,glow)
            quad([(0,1,back),(1,1,back),(1,0,back),(0,0,back)],[(1,0),(0,0),(0,1),(1,1)],texture,glow)
            if layer_index==0:
                sprite=Image.open(io.BytesIO(resource(texture,'textures','.png'))).convert('RGBA')
                w=sprite.width;h=min(sprite.height,w);alpha=sprite.getchannel('A')
                def solid(x,y):return 0<=x<w and 0<=y<h and alpha.getpixel((x,y))>=100
                for sy in range(h):
                    for sx in range(w):
                        if not solid(sx,sy):continue
                        x0,x1=1-(sx+1)/w,1-sx/w;y0,y1=1-(sy+1)/h,1-sy/h
                        edges=[((sx-1,sy),[(x1,y1,back),(x1,y1,z),(x1,y0,z),(x1,y0,back)]),((sx+1,sy),[(x0,y1,z),(x0,y1,back),(x0,y0,back),(x0,y0,z)]),((sx,sy-1),[(x0,y1,z),(x1,y1,z),(x1,y1,back),(x0,y1,back)]),((sx,sy+1),[(x0,y0,back),(x1,y0,back),(x1,y0,z),(x0,y0,z)])]
                        for neighbor,points in edges:
                            if not solid(*neighbor):quad(points,[((sx+.5)/w,(sy+.5)/h)]*4,texture,glow)
    else:
        for element in d.get('elements',[]):
            a,b,c=element['from'];x,y,z=element['to']
            faces={'north':[(x,y,c),(a,y,c),(a,b,c),(x,b,c)],'south':[(a,y,z),(x,y,z),(x,b,z),(a,b,z)],'east':[(x,y,z),(x,y,c),(x,b,c),(x,b,z)],'west':[(a,y,c),(a,y,z),(a,b,z),(a,b,c)],'up':[(a,y,c),(x,y,c),(x,y,z),(a,y,z)],'down':[(a,b,z),(x,b,z),(x,b,c),(a,b,c)]}
            for face, fd in element.get('faces',{}).items():
                texture = fd['texture']
                while texture.startswith('#'):
                    texture = d['textures'][texture[1:]]
                if isinstance(texture,dict):
                    texture=texture['sprite']
                ps=[rotate(p,element['rotation']) if element.get('rotation') else [v/16 for v in p] for p in faces[face]]
                u,v,U,V=fd.get('uv',[0,0,16,16]);uv=[(u/16,v/16),(U/16,v/16),(U/16,V/16),(u/16,V/16)]
                for _ in range(fd.get('rotation',0)//90):
                    uv=uv[-1:]+uv[:-1]
                quad(ps,uv,texture,element.get('light_emission',0)>0,fd.get('tintindex') in network_tints,element.get('name','').startswith('glass_'))
    geometries[rid]={'materials':{part['tex']:key[0] for key,part in parts.items()},'meshes':list(parts.values())}
    return rid

def block(name): return export('dimensionalflux:block/'+name)
def item(name): return export('dimensionalflux:item/'+name)
catalog=[]
def add(id,category,states,models,**extra):
    catalog.append({'id':id,'category':category,'name':f'i18n:flux.catalog.{id}.name','description':f'i18n:flux.catalog.{id}.description','detail':f'i18n:flux.catalog.{id}.detail','states':states,'models':models,'kind':'flux_device','dimensions':'1 × 1 × 1','guide':GUIDE_CHAPTERS.get(id,'start'),'animation':len(states)>1,**extra})
for name in ('controller','battery'):
    prefix='dimensional_'+name
    states=['off','idle','charging','discharging'] if name=='battery' else ['off','idle','active']
    models={s:[block(prefix+'_base'+('_offline' if s=='off' else ''))] for s in states}
    charge=[block(prefix+'_charge_'+str(i)) for i in range(1,9)] if name=='battery' else []
    add(prefix,'maquinas',states,models,defaultState='charging' if charge else 'active',
        flux={'type':name,'moving':{s:block(prefix+'_crystal'+('_offline' if s=='off' else '')) for s in models},'pivot':[.5,.5 if name=='controller' else 14.75/16,.5],'turnSeconds':4,'activeTurnSeconds':2,'bob':(.4 if name=='controller' else .25)/16,'bobSeconds':2,**({'chargeModels':charge} if charge else {})},
        animatedStates=states[1:],stateLabels={s:f'i18n:flux.state.{"battery_" if charge and s in ("off","idle") else ""}{s}' for s in models})
for name in ('emitter','receiver'):
    prefix='dimensional_'+name
    models={s:[block(prefix+('_base' if name=='receiver' else '')+('_idle' if s=='idle' else ''))] for s in ('idle','active')}
    models={'off':models['idle'],**models}
    motion={'type':name}
    if name=='receiver':
        motion.update(moving={s:block(prefix+'_head'+('_idle' if s!='active' else '')) for s in models},pivot=[.5,.5,8.5/16])
    add(prefix,'maquinas',['off','idle','active'],models,flux=motion,animatedStates=['active'],dimensions='i18n:flux.face_mounted',stateLabels={'off':'i18n:flux.state.off','idle':'i18n:flux.state.inactive','active':'i18n:flux.state.transferring'})
add('tesla_broadcaster','maquinas',['idle','active'],{s:[block('tesla_broadcaster_base'+('_idle' if s=='idle' else ''))] for s in ('idle','active')},flux={'type':'tesla','moving':{s:block('tesla_broadcaster_crystal'+('_idle' if s=='idle' else '')) for s in ('idle','active')},'pivot':[.5,25.5/16,.5],'turnSeconds':2,'activeTurnSeconds':2,'bob':.7/16,'bobSeconds':1},animatedStates=['active'],dimensions='1 × 2 × 1',stateLabels={'idle':'i18n:flux.state.inactive','active':'i18n:flux.state.transferring'})
add('dimensional_block','componentes',['normal'],{'normal':[block('dimensional_block')]},animation=True,animatedStates=['normal'])
for id in ('dimensional_flux_shard_ore','deepslate_dimensional_flux_shard_ore'):
    add(id,'ambiente',['idle','active'],{'idle':[block(id)],'active':[block(id+'_lit')]},animation=False,stateLabels={'idle':'i18n:flux.state.dark','active':'i18n:flux.state.lit'})
configurator_states=['off','active','wrench']
add('dimensional_configurator','componentes',configurator_states,
    {s:[item('dimensional_configurator_body'+('' if s=='off' else '_configured'))] for s in configurator_states},
    flux={'type':'configurator','moving':{s:item('dimensional_configurator_crystal'+('_still' if s=='off' else '')) for s in configurator_states},'pivot':[.5,13.25/16,.5],'turnSeconds':6,'activeTurnSeconds':6,'bob':.25/16,'bobSeconds':3},
    animatedStates=['active','wrench'],dimensions='i18n:flux.handheld',stateLabels={'off':'i18n:flux.state.empty','active':'i18n:flux.state.configured','wrench':'i18n:flux.state.wrench'})

# Existing controls share the dye picker; Flux does not expose tank controls.
colors={'white':'#f9fffe'}
portal=json.loads(vanilla.read('assets/minecraft/particles/portal.json'))['textures']
spark=json.loads(resource('dimensionalflux:rising_spark','particles','.json'))['textures']
electric=json.loads(vanilla.read('assets/minecraft/particles/electric_spark.json'))['textures']
sprites=[Image.open(io.BytesIO(resource('minecraft:particle/'+rid.split(':')[1],'textures','.png'))).convert('RGBA') for rid in portal+spark+electric]
cell=max(max(im.size) for im in sprites);columns=8;rows=math.ceil(len(sprites)/columns)
atlas=Image.new('RGBA',(cell*columns,cell*rows))
for i,im in enumerate(sprites):atlas.paste(im,((i%columns)*cell,(i//columns)*cell))
buffer=io.BytesIO();atlas.save(buffer,format='PNG')
textures['site:flux/particles']={'name':'flux_particle_sprites','src':'data:image/png;base64,'+base64.b64encode(buffer.getvalue()).decode()}
particles={'texture':'site:flux/particles','columns':columns,'rows':rows,'portalFrames':list(range(len(portal))),'sparkFrames':list(range(len(portal),len(portal)+len(spark))),'electricFrame':len(portal)+len(spark)}
data={'namespace':'dimensionalflux','catalog':catalog,'textures':textures,'geometries':geometries,'tankCodeColors':colors,'particles':particles}
(SITE/'dimensional-flux-assets.js').write_text('window.DFM_DATA='+json.dumps(data,separators=(',',':'),ensure_ascii=False)+';\n',encoding='utf-8')
vanilla.close()
print(f'Imported {len(catalog)} entries, {len(geometries)} model parts and {len(textures)} textures.')
