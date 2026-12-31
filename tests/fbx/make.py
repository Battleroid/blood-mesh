"""Makes the FBX samples, and a GLB of each scene to compare them with.
python make.py [folder] [all]
It needs Blender as a Python module (bpy). `all` also saves every scene with many settings, too much to keep here."""
import bpy, math, os, struct, sys, zlib, base64
from mathutils import Matrix, Euler

out = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(__file__))
everything = 'all' in sys.argv[2:]
os.makedirs(out, exist_ok=True)

# ---- Scenes ----

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def add(name, data, up=None, at=(0, 0, 0), turn=(0, 0, 0), grow=(1, 1, 1)):
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)
    o.parent = up
    o.location, o.rotation_euler, o.scale = at, Euler([math.radians(a) for a in turn]), grow
    return o

def mesh(name, points, faces, uv=True, edges=()):
    m = bpy.data.meshes.new(name)
    m.from_pydata(points, edges, faces)
    if uv:
        # Every face flat on the texture by the axis it faces most.
        lay = m.uv_layers.new(name='UVMap')
        for p in m.polygons:
            k = max(range(3), key=lambda i: abs(p.normal[i]))
            for i in p.loop_indices:
                c = m.vertices[m.loops[i].vertex_index].co
                lay.data[i].uv = (0.1 + 0.3 * c[(k + 1) % 3], 0.2 + 0.25 * c[(k + 2) % 3])
    return m

def box(name, a=(0, 0, 0), b=(1, 1, 1), uv=True):
    p = [(b[0] if i & 1 else a[0], b[1] if i & 2 else a[1], b[2] if i & 4 else a[2]) for i in range(8)]
    return mesh(name, p, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], uv)

def drum(name, n=8, round_=True, uv=True):
    """A cylinder with flat many-sided ends."""
    p = [(math.cos(i * math.tau / n), math.sin(i * math.tau / n), z) for z in (0, 2) for i in range(n)]
    f = [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    m = mesh(name, p, f, uv)
    for q in m.polygons: q.use_smooth = round_
    # The rims are hard.
    a = m.attributes.new('sharp_edge', 'BOOLEAN', 'EDGE')
    for e in m.edges: a.data[e.index].value = (e.vertices[0] < n) == (e.vertices[1] < n)
    return m

def paint(name, w, h, dot):
    i = bpy.data.images.new(name, w, h, alpha=True)
    i.pixels = [c for y in range(h) for x in range(w) for c in dot(x / w, y / h)]
    i.filepath_raw = os.path.join(bpy.app.tempdir, name)
    i.file_format = 'PNG'
    i.save()
    i = bpy.data.images.load(i.filepath_raw)
    i.name = name
    i.pack()
    return i

def stuff(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, glow=None, alpha=1.0, maps={}, slide=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Alpha'].default_value = alpha
    if glow: b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*glow[0], 1), glow[1]
    for k, i in maps.items():
        n = t.nodes.new('ShaderNodeTexImage')
        n.image = i
        if k != 'Base Color' and k != 'Emission Color': i.colorspace_settings.name = 'Non-Color'
        if slide:
            q = t.nodes.new('ShaderNodeMapping'); q.vector_type = 'TEXTURE'
            q.inputs['Location'].default_value, q.inputs['Rotation'].default_value, q.inputs['Scale'].default_value = slide
            t.links.new(t.nodes.new('ShaderNodeTexCoord').outputs['UV'], q.inputs['Vector'])
            t.links.new(q.outputs['Vector'], n.inputs['Vector'])
        if k == 'Normal':
            q = t.nodes.new('ShaderNodeNormalMap')
            t.links.new(n.outputs['Color'], q.inputs['Color'])
            t.links.new(q.outputs['Normal'], b.inputs[k])
        else: t.links.new(n.outputs['Alpha' if k == 'Alpha' else 'Color'], b.inputs[k])
        if k == 'Base Color' and alpha == 'picture': t.links.new(n.outputs['Alpha'], b.inputs['Alpha'])
    return m

def shapes():
    """Flat, round and half round shapes, with many-sided faces."""
    o = add('Box', box('BoxShape'), at=(0, 0, 0.5))
    add('Drum', drum('DrumShape'), at=(3, 0, 0))
    add('Flat drum', drum('FlatShape', 5, False), at=(6, 1, 0), turn=(0, 0, 20))
    p = [(math.cos(a * math.tau / 8) * math.cos(b * math.pi / 6), math.sin(a * math.tau / 8) * math.cos(b * math.pi / 6), math.sin(b * math.pi / 6)) for b in (-2, -1, 0, 1, 2) for a in range(8)] + [(0, 0, -1), (0, 0, 1)]
    f = [(r * 8 + i, r * 8 + (i + 1) % 8, r * 8 + 8 + (i + 1) % 8, r * 8 + 8 + i) for r in range(4) for i in range(8)] + [((i + 1) % 8, i, 40) for i in range(8)] + [(32 + i, 32 + (i + 1) % 8, 41) for i in range(8)]
    m = mesh('BallShape', p, f)
    for q in m.polygons: q.use_smooth = True
    add('Ball', m, at=(0, 4, 1))

def tree():
    """Parts under parts, turned, stretched and mirrored."""
    g = add('Group', None, at=(1, 2, 3), turn=(10, 20, 30))
    a = add('Body', box('Body', (-1, -0.5, 0), (1, 0.5, 2)), g, (0, 0, 0.5), (0, 0, 45), (1.5, 1, 0.5))
    b = add('Arm', box('Arm', (0, 0, 0), (0.25, 0.25, 1.5)), a, (1, 0, 1.5), (0, 100, 15))
    add('Hand', drum('Hand', 6), b, (0, 0, 1.5), (30, 0, 0), (0.25, 0.4, 0.25))
    add('Mirrored', box('Mirrored', (0, 0, 0), (1, 2, 0.5)), g, (-2, 0, 0), (0, 15, 0), (-1, 1, 1))
    add('Inside out', drum('Inside', 7), None, (5, 0, 0), (90, 0, 0), (-1, -2, -0.5))
    p = add('Pivot', None, at=(0, -3, 0), grow=(2, 2, 2))
    q = add('Still', None, p)
    add('Lid', box('Lid', (0, 0, 0), (2, 1, 0.1)), q, (0.5, 0, 0), (0, -30, 0))

def looks():
    """Several materials on one shape, and pictures."""
    wood = paint('wood.png', 16, 8, lambda x, y: (0.5 + x / 2, 0.3 + y / 3, 0.1, 1))
    bumps = paint('bumps.png', 8, 8, lambda x, y: (0.5, 0.5 + 0.1 * (x > 0.5), 1, 1))
    rough = paint('rough.png', 8, 4, lambda x, y: (x, x, x, 1))
    metal = paint('metal.png', 4, 4, lambda x, y: (float(y > 0.4),) * 3 + (1,))
    lamp = paint('lamp.png', 4, 4, lambda x, y: (x, 0, y, 1))
    leaf = paint('leaf.png', 8, 8, lambda x, y: (0.1, 0.6, 0.1, float(x > 0.4)))
    mats = [
        stuff('Red', (0.8, 0.1, 0.05), 0.3), stuff('Gold', (1, 0.7, 0.2), 0.2, 1.0), stuff('Lamp', (0.1, 0.1, 0.1), 0.9, 0, ((1, 0.5, 0.25), 3.0)),
        stuff('Glass', (0.6, 0.8, 1), 0.05, alpha=0.25), stuff('Wood', maps={'Base Color': wood, 'Normal': bumps, 'Roughness': rough, 'Metallic': metal}),
        stuff('Screen', maps={'Base Color': wood, 'Emission Color': lamp}, glow=((1, 1, 1), 2.0)),
    ]
    m = box('Six', (-1, -1, -1), (1, 1, 1))
    for q in mats: m.materials.append(q)
    for i, p in enumerate(m.polygons): p.material_index = i
    add('Six sides', m)
    b = box('Leaf')
    b.materials.append(stuff('Leaf', maps={'Base Color': leaf, 'Alpha': leaf}))
    add('Leaf', b, at=(3, 0, 0))
    b = box('Moved')
    b.materials.append(stuff('Moved', maps={'Base Color': wood}, slide=((0.25, 0.125, 0), (0, 0, 0.5), (0.5, 0.5, 1))))
    add('Moved', b, at=(5, 0, 0))

def bare():
    """No places on a texture, no materials, loose lines and a hollow face."""
    m = mesh('Arrow', [(0, 0, 0), (4, 0, 0), (4, 1, 0), (2, 1, 0), (2, 3, 0), (0, 3, 0), (0, 0, 1), (4, 0, 1), (4, 1, 1), (2, 1, 1), (2, 3, 1), (0, 3, 1), (9, 9, 9), (9, 9, 8)],
             [(5, 4, 3, 2, 1, 0), (6, 7, 8, 9, 10, 11)] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], False, [(12, 13)])
    add('Corner', m, at=(0, 0, 0.5))

def bones():
    """A shape on two bones."""
    a = bpy.data.armatures.new('Bones')
    r = add('Rig', a, at=(0, 0, 0.25))
    bpy.context.view_layer.objects.active = r
    bpy.ops.object.mode_set(mode='EDIT')
    x = a.edit_bones.new('Low'); x.head, x.tail = (0, 0, 0), (0, 0, 1)
    y = a.edit_bones.new('High'); y.head, y.tail, y.parent = (0, 0, 1), (0, 0, 2), x
    bpy.ops.object.mode_set(mode='OBJECT')
    o = add('Skin', drum('Skin', 8), r, (0, 0, 0.1))
    for n, at in (('Low', range(0, 8)), ('High', range(8, 16))): o.vertex_groups.new(name=n).add(list(at), 1.0, 'REPLACE')
    o.modifiers.new('Rig', 'ARMATURE').object = r

# ---- The FBX file itself, to write it in other ways ----

class Part:
    def __init__(self, name, vals, kids): self.name, self.vals, self.kids = name, vals, kids
    def kid(self, n): return next((k for k in self.kids if k.name == n), None)

def read(b):
    version = struct.unpack_from('<I', b, 23)[0]
    head, form = (25, '<QQQB') if version >= 7500 else (13, '<IIIB')
    def one(at):
        end, n, size, k = struct.unpack_from(form, b, at)
        if end == 0: return None, at + head
        name = b[at + head:at + head + k].decode(); at += head + k
        vals = []
        for _ in range(n):
            c = chr(b[at]); at += 1
            if c in 'SR':
                n2 = struct.unpack_from('<I', b, at)[0]; vals.append((c, b[at + 4:at + 4 + n2])); at += 4 + n2
            elif c in 'fdlibc':
                n2, zipped, size2 = struct.unpack_from('<III', b, at); raw = b[at + 12:at + 12 + size2]; at += 12 + size2
                vals.append((c, list(struct.unpack('<%d%s' % (n2, {'l': 'q', 'c': 'b'}.get(c, c)), zlib.decompress(raw) if zipped else raw))))
            else:
                f = {'Y': '<h', 'C': '<b', 'B': '<b', 'I': '<i', 'F': '<f', 'D': '<d', 'L': '<q'}[c]
                vals.append((c, struct.unpack_from(f, b, at)[0])); at += struct.calcsize(f)
        kids = []
        while at < end:
            k, at = one(at)
            if k: kids.append(k)
        return Part(name, vals, kids), end
    kids, at = [], 27
    while True:
        k, at = one(at)
        if not k: return Part('', [], kids)
        kids.append(k)

def packed(root, version, zipped=True):
    wide = version >= 7500
    head, form = (25, '<QQQB') if wide else (13, '<IIIB')
    def one(p, at):
        v = b''
        for c, x in p.vals:
            v += c.encode()
            if c in 'SR': v += struct.pack('<I', len(x)) + x
            elif c in 'fdlibc':
                raw = struct.pack('<%d%s' % (len(x), {'l': 'q', 'c': 'b'}.get(c, c)), *x)
                z = zlib.compress(raw) if zipped and len(raw) > 100 else raw
                v += struct.pack('<III', len(x), int(z is not raw), len(z)) + z
            else: v += struct.pack({'Y': '<h', 'C': '<b', 'B': '<b', 'I': '<i', 'F': '<f', 'D': '<d', 'L': '<q'}[c], x)
        at += head + len(p.name) + len(v); kids = b''
        for k in p.kids: kids += one(k, at + len(kids))
        if p.kids: kids += bytes(head)
        return struct.pack(form, at + len(kids), len(p.vals), len(v), len(p.name)) + p.name.encode() + v + kids
    o = b'Kaydara FBX Binary  \0\x1a\0' + struct.pack('<I', version)
    for p in root.kids: o += one(p, len(o))
    return o + bytes(head) + bytes(16) + struct.pack('<I', version) + bytes(120)

def text(root, version):
    def name(x):
        x = x.replace(b'"', b'&quot;')
        if b'\0\x01' in x: a, b = x.split(b'\0\x01'); x = b + b'::' + a
        return '"' + x.decode(errors='replace') + '"'
    def num(c, x): return ('T' if x else 'F') if c == 'B' else '%.15g' % x if c in 'dfDF' else str(x)
    def one(p, deep):
        t = '\t' * deep; o = t + p.name + ': '
        if len(p.vals) == 1 and p.vals[0][0] in 'fdlibc':
            c, x = p.vals[0]; row = ',\n'.join(','.join(num(c, v) for v in x[i:i + 20]) for i in range(0, len(x), 20))
            return o + (row + '\n' if version < 7000 else '*%d {\n%s\ta: %s\n%s} \n' % (len(x), t, row, t))
        if p.name == 'Content':
            s = base64.b64encode(p.vals[0][1]).decode() if p.vals else ''
            return o + ''.join(',\n' + t + '\t"' + s[i:i + 4096] + '"' for i in range(0, len(s), 4096)) + '\n'
        o += ', '.join(name(x) if c in 'SR' else num(c, x) for c, x in p.vals)
        return o + (' {\n' + ''.join(one(k, deep + 1) for k in p.kids) + t + '}\n' if p.kids or not p.vals else '\n')
    head = '; FBX %d.%d.0 project file\n; ----------------------------------------------------\n\n' % (version // 1000, version // 100 % 10)
    return (head + '\n'.join(one(p, 0) for p in root.kids if version < 7000 or p.name not in ('FileId', 'CreationTime', 'Creator'))).encode()

def old(root):
    """The way it was before things had numbers: known by their names, shapes inside the parts."""
    things = root.kid('Objects').kids; names = {}; shapes = {}; keep = []
    for t in things:
        i, n = t.vals[0][1], t.vals[1][1]
        # Textures share their names in newer files.
        if t.name == 'Texture': n = b'%d ' % i + n; t.vals[1] = ('S', n)
        if t.name == 'Geometry': shapes[i] = t; continue
        if t.name not in ('Model', 'Material', 'Texture', 'Video'): continue
        names[i] = n; keep.append(t)
    def props(p):
        for q in p.kids:
            if q.name != 'Properties70': continue
            q.name = 'Properties60'
            for e in q.kids: e.name = 'Property'; del e.vals[2]
    def flat(p):
        for k in p.kids: flat(k)
        if p.vals and p.vals[0][0] in 'fdlibc': p.vals = [({'d': 'D', 'f': 'F', 'i': 'I', 'l': 'L', 'b': 'I', 'c': 'I'}[p.vals[0][0]], x) for x in p.vals[0][1]]
    ties = []
    for c in root.kid('Connections').kids:
        how, a, b = c.vals[0], c.vals[1][1], c.vals[2][1]
        if a in shapes and b in names: next(k for k in keep if k.vals[0][1] == b).kids += shapes[a].kids; continue
        if a in names and (b in names or b == 0): ties.append(Part('Connect', [how, ('S', names[a]), ('S', names[b] if b else b'Scene\0\x01Model')] + c.vals[3:], []))
    for t in keep: del t.vals[0]; props(t); flat(t)
    s = root.kid('GlobalSettings'); s.vals = []; props(s)
    known = root.kid('Definitions')
    for t in known.kids:
        for k in t.kids: props(k)
    return Part('', [], [Part('FBXHeaderExtension', [], [Part('FBXHeaderVersion', [('I', 1003)], []), Part('FBXVersion', [('I', 6100)], [])]), root.kid('Creator') or Part('Creator', [('S', b'by hand')], []), known, Part('Objects', [], keep + [s]), Part('Connections', [], ties)])

# ---- Saving ----

def fbx(name, **how):
    f = os.path.join(out, name + '.fbx')
    bpy.ops.export_scene.fbx(filepath=f, **{'bake_anim': False, 'path_mode': 'COPY', 'embed_textures': True, 'add_leaf_bones': False, **how})
    return f
def glb(name):
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name + '.glb'), export_animations=False, export_materials='EXPORT')
def again(name, to, make):
    b = make(read(open(os.path.join(out, name + '.fbx'), 'rb').read()))
    open(os.path.join(out, to + '.fbx'), 'wb').write(b)
def groups(r):
    """Smoothing groups in place of directions: the faces of the drum that lie flat are in a group of their own."""
    no_normals(r)
    for t in r.kid('Objects').kids:
        g = t.kid('LayerElementSmoothing')
        if not g or t.vals[1][1][:9] != b'DrumShape': continue
        g.kid('Smoothing').vals = [('i', [6, 2] + [1 | 8] * (len(g.kid('Smoothing').vals[0][1]) - 2))]
    return r
def pivots(r):
    """All that other programs can do to a part and Blender doesn't write."""
    n = 0
    for t in r.kid('Objects').kids:
        if t.name != 'Model': continue
        n += 1
        q = t.kid('Properties70')
        def put(name, kind, *x): q.kids = [k for k in q.kids if k.vals[0][1] != name] + [Part('P', [('S', name), ('S', kind), ('S', b''), ('S', b'')] + [('I' if kind in (b'enum', b'bool') else 'D', v) for v in x], [])]
        put(b'RotationActive', b'bool', 1); put(b'RotationOrder', b'enum', n % 6)
        put(b'PreRotation', b'Vector3D', 10.0 * n, 20.0, -5.0); put(b'PostRotation', b'Vector3D', 15.0, -7.0 * n, 40.0)
        put(b'RotationPivot', b'Vector3D', 30.0, n * 10.0, 5.0); put(b'RotationOffset', b'Vector3D', 1.0, 2.0, n * 3.0)
        put(b'ScalingPivot', b'Vector3D', 5.0, -20.0, 30.0); put(b'ScalingOffset', b'Vector3D', 4.0, 0.0, 9.0)
        if n % 2: put(b'GeometricTranslation', b'Vector3D', 0.0, 0.25, 0.5); put(b'GeometricRotation', b'Vector3D', 0.0, 30.0, 60.0); put(b'GeometricScaling', b'Vector3D', 1.0, 2.0, 1.0)
    return r
def no_normals(r):
    for t in r.kid('Objects').kids: t.kids = [k for k in t.kids if k.name != 'LayerElementNormal']
    return r

for scene in (shapes, tree, looks, bare, bones):
    n = scene.__name__
    clear(); scene(); bpy.context.view_layer.update()
    glb(n); fbx(n, use_mesh_edges=True)
    if n == 'tree':
        again(n, 'tree-text', lambda r: text(r, 7400))
        again(n, 'pivots', lambda r: packed(pivots(r), 7400))
    if n == 'looks': again(n, 'looks-old', lambda r: text(old(r), 6100))
    if n == 'shapes':
        fbx('shapes-groups', axis_forward='Y', axis_up='Z', mesh_smooth_type='FACE')
        again('shapes-groups', 'shapes-groups', lambda r: packed(groups(r), 7700))
    if not everything: continue
    for k, how in {
        'z': dict(axis_forward='Y', axis_up='Z'), 'x': dict(axis_forward='Z', axis_up='X'), 'yz': dict(axis_forward='-X', axis_up='-Y'), 'scale-all': dict(apply_scale_options='FBX_SCALE_ALL'), 'scale-units': dict(apply_scale_options='FBX_SCALE_UNITS'),
        'scale-custom': dict(apply_scale_options='FBX_SCALE_CUSTOM'), 'no-unit': dict(apply_unit_scale=False, apply_scale_options='FBX_SCALE_UNITS'), 'baked': dict(bake_space_transform=True),
        'face': dict(mesh_smooth_type='FACE'), 'edge': dict(mesh_smooth_type='EDGE'), 'tris': dict(use_triangles=True), 'moving': dict(bake_anim=True), 'tangents': dict(use_tspace=(n == 'shapes')), 'away': dict(embed_textures=False),
    }.items(): fbx(n + '-' + k, **how)
    for k, make in {
        '6100-text': lambda r: text(old(r), 6100), '6100': lambda r: packed(old(r), 6100), '7100-text': lambda r: text(r, 7100), '7500': lambda r: packed(r, 7500), '7300-plain': lambda r: packed(r, 7300, False), '7500-text': lambda r: text(r, 7500),
    }.items(): again(n, n + '-' + k, make)
    for k in ('face', 'edge'): again(n + '-' + k, n + '-only-' + k, lambda r: packed(no_normals(r), 7400))

# What Blender's own reader makes of the pivots.
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.fbx_import(filepath=os.path.join(out, 'pivots.fbx'))
glb('pivots')
