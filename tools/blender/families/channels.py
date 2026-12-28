"""Compile optional sheet channels into self-contained pose steps and static IK slots."""


def index(items):
    result = {item['id']: item for item in items}
    if len(result) != len(items):
        raise ValueError('duplicate channel id')
    return result


def weight(value):
    if not 0 <= value <= 1:
        raise ValueError('influence must be in [0, 1]')
    return value


def compile_channels(spec, channels):
    setup = spec['setup']
    targets = index(setup.get('targets', []) + channels.get('targets', []))
    if 'prop' in channels:
        prop = channels['prop']
        target = targets.get(prop['target'])
        if not target or target['bone'] not in ('hand_l', 'hand_r'):
            raise ValueError('prop target must ride a hand')
        setup['prop'] = prop
        for key in spec['keys']:
            frame = str(key['sheet'])
            pose = channels['keys'].get(frame, {}).get('prop', {})
            if any(len(pose.get(k, [])) != 3 for k in ('grip', 'rotation')):
                raise ValueError(f'sheet {frame}: prop needs grip and rotation triples')
            key['prop'] = pose
    grips = index(setup.get('grips', []) + channels.get('grips', []))
    keys = {str(k['sheet']): k for k in spec['keys']}
    variants = {}
    for frame, row in channels['keys'].items():
        if frame not in keys:
            raise ValueError(f'no emitted sheet key {frame}')
        key = keys[frame]
        for actor in 'AB':
            pose = row.get(actor, {})
            if 'root' in pose:
                key[actor].append(['root_pose', pose['root']])
            if 'legs' in pose:
                key[actor].append(['leg_support', pose['legs']])
            for side, hand in pose.get('hands', {}).items():
                target = targets[hand['target']]
                weight(hand.get('influence', 1))
                key.setdefault('finish', []).append([actor, ['hand_pose', side, target, hand]])
        for gid, change in row.get('grips', {}).items():
            grip = grips[gid]
            weights = key['grips']
            amount = weight(change.get('influence', weights.get(gid, 0)))
            tid = change.get('target', grip['target'])
            target = targets[tid]
            # Blender cannot keyframe an IK constraint's target pointer. Give each
            # distinct binding its own constraint and key its influence instead.
            if tid != grip['target'] or 'offset' in change:
                binding = (gid, tid, tuple(change.get('offset', target['offset'])))
                if binding not in variants:
                    name = f'channel_{len(variants)}'
                    if name in targets or name in grips:
                        raise ValueError(f'reserved channel id {name}')
                    variants[binding] = name
                    targets[name] = dict(target, id=name, offset=list(binding[2]))
                    grips[name] = dict(grip, id=name, target=name)
                weights[gid] = 0
                gid = variants[binding]
            weights[gid] = amount
    setup.update(targets=list(targets.values()), grips=list(grips.values()))
