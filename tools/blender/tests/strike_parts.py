"""Build two short strike sheets on scene copies. Run with python3 tools/blender/tests/strike_parts.py."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parents[1]


def build(part, columns, poses, channels):
    sheet = dict(move='fixture', sheet='fixture', strike_part=part, lead=dict(A='r', B='l'),
                 actions=dict(A='Fixture_A', B='Fixture_B'), timing=[[1, 0], [3, 1]],
                 phases=dict(impact=3), b_pelvis_cm=80, channels=channels,
                 columns=['frame', 'A torso', 'A hips', 'A chest', 'A knee lead', 'A knee rear',
                          'B torso', 'B head', 'B knee lead', 'B knee rear', 'B step', *columns],
                 table=[[f, 10, 0, 0, 20, 20, 0, 0, 15, 15, 0, *pose] for f, pose in zip((1, 3), poses)])
    if part == 'leg':
        sheet['strike_leg'] = 'l'
    with tempfile.TemporaryDirectory() as directory:
        tmp = Path(directory)
        scene = shutil.copy(HERE / 'wrestlers.blend', tmp)
        path = tmp / 'fixture.sheet.json'
        path.write_text(json.dumps(sheet))
        subprocess.run(['blender', '-b', scene, '--python-exit-code', '1', '-P', 'families/strike.py',
                        '--', path], cwd=HERE, env=dict(os.environ, MOVESPEC_OUT=directory), check=True)
        return json.loads((tmp / 'fixture.json').read_text())['keys']


if __name__ == '__main__':
    start, hit = build('head', ['A head'], [[20], [-25]], dict(
        targets=[dict(id='shoulder', on='B', bone='upperarm_l', offset=[0, 0, 0])],
        grips=[dict(id='hold', actor='A', bone='lowerarm_r', target='shoulder')],
        keys={'3': dict(grips=dict(hold=dict(influence=1)))}))
    for key, bend in [(start, -20), (hit, 25)]:
        assert any(op[:3] == ['bend', 'neck_01', bend] for op in key['A'])
    assert hit['grips']['hold'] == 1

    start, hit = build('leg', ['A thigh', 'A knee', 'A boot', 'A sweep'],
                       [[90, 60, 0, 60], [90, 0, 0, -30]],
                       dict(keys={'3': dict(A=dict(root=dict(yaw=45, anchor='ball_r')))}))
    for key, sign in [(start, 1), (hit, -1)]:
        leg = next(op[1]['l'] for op in key['A'] if op[0] == 'leg_support')
        assert leg['thigh'][2] * sign > .4
    assert hit['A'][-1] == ['root_pose', dict(yaw=45, anchor='ball_r')]
    print('PASS head strike with grip and sweeping left kick with pivot')
