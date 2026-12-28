import bpy, math, mathutils, os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MODEL = os.path.join(ROOT, 'assets', '3d', 'quaternius', 'body', 'Superhero_Male_FullBody.gltf')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=MODEL)
for o in list(bpy.context.scene.objects):
    if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
ms=[o for o in bpy.context.scene.objects if o.type=='MESH']
dg=bpy.context.evaluated_depsgraph_get(); pts=[]
for o in ms:
    ev=o.evaluated_get(dg); me=ev.to_mesh(); pts+=[ev.matrix_world@v.co for v in me.vertices]; ev.to_mesh_clear()
lo=mathutils.Vector([min(p[i] for p in pts) for i in range(3)]); hi=mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
ctr=(lo+hi)/2
sc=bpy.context.scene
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=max(hi-lo)*1.08
co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='SINGLE'
sc.display.shading.single_color=(0.6,0.6,0.6); sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
sc.render.resolution_x=1536; sc.render.resolution_y=1536
for i,a in enumerate([0,90,180,270]):
    r=math.radians(a); d=mathutils.Vector((math.sin(r),-math.cos(r),0))
    co.location=ctr+d*10; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=os.path.abspath(f'b{i}.png'); bpy.ops.render.render(write_still=True)
