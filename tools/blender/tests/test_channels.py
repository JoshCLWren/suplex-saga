"""Sheet compilation is independent of Blender. Physical checks live in channel_poses.py."""

import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from families.channels import compile_channels


class Channels(unittest.TestCase):
    def setUp(self):
        self.keys = [dict(sheet=f, A=[], B=[], grips={'wrap': .8}) for f in [1, 3, 5]]
        self.setup = dict(targets=[dict(id='waist', on='B', bone='pelvis', offset=[0, .1, 0]),
                                   dict(id='shoulder', on='B', bone='upperarm_l', offset=[.1, 0, 0])],
                          grips=[dict(id='wrap', actor='A', bone='lowerarm_l', target='waist')])
        self.spec = dict(keys=self.keys, setup=self.setup)

    def test_prop_uses_hand_target_and_per_key_grip(self):
        self.setup['targets'].append(dict(id='palm', on='B', bone='hand_l', offset=[0, 0, .08]))
        poses = {str(f): dict(prop=dict(grip=[f / 100, 0, 0], rotation=[0, f, 0])) for f in (1, 3, 5)}
        compile_channels(self.spec, dict(prop=dict(target='palm', boxes=[]), keys=poses))
        self.assertEqual(self.setup['prop']['target'], 'palm')
        self.assertEqual([k['prop'] for k in self.keys], [row['prop'] for row in poses.values()])

    def test_reject_non_hand_or_missing_prop_pose(self):
        with self.assertRaisesRegex(ValueError, 'hand'):
            compile_channels(self.spec, dict(prop=dict(target='waist'), keys={}))
        target = dict(id='palm', on='A', bone='hand_r', offset=[0, 0, -.08])
        with self.assertRaisesRegex(ValueError, 'sheet 1'):
            compile_channels(self.spec, dict(targets=[target], prop=dict(target='palm'), keys={}))

    def test_root_only_on_requested_actor_and_key(self):
        root = dict(anchor='ball_l', yaw=90, pitch=-20, roll=15, world=[0, 0, .03])
        compile_channels(self.spec, {'keys': {'3': {'B': {'root': root}}}})
        self.assertEqual(self.keys[1]['B'], [['root_pose', root]])
        self.assertEqual(self.keys[0]['B'] + self.keys[1]['A'] + self.keys[2]['B'], [])

    def test_legs_follow_root(self):
        legs = dict(l=dict(support='foot'), r=dict(support='free', calf=[-1, 0, 0]))
        compile_channels(self.spec, {'keys': {'1': {'A': {'legs': legs, 'root': {'yaw': 30}}}}})
        self.assertEqual(self.keys[0]['A'], [['root_pose', {'yaw': 30}], ['leg_support', legs]])

    def test_switch_reuses_binding_and_restores_default(self):
        switch = dict(target='shoulder', offset=[.2, .1, 0], influence=.45)
        compile_channels(self.spec, {'keys': {f: {'grips': {'wrap': switch}} for f in ['1', '3']}})
        self.assertEqual(len(self.setup['grips']), 2)
        self.assertEqual(self.setup['targets'][-1]['bone'], 'upperarm_l')
        self.assertEqual(self.setup['targets'][-1]['offset'], switch['offset'])
        self.assertEqual(self.keys[1]['grips'], {'wrap': 0, 'channel_0': .45})
        self.assertEqual(self.keys[2]['grips'], {'wrap': .8})

    def test_hand_waits_for_other_actor(self):
        hand = dict(target='shoulder', open=1, influence=.6)
        compile_channels(self.spec, {'keys': {'5': {'A': {'hands': {'l': hand}}}}})
        self.assertEqual(self.keys[2]['finish'], [['A', ['hand_pose', 'l', self.setup['targets'][1], hand]]])

    def test_reject_missing_key_and_bad_weight(self):
        for keys in [{'2': {}}, {'1': {'grips': {'wrap': {'influence': 2}}}}]:
            with self.assertRaises(ValueError):
                compile_channels(self.spec, {'keys': keys})
