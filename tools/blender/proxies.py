"""Samples a move for the validator: simple capsule proxies per body part, lowest mesh point, screen positions.

Runs inside Blender. The rules that judge the samples live in rules.py (plain Python, testable without Blender).
"""

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

# proxy name -> (start bone head, end bone head or 'tail:<bone>', vertex groups that give its radius)
PROXIES = {
    'head': ('neck_01', 'tail:Head', ('Head',)),
    'torso_upper': ('spine_03', 'neck_01', ('spine_03', 'spine_02', 'clavicle_l', 'clavicle_r')),
    'torso_lower': ('pelvis', 'spine_02', ('pelvis', 'spine_01')),
}
for s in ('l', 'r'):
    PROXIES.update({
        f'upperarm_{s}': (f'upperarm_{s}', f'lowerarm_{s}', (f'upperarm_{s}',)),
        f'forearm_{s}': (f'lowerarm_{s}', f'hand_{s}', (f'lowerarm_{s}',)),
        f'hand_{s}': (f'hand_{s}', f'middle_01_{s}', (f'hand_{s}',)),
        f'thigh_{s}': (f'thigh_{s}', f'calf_{s}', (f'thigh_{s}',)),
        f'calf_{s}': (f'calf_{s}', f'foot_{s}', (f'calf_{s}',)),
        f'foot_{s}': (f'foot_{s}', f'tail:ball_{s}', (f'foot_{s}', f'ball_{s}')),
    })
ACTORS = {'A': ('Wrestler_A', 'Body_A'), 'B': ('Wrestler_B', 'Body_B')}


def _point(arm, spec):
    if spec.startswith('tail:'):
        return arm.matrix_world @ arm.pose.bones[spec[5:]].tail
    return arm.matrix_world @ arm.pose.bones[spec].head


def _mesh_world(body):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    me = ev.to_mesh()
    co = np.empty(len(me.vertices) * 3, dtype=np.float64)
    me.vertices.foreach_get('co', co)
    ev.to_mesh_clear()
    co = co.reshape(-1, 3)
    m = np.array(body.matrix_world)
    return co @ m[:3, :3].T + m[:3, 3]


def _seg_dist(p, a, b):
    ab = b - a
    t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
    return np.linalg.norm(p - (a + np.outer(t, ab)), axis=1)


def measure_radii(arm, body):
    """Radius per proxy: 70th percentile distance from the proxy's own vertices to its segment, in rest pose."""
    old = arm.data.pose_position
    arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    co = _mesh_world(body)
    names = [g.name for g in body.vertex_groups]
    owner = np.full(len(body.data.vertices), -1)
    for v in body.data.vertices:
        if v.groups:
            g = max(v.groups, key=lambda g: g.weight)
            owner[v.index] = g.group
    radii = {}
    for name, (a, b, groups) in PROXIES.items():
        idx = [names.index(g) for g in groups if g in names]
        mask = np.isin(owner, idx)
        pa, pb = np.array(_point(arm, a)), np.array(_point(arm, b))
        radii[name] = float(np.percentile(_seg_dist(co[mask], pa, pb), 70)) if mask.any() else 0.05
    arm.data.pose_position = old
    bpy.context.view_layer.update()
    return radii


def _vec(a):
    return Vector((float(a[0]), float(a[1]), float(a[2])))


def _px(scene, cam, co):
    v = world_to_camera_view(scene, cam, co)
    r = scene.render
    return [round(v.x * r.resolution_x, 1), round((1 - v.y) * r.resolution_y, 1)]


def sample(frames):
    """Per frame and actor: each proxy's segment, radius and screen point; lowest mesh point."""
    sc = bpy.context.scene
    cam = sc.camera
    actors = {k: (bpy.data.objects[a], bpy.data.objects[b]) for k, (a, b) in ACTORS.items()}
    radii = {k: measure_radii(arm, body) for k, (arm, body) in actors.items()}
    out = {'fps': sc.render.fps, 'res': [sc.render.resolution_x, sc.render.resolution_y], 'radii': radii,
           'frames': []}
    for f in frames:
        sc.frame_set(f)
        fr = {'f': f, 'actors': {}}
        for k, (arm, body) in actors.items():
            co = _mesh_world(body)
            low = int(np.argmin(co[:, 2]))
            prox = {}
            for name, (a, b, _g) in PROXIES.items():
                pa, pb = _point(arm, a), _point(arm, b)
                prox[name] = {'a': [round(x, 4) for x in pa], 'b': [round(x, 4) for x in pb],
                              'px': _px(sc, cam, (pa + pb) / 2)}
            fr['actors'][k] = {'lowest': round(float(co[low, 2]), 4),
                               'lowest_px': _px(sc, cam, _vec(co[low])),
                               'proxies': prox}
        out['frames'].append(fr)
    return out
