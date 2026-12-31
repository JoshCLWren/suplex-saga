/** Authored arena data, one source for inferred type, validation and generated JSON schema. */
import { number, object, text, oneOf, optional, list, type Infer } from '../moveFile/schema';

const positive = (description: string, max = 50) => number(description, { min: 0.001, max });
const nonnegative = (description: string, max = 50) => number(description, { min: 0, max });
const fraction = (description: string) => number(description, { min: 0, max: 1 });
const coordinate = (description: string) => number(description, { min: -50, max: 50 });
const colour = (description: string) => text(description, '^#[0-9A-Fa-f]{6}$');
const point = (description: string) =>
  object(description, {
    x: coordinate('World x metres'),
    y: coordinate('World y metres'),
    z: coordinate('World z metres'),
  });
const screen = (description: string) =>
  object(description, {
    x: fraction('Horizontal fraction of projected image'),
    y: fraction('Vertical fraction of projected image'),
  });
const dimensions = (description: string) =>
  object(description, {
    width: positive('Width in metres'),
    height: positive('Height in metres'),
    depth: positive('Depth in metres'),
  });
const trim = (description: string) =>
  object(description, {
    extra: nonnegative('Width and depth added to platform, metres'),
    height: positive('Thickness in metres'),
    y: coordinate('Centre height relative to mat'),
    rounded: nonnegative('Corner round radius, metres'),
  });
const material = (description: string) =>
  object(description, {
    colour: colour('sRGB hexadecimal base colour'),
    roughness: fraction('Material roughness'),
    metalness: fraction('Material metalness'),
    emissive: optional(
      object('Optional self-lighting material', {
        colour: colour('Emitted colour'),
        intensity: nonnegative('Emissive intensity', 10),
      })
    ),
  });
const cornerColour = oneOf('Turnbuckle pad colour', ['red', 'blue']);
const layer = (description: string, name: string) =>
  object(description, {
    key: text('Texture key', '^[a-z0-9_]+$'),
    file: text('Content-addressed generated PNG path', `^assets/3d/ring/[a-z0-9-]+-${name}-[a-f0-9]{8}\\.png$`),
  });
const fixtureBox = object('A decorative gym architecture box, separate from the ring', {
  id: text('Unique descriptive fixture ID', '^[a-z0-9-]+$'),
  material: oneOf('Decorative material from this arena', ['floor', 'wall', 'panelling', 'strut', 'rubber', 'lamp']),
  size: dimensions('Box dimensions'),
  at: point('Box centre'),
  rounded: nonnegative('Rounded-box corner radius, metres'),
});

export const arena = object('An arena presentation profile. Lengths are metres unless explicitly stated.', {
  format: oneOf('Arena data version', ['arena.v1']),
  id: text('Arena ID, also the JSON file name without extension', '^[a-z][a-z0-9_-]*$'),
  name: text('Display name'),
  view: object('Logical projected ring image and playable reference mat anchors', {
    width: positive('Logical image width in pixels', 4096),
    height: positive('Logical image height in pixels', 4096),
    matHalf: positive('Half-width of logical reference mat in metres'),
    matWidth: positive('Projected reference mat width as fraction of image', 1),
    matDepth: positive('Projected reference mat depth as fraction of image', 1),
    matCentreY: fraction('Vertical reference mat centre as fraction of image'),
  }),
  model: object('Physical dimensions of the generated 3D ring', {
    platformWidth: positive('Platform outer width, metres'),
    platformDepth: positive('Platform outer depth, metres'),
    platformHeight: positive('Platform height above venue floor, metres'),
    postX: positive('Half span between opposite posts on x, metres'),
    postZ: positive('Half span between opposite posts on z, metres'),
    postHeight: positive('Post top above mat'),
    ropeHeights: object('Three rope levels in increasing order above mat', {
      bottom: positive('Bottom rope height'),
      middle: positive('Middle rope height'),
      top: positive('Top rope height'),
    }),
    ropeRadius: positive('Physical rope radius'),
    padInset: positive('Corner pad inset toward centre'),
    padTrimOffset: nonnegative('Pad trim centre above rope'),
    padTrimHeight: positive('Pad trim thickness'),
  }),
  camera: object('Authored camera projection and match framing profile; fitting algorithm stays code', {
    matDistance: positive('Distance from projection plane to mat centre'),
    nearPlane: positive('Perspective near clip metres'),
    farPlane: positive('Perspective far clip metres', 200),
    renderScale: positive('Integer output pixel multiplier', 4),
    clearColour: colour('Base transparent-layer renderer clear colour'),
    matchTurnDegrees: number('Shared match pair turn in degrees', { min: -90, max: 90 }),
    portraitMaxWidth: positive('Portrait phone width threshold, pixels', 4096),
    portraitSinglesFill: positive('Portrait singles ring width fill multiplier', 4),
    portraitGymSinglesFill: positive('Physical first-gym portrait singles ring width fill multiplier', 4),
    portraitOtherFill: positive('Other portrait ring width fill multiplier', 4),
    desktopFill: positive('Default ring width fill multiplier', 4),
    wrestlerWidthDivisor: object('Existing viewport athlete framing width divisors', {
      many: positive('Three or more athletes', 1000),
      pair: positive('Two active count', 1000),
      singles: positive('Portrait singles', 1000),
      other: positive('Other formats', 1000),
    }),
  }),
  layout: object('Existing projected gym and ringside presentation anchors', {
    artTop: fraction('Fraction of art above safe ring area'),
    topRopeY: fraction('Far top rope logical height as image fraction'),
    man: fraction('Reference athlete height as image fraction'),
    apron: object('Partner anchors, near man first', {
      front: screen('First apron partner'),
      back: screen('Second apron partner'),
    }),
    manager: screen('Manager anchor'),
    side: object('Left side rope projected markers', {
      backX: fraction('Far x'),
      backY: fraction('Far y'),
      frontX: fraction('Near x'),
      frontY: fraction('Near y'),
    }),
    nearRopeOpacity: object('Presentation opacity of foreground ropes', {
      idle: fraction('Standing/menu opacity'),
      active: fraction('During a move or pin'),
    }),
  }),
  art: object('Reviewed byte-addressed layers generated from this arena', {
    base: layer('Base ring and venue layer', 'base'),
    front: layer('Foreground rope layer', 'front'),
    posts: layer('Foreground post layer', 'posts'),
  }),
  authoring: object(
    'Move-file compatibility coordinates. This is deliberately not a second physical ring; the game maps the authored corner into the actual projected pad.',
    {
      cornerOffset: positive('Active corner offset from move start'),
      ropeHalf: positive('Reference rope square half-span'),
      postHeight: positive('Authoring post height'),
      padTop: positive('Authoring turnbuckle foot contact height'),
      topRope: positive('Authoring top rope height'),
      middleRope: positive('Authoring middle rope height'),
      apronOutside: nonnegative('Apron offset beyond reference ropes'),
      guide: object('Optional move editor ring guide display; does not change authored contact positions', {
        matExtra: nonnegative('Extra guide mat width and depth'),
        matThickness: positive('Guide mat thickness'),
        matY: coordinate('Guide mat centre height'),
        matColour: colour('Guide mat colour'),
        postWidth: positive('Guide post width'),
        postColour: colour('Guide post colour'),
        ropeWidth: positive('Guide rope thickness'),
        ropeColour: colour('Guide rope colour'),
        ropeOpacity: fraction('Guide rope opacity'),
        activePostWidth: positive('Active corner post width'),
        activePostOpacity: fraction('Active post opacity'),
        pad: object('Guide active corner pad', {
          width: positive('Width'),
          height: positive('Thickness'),
          depth: positive('Depth'),
          colour: colour('Pad colour'),
        }),
      }),
    }
  ),
  materials: object('Actual approved woven canvas and real geometry materials', {
    canvas: object('Deterministic woven canvas texture and surface finish', {
      size: positive('Integer square texture side in pixels', 2048),
      repeatX: positive('Texture repeats across width', 16),
      repeatY: positive('Texture repeats across depth', 16),
      roughness: fraction('Canvas roughness'),
      base: object('Base RGB byte values', {
        red: nonnegative('Red', 255),
        green: nonnegative('Green', 255),
        blue: nonnegative('Blue', 255),
      }),
      seed: nonnegative('Deterministic weave PRNG seed', 2147483647),
      threadSize: positive('Even integer block size in pixels', 64),
      alternatingAmplitude: nonnegative('Alternating weave brightness variation', 32),
      grainAmplitude: nonnegative('Coarse thread grain brightness variation', 32),
    }),
    ropes: object('Bottom, middle and top rope colours and roughness', {
      bottom: colour('Lowest rope'),
      middle: colour('Middle rope'),
      top: colour('Highest rope'),
      roughness: fraction('Rope roughness'),
    }),
    border: material('Mat border'),
    apron: material('Apron/cladding'),
    edge: material('Apron stitching'),
    goldTrim: material('Gold apron trim'),
    padTrim: material('Cream pad trim'),
    steel: material('Steel posts'),
    padRed: material('Red pad'),
    padBlue: material('Blue pad'),
    ropeTie: material('Dark rope ties'),
    fastener: material('Post fasteners'),
    floor: material('Gym floor'),
    wall: material('Gym wall'),
    panelling: material('Gym panelling'),
    strut: material('Gym struts'),
    rubber: material('Dark rubber'),
    lamp: material('Gym lamp'),
  }),
  details: object('Authored generated ring details; dimensions in metres', {
    platform: object('Raised platform, border, trim and stitching', {
      rounded: nonnegative('Platform corner rounding'),
      border: trim('Canvas border geometry'),
      gold: trim('Apron gold band'),
      canvas: object('Canvas surface', {
        subtract: nonnegative('Width and depth removed from platform'),
        height: positive('Canvas thickness'),
        y: coordinate('Canvas centre height'),
        rounded: nonnegative('Canvas rounding'),
      }),
      hem: object('Low front reinforced apron hem', {
        subtract: nonnegative('Width removed from platform'),
        height: positive('Hem height'),
        depth: positive('Hem depth'),
        bottomOffset: nonnegative('Height above bottom of platform'),
        outside: nonnegative('Offset from front of platform'),
      }),
      stitching: object('Front vertical apron seams', {
        positions: list('Ordered seam x centres in metres', coordinate('Seam x')),
        width: positive('Seam width'),
        heightSubtract: nonnegative('Height removed from platform'),
        depth: positive('Seam depth'),
        outside: nonnegative('Offset from front'),
      }),
    }),
    post: object('Post, cap and angled pad details', {
      radius: positive('Physical post radius'),
      foot: object('Post base', {
        size: dimensions('Base size'),
        y: coordinate('Base centre height'),
        rounded: nonnegative('Rounding radius'),
      }),
      cap: object('Post cap', { size: dimensions('Cap size'), rounded: nonnegative('Rounding radius') }),
      connectorRadius: positive('Pad connector radius'),
      pad: object('Angled turnbuckle pad', { size: dimensions('Pad size'), rounded: nonnegative('Pad rounding') }),
      trim: object('Pad top trim', {
        width: positive('Trim width'),
        depth: positive('Trim depth'),
        rounded: nonnegative('Trim rounding'),
      }),
      colours: object('Corner pad colour arrangement', {
        farLeft: cornerColour,
        farRight: cornerColour,
        nearLeft: cornerColour,
        nearRight: cornerColour,
      }),
    }),
    ties: object('Rope stack ties, positions as fractions of half span', {
      fractions: list('Ordered tie positions', number('Fraction of half-span', { min: -1, max: 1 })),
      width: positive('Tie width'),
      depth: positive('Tie thickness'),
    }),
  }),
  lighting: object('Physical gym lighting and soft shadows', {
    hemisphere: object('Ambient sky/ground light', {
      sky: colour('Sky light tint'),
      ground: colour('Ground light tint'),
      intensity: nonnegative('Intensity', 10),
    }),
    key: object('Shadow-casting main directional light', {
      colour: colour('Light colour'),
      intensity: nonnegative('Intensity', 10),
      at: point('Light position'),
      shadow: object('Orthographic shadow volume', {
        size: positive('Integer square shadow map pixels', 8192),
        left: coordinate('Shadow left'),
        right: coordinate('Shadow right'),
        top: coordinate('Shadow top'),
        bottom: coordinate('Shadow bottom'),
        normalBias: nonnegative('Normal shadow bias', 1),
      }),
    }),
    fill: object('Directional fill', {
      colour: colour('Light colour'),
      intensity: nonnegative('Intensity', 10),
      at: point('Light position'),
    }),
  }),
  backdrop: object('Simple gym architectural fixtures, generated by script', {
    boxes: list('Ordered decorative box meshes', fixtureBox),
  }),
});
export type Arena = Infer<typeof arena>;
export type ArenaMaterial = Infer<ReturnType<typeof material>>;
export const rgb = (hex: string): number => Number.parseInt(hex.slice(1), 16);
