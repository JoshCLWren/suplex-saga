"""Read-only proof renders on copied selected shaped match rigs."""
import argparse
import math
import os
import sys
import bmesh
import bpy
import numpy as np
from mathutils import Vector
HERE=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,HERE)
import wrap_paint as wp
from bake_doll_faces import face_frame

def split_head(body):
    weights=wp.head_weights(body)
    ids={p.index for p in body.data.polygons if sum(weights[i] for i in p.vertices)/len(p.vertices)>.5}
    face=body.copy()
    face.data=body.data.copy()
    face.name='Face'
    for collection in body.users_collection:collection.objects.link(face)
    for o,want in ((face,True),(body,False)):
        bm=bmesh.new();bm.from_mesh(o.data);bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if (f.index in ids)!=want],context='FACES')
        bm.verts.ensure_lookup_table()
        loose=[v for v in bm.verts if not v.link_faces]
        if loose:bmesh.ops.delete(bm,geom=loose,context='VERTS')
        bm.to_mesh(o.data);bm.free();o.data.update()
    return face

def attach(o,mat):
    o.data.materials.clear();o.data.materials.append(mat)
    for p in o.data.polygons:p.material_index=0

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--model',required=True);parser.add_argument('--textures',required=True)
    parser.add_argument('--out',required=True);parser.add_argument('--faces',default='0,1,2,3,16')
    parser.add_argument('--size',type=int,default=320);parser.add_argument('--hide-hair',action='store_true')
    a=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    os.makedirs(a.out,exist_ok=True)
    _,meshes=wp.import_model(a.model)
    meshes=wp.remove_eyebrows(meshes)
    body=max(meshes,key=lambda o:len(o.data.vertices))
    eyes=next(o for o in meshes if 'eye' in o.name.lower() and o is not body)
    print('Model parts',[(o.name,len(o.data.vertices)) for o in meshes])
    if a.hide_hair:
        for o in meshes:
            if 'hair' in o.name.lower():o.hide_render=True
    low,high,eye,basis=face_frame(body,eyes)
    face=split_head(body)
    print('Split mesh',len(body.data.vertices),len(face.data.vertices),len(eyes.data.vertices))
    center=Vector(basis@((low+high)/2));forward=Vector(-basis[:,1]);left=Vector(basis[:,0])
    sc=bpy.context.scene
    camera=bpy.data.cameras.new('EvidenceCam');camera.type='ORTHO';camera.ortho_scale=max(high-low)*1.8
    co=bpy.data.objects.new('EvidenceCam',camera);sc.collection.objects.link(co);sc.camera=co
    sc.render.engine='BLENDER_WORKBENCH';sc.display.shading.light='FLAT';sc.display.shading.color_type='TEXTURE'
    sc.display.shading.show_shadows=False;sc.display.shading.show_cavity=False;sc.display.shading.show_specular_highlight=False
    sc.render.film_transparent=True;sc.view_settings.view_transform='Standard'
    sc.render.resolution_x=a.size;sc.render.resolution_y=a.size;sc.render.resolution_percentage=100
    fs=range(24) if a.faces=='all' else map(int,a.faces.split(','))
    for i in fs:
        tag=f'{i:02d}'
        for obj,name in [(face,'face'),(eyes,'eyes')]:
            mat=wp.make_material(name+'_paint',os.path.join(a.textures,f'{name}_{tag}.png'))
            tex=next(n for n in mat.node_tree.nodes if n.type=='TEX_IMAGE')
            mat.node_tree.nodes.active=tex
            attach(obj,mat)
        for key,deg in [('front',0),('3q',-35),('side',-90),('opposite',90),('back',180)]:
            rad=math.radians(deg);direction=forward*math.cos(rad)+left*math.sin(rad)
            co.location=center+direction*3;co.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
            sc.render.filepath=os.path.join(a.out,f'{tag}_{key}.png');bpy.ops.render.render(write_still=True)
if __name__=='__main__':main()
