"""Exercise channel geometry and IK playback on the Blender test scene."""

import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import movespec
import posing as p
from families.channels import compile_channels


def near(a, b):
    assert (a - b).length < .0001, (a, b)


a = p.wrestler('A')
p.clear_constraints(a)
p.reset(a)
p.place(a, 0)
pivot = p.bone_world(a, 'ball_l')
p.root_pose(a, dict(anchor='ball_l', yaw=90))
near(p.bone_world(a, 'ball_l'), pivot)
near(p.axis(a, 'fwd'), Vector((0, 1, 0)))
p.root_pose(a, dict(absolute=True, pitch=90, roll=90, world=[.4, .3, 1.5]))
near(p.axis(a, 'up'), Vector((0, -1, 0)))
near(p.bone_world(a, 'pelvis'), Vector((.4, .3, 1.5)))

p.place(a, 0)
p.leg_support(a, dict(l=dict(support='foot'), r=dict(thigh=[1, 0, 0], calf=[0, -1, 0])))
assert abs(p.bone_world(a, 'ball_l').z - .03) < .0001
assert p.bone_world(a, 'ball_r').z > .2
p.leg_support(a, dict(r=dict(support='knee', height=.08)))
assert abs(p.bone_world(a, 'calf_r').z - .08) < .0001

# An upright opponent can leave the mat before the suplex angle crosses 100 degrees.
b = p.wrestler('B')
p.reset(b)
p.place(b, .6)
p.plant(b)
movespec.run_step(b, ['root_pose', dict(world=[.6, 0, 1.35], pitch=-16)])
near(p.bone_world(b, 'pelvis'), Vector((.6, 0, 1.35)))
assert min(p.bone_world(b, 'ball_' + side).z for side in 'lr') > .25

p.place(a, 0)
p.fist(a, 'l')
target = dict(on='A', bone='upperarm_l', offset=[.25, -.25, 0])
p.hand_pose(a, 'l', target, dict(open=1))
near(p.bone_world(a, 'hand_l'), p.bone_world(a, 'upperarm_l') + Vector((.25, 0, -.25)))
assert a.pose.bones['index_01_l'].rotation_quaternion.angle < .0001

spec = dict(move='fixture', actions=dict(A='fixture_A', B='fixture_B'),
            setup=dict(stance=dict(A=0, B=.6)),
            keys=[dict(sheet=i, frame=i, A=[['place', 0]], B=[['place', .6]], grips={}) for i in range(3)])
compile_channels(spec, dict(targets=[dict(id='hip', on='B', bone='pelvis', offset=[0, 0, 0])],
                            grips=[dict(id='reach', actor='A', bone='lowerarm_r', target='hip')],
                            keys={'0': dict(grips=dict(reach=dict(influence=1))),
                                  '1': dict(grips=dict(reach=dict(offset=[.1, .2, 0], influence=.5)))}))
movespec.build(spec)
for frame, expected in enumerate([(1, 0), (0, .5), (0, 0)]):
    bpy.context.scene.frame_set(frame)
    bindings = a.pose.bones['lowerarm_r'].constraints
    assert tuple(c.influence for c in bindings) == expected
    near(bindings[1].target.matrix_world.translation - bindings[0].target.matrix_world.translation,
         Vector((-.1, 0, .2)))
print('FIXTURE ok   root, asymmetric support, hand reach and grip switching')
