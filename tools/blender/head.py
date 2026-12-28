import bpy, math, mathutils, os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MODEL = os.path.join(ROOT, 'assets', '3d', 'quaternius', 'body', 'Superhero_Male_FullBody.gltf')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=MODEL)
body=max((o for o in bpy.context.scene.objects if o.type=='MESH'), key=lambda o:len(o.data.vertices))
print('meshes',[(o.name,len(o.data.vertices),[g.name for g in o.vertex_groups if 'ead' in g.name]) for o in bpy.context.scene.objects if o.type=='MESH'])
import bmesh
def keep_head(o):
    g={v.index for v in o.data.vertices for w in v.groups if o.vertex_groups[w.group].name.lower() in ('head','neck','neck_01') and w.weight>0.4}
    bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in g], context='VERTS'); bm.to_mesh(o.data); bm.free()
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
for o in meshes:
    if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
    elif o.vertex_groups: keep_head(o)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and len(o.data.vertices)]
mat=bpy.data.materials.new('clay'); mat.use_nodes=True
for o in meshes:
    o.data.materials.clear(); o.data.materials.append(mat)
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
pts=[]
for o in meshes:
    ev=o.evaluated_get(dg); me=ev.to_mesh(); pts+=[ev.matrix_world@v.co for v in me.vertices]; ev.to_mesh_clear()
lo=mathutils.Vector([min(p[i] for p in pts) for i in range(3)]); hi=mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
ctr=(lo+hi)/2; size=max(hi-lo)
sc=bpy.context.scene
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=size*1.2
co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='SINGLE'
sc.display.shading.single_color=(0.6,0.6,0.6); sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
sc.render.resolution_x=sc.render.resolution_y=768
for i,a in enumerate([0,90,180,270]):
    r=math.radians(a); d=mathutils.Vector((math.sin(r),-math.cos(r),0))
    co.location=ctr+d*size*4; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=os.path.abspath(f'v{i}.png'); bpy.ops.render.render(write_still=True)
print('frame', tuple(ctr), size*1.2)
