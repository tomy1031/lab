"""Poly Haven の小物・岩を軽くして、質感を 1 枚の絵（アトラス）に焼く。
   python props.py <ph> <作業フォルダ> <出力 assets> [group…]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from phlib import *
from PIL import Image
PH, TMP, OUT = sys.argv[1:4]; only = sys.argv[4:]
# group: (マス目, 1マスの大きさ, {名前: (slug, 三角形, 拡大, nodeの選び方)})
G = {
 'out': (4, 512, dict(barrel=('Barrel_01', 260, 1), cask=('wine_barrel_01', 420, 1), crate=('wooden_crate_01', 260, 1.2), bucket=('wooden_bucket_01', 260, 1), cdoor=('large_castle_door', 700, 1), gate=('large_iron_gate', 1500, 1), firepit=('stone_fire_pit', 500, 1),
   bench=('painted_wooden_bench', 300, 1.15), basket=('wicker_basket_01', 420, 1.3), pot=('planter_pot_clay', 160, 1.4), picnic=('wooden_picnic_table', 700, .8), gargoyle=('gothic_statue', 1500, 1.3), horse=('horse_statue_01', 1100, 14), lantern=('wooden_lantern_01', 620, 1.1), stump=('tree_stump_01', 500, 1), log=('dead_tree_trunk', 420, 1))),
 'in': (4, 512, dict(bed=('GothicBed_01', 900, 1), cabinet=('GothicCabinet_01', 700, 1), commode=('GothicCommode_01', 420, 1), table=('round_wooden_table_01', 520, .85), stool=('wooden_stool_01', 420, 1), shelf=('wooden_bookshelf_worn', 700, 1), gclock=('vintage_grandfather_clock_01', 900, 1), cpot=('brass_pot_01', 420, 1.3),
   candles=('brass_candleholders', 1300, .6), spin=('spinning_wheel_01', 1500, 1), bowl=('wooden_bowl_01', 200, .7), jug=('jug_01', 300, 1), books=('book_encyclopedia_set_01', 420, 1), rocker=('Rockingchair_01', 900, 1), chandelier=('lantern_chandelier_01', 800, 1.6), vase=('ceramic_vase_01', 260, 1))),
 'gear': (3, 512, dict(shield=('kite_shield', 700, .62), estoc=('antique_estoc', 900, .72), dagger=('ornate_medieval_dagger', 700, 1), mace=('ornate_medieval_mace', 1100, 1), hammer=('ornate_war_hammer', 900, 1), axe=('wooden_axe', 420, 1), watch=('vintage_pocket_watch', 900, 1), cat=('concrete_cat_statue', 600, 1), lion=('lion_head', 900, 1))),
 'rock': (2, 1024, dict(rockA=('namaqualand_boulder_02', 340, 1), rockB=('namaqualand_boulder_04', 420, 1), cliff=('namaqualand_cliff_02', 1100, 1), spire=('rock_face_02', 520, 1))),
 'big': (2, 1024, dict(ship=('dutch_ship_medium', 5200, 1), chest=('treasure_chest', 1300, 1), moss=('rock_moss_set_01', 1300, 1), root=('root_cluster_01', 1300, 1))),
}
def bake(o, kind, size, spp):
    im = bpy.data.images.new(kind, size, size, alpha=True, float_buffer=False); im.generated_color = (0, 0, 0, 0)
    for m in o.data.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
    s = bpy.context.scene; s.cycles.samples = spp; s.render.bake.margin = 6; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type=kind, use_clear=True); a = np.array(im.pixels[:], np.float32).reshape(size, size, 4)[::-1]; return a
for g, (grid, cell, items) in G.items():
    if only and g not in only: continue
    at = np.zeros((grid*cell, grid*cell, 4), np.float32); nat = np.full((grid*cell, grid*cell, 3), (.5, .5, 1), np.float32) if g == 'rock' else None; blob = b''; idx = {}
    for i, (name, (slug, tri, sc)) in enumerate(items.items()):
        reset(); setup(64, 64, 4); parts = load(PH, slug); obs = []
        for a, m, V, uv, F, im in parts:
            if len(F) > 400000: F = F[::1]
            o = mesh(a, V, F, uv); o.data.materials.append(material(m, im['diff'], emit=1)); obs.append(o)
        ok = all((p[3][p[4]].min() > -.02 and p[3][p[4]].max() < 1.02) for p in parts) and len({p[1] for p in parts}) == 1
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; o = obs[0]; bpy.context.view_layer.objects.active = o
        if len(obs) > 1: bpy.ops.object.join()
        nf = len(o.data.polygons)
        if nf > 60000:   # 焼く前に ほどほどまで へらす
            d = o.modifiers.new('d0', 'DECIMATE'); d.ratio = 60000/nf; bpy.ops.object.modifier_apply(modifier='d0')
        if not ok:
            uvn = o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = uvn; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.004, scale_to_bounds=True); bpy.ops.object.mode_set(mode='OBJECT')
            for m in o.data.materials:   # 元の UV を 明示する
                nt = m.node_tree; u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UV'
                for n in nt.nodes:
                    if n.type == 'TEX_IMAGE': nt.links.new(u.outputs[0], n.inputs[0])
        col = bake(o, 'EMIT', cell, 1); ao = bake(o, 'AO', cell, 20)[..., :1]; k = .30+.70*np.clip(ao*1.15, 0, 1); im = np.concatenate([np.clip(col[..., :3]*k, 0, 1), (col[..., 3:] > .5)*1.], -1)
        pil = bleed(Image.fromarray((im*255).astype(np.uint8), 'RGBA'), 12); y, x = divmod(i, grid); at[y*cell:(y+1)*cell, x*cell:(x+1)*cell] = np.asarray(pil)/255.
        if nat is not None and ok and parts[0][5]['nor']: nat[y*cell:(y+1)*cell, x*cell:(x+1)*cell] = np.asarray(Image.open(parts[0][5]['nor']).convert('RGB').resize((cell, cell), Image.LANCZOS))/255.
        ul = o.data.uv_layers.active.name; [o.data.uv_layers.remove(l) for l in [l for l in o.data.uv_layers if l.name != ul]]
        w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .0004; bpy.ops.object.modifier_apply(modifier='w'); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tri/len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
        for p in o.data.polygons: p.use_smooth = True
        bpy.ops.object.shade_smooth_by_angle(angle=.75); ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles(); co = np.array([v.co for v in ev.vertices]); cn = np.array([n.vector for n in ev.corner_normals]); uv = ev.uv_layers[0].data
        P, N, U, T, seen = [], [], [], [], {}
        for t in ev.loop_triangles:
            f = []
            for li, vi in zip(t.loops, t.vertices):
                u, n = uv[li].uv, cn[li]; key = (vi, round(u.x, 3), round(u.y, 3), round(n[0], 1), round(n[1], 1), round(n[2], 1))
                if key not in seen: seen[key] = len(P); P.append((co[vi][0]*sc, co[vi][2]*sc, -co[vi][1]*sc)); N.append((n[0], n[2], -n[1])); U.append(((x+np.clip(u.x, .004, .996))/grid, (y+1-np.clip(u.y, .004, .996))/grid))
                f.append(seen[key])
            T.append(f)
        P = np.array(P, np.float32); c = (P.min(0)+P.max(0))/2; P[:, 0] -= c[0]; P[:, 2] -= c[2]; P[:, 1] -= P[:, 1].min()
        idx[name] = dict(nv=len(P), ni=len(T)*3, off=len(blob), size=[round(float(v), 3) for v in np.ptp(P, 0)]); blob += P.tobytes()+np.array(N, np.float32).tobytes()+np.array(U, np.float32).tobytes()+np.array(T, np.uint16).tobytes(); blob += b'\0'*(-len(blob) % 4); print('PROP', g, name, 'direct' if ok else 'rebaked', len(T), idx[name]['size'], flush=True)
    os.makedirs(f'{OUT}/prop', exist_ok=True); Image.fromarray((at[..., :3]*255).astype(np.uint8)).save(f'{OUT}/prop/{g}.webp', quality=84, method=6); open(f'{OUT}/prop/{g}.bin', 'wb').write(blob); json.dump(idx, open(f'{OUT}/prop/{g}.json', 'w'))
    if nat is not None: Image.fromarray((nat*255).astype(np.uint8)).save(f'{OUT}/prop/{g}_nor.webp', quality=84, method=6)
