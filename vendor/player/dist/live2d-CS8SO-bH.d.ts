/**
 * Strands of hanging hair that bend along their own centre line (rig.json `parts[].strand`).
 *
 * A strand is a path from its root to its tip. Its root stays with whatever it grows out of;
 * from there the bend builds up along the length, so the middle swings a little and the tip
 * swings most, and the strand keeps its length instead of being sheared. Two pendulums drive
 * it: the first bends the strand as a whole, the second, which follows later, adds the curl of
 * the last stretch. A strand may grow out of another one and then rides on it.
 *
 * No WebGL here, so the tests run the same arithmetic as the renderer.
 */
interface StrandSpec {
  /** Centre line at rest, canvas px, root first. */
  readonly path: readonly (readonly [number, number])[];
  /** Id of the strand part this one grows out of. */
  readonly parent?: string;
  /** 0 = an inner strand (short, quick swing) ... 1 = an outer one (wide, slow, late swing). */
  readonly outer: number;
  /** Bend at the tip for a pendulum at 1, radians. */
  readonly amp: number;
}
/**
 * Custom part meshes (rig.json parts[].mesh): vertices in canvas px, triangles, a content hash.
 *
 * A part without `mesh` keeps the engine's rectangular grid. A part with one is drawn and deformed
 * on these vertices; their texture coordinates come from their position in the part's box, so
 * only positions and triangles are stored. The hash names the exact vertex set: per-vertex data
 * written against a mesh records it, so a regenerated mesh cannot be paired with stale data.
 */
interface PartMesh {
  /** x0, y0, x1, y1, ... in canvas px. */
  readonly vertices: readonly number[];
  /** Vertex index triples. */
  readonly triangles: readonly number[];
  /** meshHash(vertices, triangles). */
  readonly hash: string;
}
type Pair = [number, number];
/** One rest seam, in canvas coordinates. The artist's closed stroke, cavity
 * and lip are still independent rig layers. Pigments are points in the two
 * open layers' UVs, so a palette edit follows the original textures. */
interface LipSeamConfig {
  line: string;
  cavity: string;
  lip: string;
  at: Pair;
  slope: number;
  form: number;
  lineRadius: number;
  radii: Pair;
  shade: Pair;
  edge: Pair;
  tongue: Pair;
  tooth: Pair;
}
/**
 * Arm swing that stays in the picture.
 *
 * Arms swing around the shoulder (ParamArmL / ParamArmR: negative = inward, positive = outward).
 * Arms drawn close to the canvas edge lose their hands past the frame on an outward swing. With
 * rig.json "armSwing": { "keepInFrame": true }, the outward angle is eased with tanh toward the
 * largest angle at which no art pixel of that arm crosses the canvas edge (or goes further out
 * than it already is at rest), so the arm slows and stops at the edge instead of being cut.
 */
interface ArmSwingConfig {
  /** Radians at ParamArm = -1 (inward). */
  readonly in: number;
  /** Radians at ParamArm = +1 (outward). */
  readonly out: number;
  readonly keepInFrame: boolean;
}
/**
 * Glue: keep the seam between two parts closed whatever the deformers do to each.
 *
 * Pairs are found by position, not vertex number: at load every vertex of part A within `near`
 * px of part B (optionally inside a box) is paired with B's nearest vertex, and the other way
 * round. So glue fits grid and mesh parts alike and survives regenerating a mesh.
 *
 * Each frame, after every part is deformed (and grips applied), each glued vertex's displacement
 * from rest moves toward the weighted mean of its pairs' displacements:
 *   d = weight * dA + (1 - weight) * dB,   dA' = lerp(dA, d, s),   dB' = lerp(dB, d, s)
 * Working on displacements keeps the pair's rest offset, so parts that merely touch stay touching.
 * A vertex in several pairs needs a few rounds to settle; the closed seam is solved first and
 * strength then blends toward it (see applyGlues), independent of the order of glues or pairs.
 */
interface GlueStrength {
  readonly param: string;
  readonly keys: readonly number[];
  readonly values: readonly number[];
}
interface RigGlue {
  readonly id: string;
  readonly a: string;
  readonly b: string;
  /** Pairing distance at rest, canvas px. */
  readonly near: number;
  /** Only vertices inside this box (canvas px) are paired. */
  readonly within?: {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
  };
  /** Share of A in the meeting point: 1 = B follows A, 0 = A follows B. */
  readonly weight: number;
  /** 0..1, constant or over one parameter (piecewise linear, held past the ends). */
  readonly strength: number | GlueStrength;
  readonly mirrorOf?: string;
}
/** One keyform: control-point deltas (canvas px); rotation deformers also carry angle/scale. */
interface KeyformPose {
  readonly dx: readonly number[];
  readonly dy: readonly number[];
  readonly angle?: number;
  readonly scale?: number;
  /** Control-net forms only: sparse extra deltas on evaluation-lattice points (local detail). */
  readonly detail?: KeyformDetail;
}
/** Sparse lattice deltas: point indices (row-major on the lattice) and their x / y offsets. */
interface KeyformDetail {
  readonly idx: readonly number[];
  readonly dx: readonly number[];
  readonly dy: readonly number[];
}
/** Normalized keyform grid as the parser hands it to the renderer. */
interface RigKeyforms {
  /** Parameter ids, 1..3. */
  readonly axes: readonly string[];
  /** Ascending keys per axis. */
  readonly keys: readonly (readonly number[])[];
  /** Parameter default per axis (resolved from the parameter registry). */
  readonly defaults: readonly number[];
  /** One form per key combination, first axis fastest; null = omitted. */
  readonly forms: readonly (KeyformPose | null)[];
  /**
   * 'linear' (default): straight lines between neighbouring keys. 'extended': per axis, the
   * parabola through three neighbouring keys (with exactly three keys, the parabola through all
   * of them; with more, adjacent parabolas are cross-faded along each segment). Keyforms are
   * still hit exactly; only the path between them changes.
   */
  readonly interpolation?: 'linear' | 'extended';
}
/** A box on the canvas, in pixels. */
type Head9AxisRect = Readonly<{
  x: number;
  y: number;
  w: number;
  h: number;
}>;
/**
 * One pose of a deformer: an offset for each of its points, row by row, in canvas pixels. A
 * rotation deformer has a single point (its origin) and may also turn (`angle`, degrees) and
 * grow (`scale`, 1 = unchanged).
 */
type Head9AxisGridPose = Readonly<{
  dx: readonly number[];
  dy: readonly number[];
  angle?: number;
  scale?: number;
}>;
/**
 * The nine pose names of an old rig, and where each sits: [turn, tilt], each -1, 0 or 1, for a
 * head angle of -30, 0 or +30 degrees on that axis.
 */
declare const POSE_AT: {
  readonly center: readonly [0, 0];
  readonly left: readonly [-1, 0];
  readonly right: readonly [1, 0];
  readonly up: readonly [0, 1];
  readonly down: readonly [0, -1];
  readonly upLeft: readonly [-1, 1];
  readonly upRight: readonly [1, 1];
  readonly downLeft: readonly [-1, -1];
  readonly downRight: readonly [1, -1];
};
type Head9AxisPoseKey = keyof typeof POSE_AT;
/** The poses an old rig gives one deformer. Any of them may be missing. */
type Head9AxisGridSet = { readonly [K in Head9AxisPoseKey]?: Head9AxisGridPose; };
/**
 * A deformer in a nested deformer tree, with one keyform per 3x3 head pose.
 *
 * Children are nested inside their parent: a child warp's grid points (and a child
 * rotation deformer's origin) live in the parent's space and are carried through the parent's
 * current deformation, and a vertex is placed by its own deformer's final grid. So dragging a
 * parent carries every child along, and a child keeps its shape relative to the deformed parent.
 *
 * - warp (default): a lattice of grid points, interpolated bilinearly; points outside the box
 *   are extrapolated linearly from the edge cells.
 * - rotation: an origin, angle and scale. Everything under it moves rigidly (translate, rotate,
 *   scale), so a warp above it cannot distort it: its origin follows the parent warp and its
 *   angle follows the parent's local turn at the origin.
 */
interface Head9AxisDeformer extends Head9AxisGridSet {
  readonly id: string;
  /** Display name for editors. */
  readonly name?: string;
  /** Parent deformer id, or undefined for a root. */
  readonly parent?: string;
  /** Parts bound directly to this deformer (each part binds to at most one deformer). */
  readonly parts: readonly string[];
  /** Rest-space canvas box the grid spans. Vertices outside use the clamped edge value. */
  readonly bounds: Head9AxisRect;
  /**
   * Warp lattice: [columns, rows] of divisions. The keyform grids then hold
   * (columns + 1) * (rows + 1) points, row-major, interpolated bilinearly as a warp
   * deformer. Omitted, the keyforms are the 4x4 cubic Bezier grids used everywhere else.
   */
  readonly lattice?: readonly [number, number];
  /** 'warp' (default) or 'rotation'. */
  readonly type?: 'warp' | 'rotation';
  /** Rotation deformers: rest-space pivot. Their keyforms hold one point (origin offset). */
  readonly origin?: readonly [number, number];
  /**
   * Parameter-driven keyform grid. The parser always fills it (legacy 3x3 poses convert to a
   * ParamAngleX x ParamAngleY grid); the renderer reads only this.
   */
  readonly keyforms?: RigKeyforms;
  /** Set when this deformer was built as the mirror image of another one (rig.json `mirrorOf`). */
  readonly mirrorOf?: string;
  /** Bezier control-net degree [u, v] when the keyforms were authored as control points. */
  readonly control?: readonly [number, number];
  /** The authored control-point keyforms (keyforms holds them sampled onto the lattice). */
  readonly controlKeyforms?: RigKeyforms;
}
/** What a rig says about turning its head (rig.json `head9Axis`). */
type HeadTurnConfig = Readonly<{
  version: 1;
  /** The deformer tree, when the rig keeps it here rather than at the top level. */
  deformers?: readonly Head9AxisDeformer[];
  /**
   * How much of the renderer's built-in head parallax stays on while the deformers run: 1 keeps
   * all of it (also the value when the rig says nothing), 0 leaves the turning to the deformers.
   */
  parallaxScale: number;
}>;
/** Built-in signals a chain may read besides parameters. */
declare const PHYSICS_SIGNALS: readonly ["breeze1", "breeze2", "aquatic", "gravityX", "gravityY", "shakeX", "shakeY"];
type PhysicsSignal = (typeof PHYSICS_SIGNALS)[number];
interface PhysicsTerm {
  /** Parameter to read (exactly one of param / signal). */
  readonly param?: string;
  readonly signal?: PhysicsSignal;
  readonly weight: number;
  /** `angle` terms: value treated as rest (default: the parameter's default). */
  readonly center?: number;
  /** `move` terms: clamp the normalized speed to +-clamp before weighting. */
  readonly clamp?: number;
  /** `move` terms: use the speed's magnitude (both directions push the same way). */
  readonly abs?: boolean;
}
interface PhysicsNode {
  /** Longer = slower, wider swing. */
  readonly length: number;
  /** How strongly it reacts to the move input and to the segment above. */
  readonly reaction: number;
  /** How fast a swing dies out. */
  readonly damping: number;
  /** How hard it is pulled back toward the segment above. */
  readonly stiffness: number;
  /** Output multiplier. */
  readonly scale: number;
}
interface PhysicsOutput {
  readonly param: string;
  /** Segment index (0 = root). */
  readonly node: number;
  /** Optional extra clamp of the written value. */
  readonly clamp?: number;
}
type PhysicsIntensity = 'none' | 'cloth' | 'jelly' | 'ear';
interface PhysicsChainSpec {
  readonly id: string;
  readonly nodes: readonly PhysicsNode[];
  readonly angle: readonly PhysicsTerm[];
  readonly move: readonly PhysicsTerm[];
  /** 'user': the user's hair stiffness/damping sliders scale this chain; 'fixed': they do not. */
  readonly springs: 'user' | 'fixed';
  /** Extra stiffness / damping multipliers for this chain. */
  readonly stiffness: number;
  readonly damping: number;
  /** Which user intensity slider scales both inputs. */
  readonly intensity: PhysicsIntensity;
  /** 'hair': the character pack's render.hairPhysics tuning also applies (legacy packs). */
  readonly tuning?: 'hair';
  /** Cap on the move input (after weights): tracking spikes or extreme values cannot fling it. */
  readonly limit?: number;
  /** Overall strength 0..1 of this chain's outputs (default 1). */
  readonly mix?: number;
  readonly outputs: readonly PhysicsOutput[];
}
declare const DEFAULT_PHYSICS_CHAINS: readonly PhysicsChainSpec[];
interface RigBlendDeformerTarget {
  /** Index into the manifest's deformer list. */
  readonly deformer: number;
  /** One-axis keyform grid over the blend's parameter, lattice-sized, base form zero. */
  readonly keyforms: RigKeyforms;
}
/** Soft move: points within the ellipse at `at` (radii r) move by `move`, smoothly fading out. */
interface VertexBrush {
  readonly at: readonly [number, number];
  readonly r: readonly [number, number];
  readonly move: readonly [number, number];
}
/** Raw per-vertex offsets on a custom mesh (sparse: vertex indices and their x / y deltas). */
interface VertexOffsets {
  readonly idx: readonly number[];
  readonly dx: readonly number[];
  readonly dy: readonly number[];
}
/** One key's per-vertex shape: brushes and/or raw offsets (index 0 = base = empty). */
interface VertexShape {
  readonly brushes: readonly VertexBrush[];
  readonly offsets?: VertexOffsets;
}
interface RigBlendPartTarget {
  readonly part: string;
  /** Opacity difference per key (index 0 = base = 0). */
  readonly opacity: readonly number[];
  /** Per-vertex shape per key, or absent when the blend changes only opacity. */
  readonly shapes?: readonly VertexShape[];
  /** Mesh hash the raw offsets were written against. */
  readonly meshHash?: string;
}
interface RigBlend {
  readonly id: string;
  readonly param: string;
  readonly keys: readonly number[];
  readonly deformers: readonly RigBlendDeformerTarget[];
  readonly parts: readonly RigBlendPartTarget[];
  /** Set when built as the mirror image of another blend. */
  readonly mirrorOf?: string;
}
declare const CHARACTER_ID_BRAND: unique symbol;
/** Branded character identifier created exclusively by the pack registry boundary. */
type CharacterId = string & {
  readonly [CHARACTER_ID_BRAND]: true;
};
interface EyeGazeConfig {
  irisX: number;
  irisUpY: number;
  irisDownY: number;
  pupilX: number;
  pupilUpY: number;
  pupilDownY: number;
  highlightMainX: number;
  highlightMainY: number;
  highlightSubX: number;
  highlightSubY: number;
}
/** Feathered transitions in the undeformed canvas, so the boundaries follow the art. */
interface HairFinish {
  /** Intervals may run in either direction. At the end the paint lies behind the other strands. */
  fadeX?: readonly [number, number];
  fadeY?: readonly [number, number];
  /** Follow the painted contour from y0 to y1 with a signed horizontal stroke width in px. */
  ink?: readonly [number, number, number];
}
type Point2 = readonly [number, number];
/** Rest geometry of a tilted cylindrical hat, specified in canvas pixels. */
interface HatShape {
  part: string;
  /** Centres of the two ellipses and radius of the brim. */
  top: Point2;
  brim: Point2;
  radius: number;
  /** Minor / major radius of the top ellipse in the front view. */
  opening: number;
  /** A band passing from under the opposite edge of the brim down to the temple. */
  band: {
    part: string;
    seat: Point2;
    end: Point2;
  };
  /** Centre and enclosing radius of the metal buckle on the front bow. */
  buckle: {
    at: Point2;
    radius: number;
  };
  /** Optional cast from the moving brim onto the crown. Distance and penumbra in drawing pixels. */
  contact?: {
    alpha: number;
    depth: number;
    soft: number;
    /** Horizontal UV interval from the lifted edge to full contact. */
    ramp?: Point2;
  };
  /** A pendant carried by the pin joined to the brim. */
  pin: Point2;
  pendant: Point2;
  /** Hanging ribbon, with two weighted ends branching below the loop. */
  ribbon: {
    part: string;
    /** The back of a loop uses the same material coordinates and swing as the front. */
    returnPart?: string;
    tie: Point2;
    ends: readonly [Point2, Point2];
  };
}
interface BodiceRig {
  /** Base of the neck and centres of the two metal ornaments in canvas pixels. */
  neck: Point2;
  choker: Point2;
  buckle: Point2;
  lapel: string;
  /** Contact point of the hand lying across the chest. */
  wrist: Point2;
  /** A soft toy painted on a sleeve, carried at a fixed point on the chest. */
  plush: {
    part: string;
    at: Point2;
  };
}
interface SkirtDrape {
  waist: Point2;
  /** Vertical rest levels of the lowest frill and shoe attachment, and half width of the skirt. */
  hem: number;
  feet: number;
  halfWidth: number;
  panels: readonly [{
    part: string;
    at: Point2;
  }, {
    part: string;
    at: Point2;
  }];
  cord: string;
}
interface CordBridge {
  part: string;
  /** Start and end of the illustrated arc, each [x, y, slope, line width] in model space. */
  from: readonly [number, number, number, number];
  to: readonly [number, number, number, number];
  ink: readonly [number, number, number];
  /** Restore the luminance of the surviving line when the matte darkened it. */
  lift?: number;
}
interface CharacterRenderConfig {
  /** Native display scale with optional anisotropic filtering and a small LOD bias. */
  sampling?: {
    anisotropy: number;
    mipBias: number;
    /** Only apply the extra filter to these groups. Native display resolution stays global. */
    filterGroups?: readonly Live2DPartMeta['group'][];
  };
  /** Continue a cut cord through gaps exposed when the skirt moves. */
  cordBridge?: CordBridge;
  skirtDrape?: SkirtDrape;
  bodice?: BodiceRig;
  /** Power applied to the procedural cheek tint when blush is already painted. */
  cheekCurve?: number;
  /** Visibility of lash and brow tips through side locks relative to the fringe. */
  sideHairThrough?: number;
  bangsShadow: {
    /** Optional RGB tint in the texture's [0, 1] color space. */
    color?: [number, number, number];
    /** Limit a split fringe to one shadow per forehead pixel. */
    singleLayer?: boolean;
    /** Signed offsets along the skull, in drawing pixels, for locks on a curved forehead. */
    inset?: Readonly<Record<string, number>>;
    /** Filter radius in canvas px for the joined shadow. */
    soft?: number;
    alpha: number;
    offsetY: number;
    /**
     * How far the fringe stands in front of the forehead, canvas px. With render.light the
     * shadow is cast from the light each frame instead of using offsetY.
     */
    depth?: number;
  };
  /** The scene's key light, for shadows cast live (render.bangsShadow.depth, backHairShadow.depth). */
  light?: SceneLight;
  eyeGaze?: EyeGazeConfig;
  /**
   * Canvas y (0-1, like the rig's neckPivot) of the collar's top edge under the chin, for a
   * rig whose neck pivot sits inside a high collar. The neck bends only above it; the
   * collar below moves with the body.
   */
  collarTop?: number;
  /**
   * How much the chest and shoulders rise and sink with the head's up/down angle
   * (ParamAngleY), as a multiplier of the default (1). 0 keeps the body still while the head
   * nods, as in the official Cubism tutorials; the neck then shows its own stretch.
   */
  shoulderLift?: number;
  /**
   * Upper lashes ride the eye white's closing lid and thin out, so the shut eye is the lash
   * itself; the closed-eye layer is then only used for smile-closed eyes. Lower lashes ride
   * the white's bottom edge the same way, so none of the face shows under a narrowed eye.
   */
  lashBend?: boolean;
  /** Ease the drawn lashes into an upturned smile without swapping artwork during a blink. */
  smileBend?: boolean;
  /**
   * Mouth outlines keep their drawn width as the mouth stretches: the open mouth's layers and
   * the rounded mouth get a vertex every pixel, and those near the outline keep their rest
   * distance to it, so A, I, E, O and U all show the same line.
   */
  mouthLine?: boolean;
  /** Keep the line and opening registered, with a screen-filtered contour. */
  lipSeam?: LipSeamConfig;
  /**
   * Per-character hair physics tuning on top of the user's physics settings. Both default to 1.
   * `damping` scales the hair chains' damping (bangs, side, back, ahoge): higher settles faster.
   * `impulse` scales how hard head and body motion flings the hair.
   */
  hairPhysics?: HairPhysicsTuning;
  /**
   * Bangs and side locks move as one head of hair: the same depth on head turns and the same
   * sway at the same height, so a side lock never slides against the bangs next to it.
   */
  frontHairUnified?: boolean;
  /**
   * How much of a head tilt (ParamAngleZ) long hair below the neck takes back as it hangs, 0 to
   * 1. The default 0.58 suits hair to the shoulder blades; hair to the waist or knees swings out
   * like a board at that, and wants 0.85 or more.
   */
  hairHang?: number;
  /**
   * Front hair and headwear turned as one solid about the head's axis, roots and tips alike;
   * replaces the root pinning of hairRootPin for the front hair.
   */
  headSolid?: {
    /** Middle of the dome's base (ear height), canvas px. */
    at: readonly [number, number];
    /** Half width, height, depth of the hair's dome, px. */
    radii: readonly [number, number, number];
    /** Degrees at a full turn, look up, look down, as the face turns. */
    turn: number;
    up: number;
    down: number;
    /** px the neck carries the head at a full turn, and what a full look up and down adds. */
    neck: readonly [number, number, number];
    /** Depth of the continuous cheek surface at the nose bridge, px. */
    faceDepth?: number;
    /** Shoulder of the front hair's depth profile, 0..1. Eases the turn at the temples. */
    hairRoundness?: number;
    /** How far the back of the head (globeLayer `behind`) lies behind the axis, px. */
    back?: number;
    /**
     * How much of that way round the back of the head goes at each sixth of a full turn, head
     * turned to the viewer's left and right: evens out how fast it comes into view. Default 1.
     */
    backKeys?: {
      left: readonly number[];
      right: readonly number[];
    };
    /** A stiff hat: how far it stands in front of the head's axis, px. */
    headwear?: {
      depth: number;
      shape?: HatShape;
      /** A clip on the hair sewn to it: the seam, and over what length the clip leaves it, px. */
      join?: {
        part: string;
        at: readonly [number, number];
        reach: number;
      };
    };
  };
  /**
   * Arc-face turn: the roots of the bangs and side locks stay on the crown (rigging spec: the
   * roots on top of the head do not move). Points above at[1] take the head surface's motion
   * at `at` (as hair of `kind` has it there, like a hat's headAnchor); below, the pin fades
   * out over `band` px and the strands turn by their own field.
   */
  hairRootPin?: {
    at: readonly [number, number];
    kind: 'bangs' | 'side' | 'back' | 'headwear';
    band: number;
    /** How far strands arc over the round of the skull on a turn: 0 straight, 1 level at the tips. */
    arc?: number;
    /** With arc: the edge of the headwear over the front hair, points in order of x. The arc starts there. */
    edge?: readonly (readonly [number, number])[];
  };
  /**
   * Arc-face turn, the back of the head as a globe (rigging spec §5.3): the back hair's
   * outline stays put while the hair inside it turns, so hair hidden at rest rolls out from
   * behind the head instead of the whole layer sliding. `rim` px: how far in from the outline
   * the turn reaches full strength. Applies above the neck; hanging lengths are unchanged.
   */
  backHairGlobe?: {
    rim: number;
    /** Paint the revealed side of the turning hemisphere over the inner locks. */
    cover?: boolean;
    /** Effective depth in px of the long locks draped over the shoulders. */
    drapeDepth?: number;
    /** RGBA control colour for the shaded roots behind the jaw. */
    nape?: readonly [number, number, number, number];
    finish?: Readonly<Record<string, HairFinish>>;
  };
  /**
   * Jelly eyes: how strongly the iris, pupil and highlights lag behind and squash with the
   * eye-jelly physics (ParamEyeJellyX/Y). 1 is the engine default; 2 to 3 reads clearly as a
   * soft, wobbling eye. Range 0..4.
   */
  eyeJelly?: {
    gain: number;
  };
  /**
   * How much the upper lashes' outer wing flicks with the lash-wiggle physics (ParamLashWiggle),
   * 0..1. 1 (the default) flicks; 0 keeps the lashes still, e.g. for stiff painted lashes.
   */
  lashWiggle?: number;
  /**
   * Arc-face turn: false leaves out the nose fold and its side shading drawn on the turned face,
   * for a face painted with only a dot or a short line for a nose. Default true.
   */
  noseProfile?: boolean;
  /**
   * With render.light: the jaw (face) and side locks cast a soft shadow on the body layer, so
   * the neck and collar are shaded under the head and the shadow moves as it turns and nods.
   * depth: how far in front of the neck each caster stands, canvas px.
   */
  neckShadow?: {
    alpha: number;
    color?: [number, number, number];
    soft: number;
    depth: {
      face: number;
      side: number;
    };
  };
  /**
   * Arc-face rigs, BodyAngleX: the upper torso turns as a cylinder. The front of the chest
   * (collar, bow) travels `front` eye spans toward the turn at full BodyAngleX while the
   * shoulders' outline holds, so the near side widens and the far side narrows; the near
   * collarbone drops and the far one rises by `clavicle` spans at the shoulder.
   */
  torsoTurn?: {
    front: number;
    clavicle: number;
  };
  /**
   * The face, side locks and bangs cast a soft shadow on the back hair, drawn live so it
   * follows the front hair as it sways (for back hair art without a painted-in shadow).
   * Offsets in canvas px; `soft` spreads the edge over that many px.
   */
  backHairShadow?: BackHairShadow;
}
interface BackHairShadow {
  alpha: number;
  color?: [number, number, number];
  offsetX: number;
  offsetY: number;
  soft: number;
  /**
   * How far in front of the back hair each kind of caster stands, canvas px. With render.light
   * the shadow is cast from the light each frame: offset and softness follow the head's turn.
   */
  depth?: {
    face: number;
    side: number;
    bangs: number;
  };
}
/** A directional light: unit vector toward the light, x right, y down, z toward the viewer. */
interface SceneLight {
  dir: readonly [number, number, number];
  /** Filter joined cast coverage in drawing space. */
  softCast?: boolean;
  /** Maximum grazing reach as a factor of front-facing length. */
  maxReach?: number;
}
interface HairPhysicsTuning {
  damping: number;
  impulse: number;
}
/** Capabilities derived purely from a loaded rig's parts — never hardcoded per character. */
interface RigCapabilities {
  readonly ledGlow: boolean;
  readonly whaleTail: boolean;
  readonly headFins: boolean;
  readonly catEars: boolean;
  readonly starryEyes: boolean;
  /** A blend of the rig shows something with ParamEyeHeart / ParamPose / ParamPoseB. */
  readonly eyeHeart?: boolean;
  readonly pose?: boolean;
  readonly poseB?: boolean;
  /** Torso layers carry a chest region that the local bust mesh-deform field can drive. */
  readonly bust: boolean;
  /** The rig has head deformers, or parts that fade with the head's angle: the head-turn switch applies to it. */
  readonly head9Axis: boolean;
}
/**
 * Resolved bust (chest) region in canvas pixels for the local mesh-deformation field.
 * `left` / `right` follow the character's own sides (same convention as eyeLCenter / eyeRCenter).
 */
interface RigBustConfig {
  readonly left: readonly [number, number];
  readonly right: readonly [number, number];
  /** Elliptical influence radius [rx, ry] in pixels; the field falls to exactly zero at the rim. */
  readonly radius: readonly [number, number];
  /** Per-rig motion multiplier (flat chest ≈ 0.4, full ≈ 1.0). */
  readonly amount: number;
  /** True when the rig author placed the anchors; false when estimated from face landmarks. */
  readonly explicit: boolean;
}
/** Per-character shaping of the procedural head turn (rig.json faceTurn.shape). */
interface FaceTurnShape {
  /** Widens the far eye about its own center on a full turn, as a fraction of its width. */
  readonly farEye?: number;
  /** Lean of the face's horizontal lines on a level turn, looking up and looking down. */
  readonly tiltLevel?: number;
  readonly tiltUp?: number;
  readonly tiltDown?: number;
  /** Looking up, lowers what lies above the eye line in proportion to its height: the forehead foreshortens. */
  readonly foreheadUp?: number;
  /** Looking down, raises what lies below the eye line in proportion to its depth: the lower face foreshortens. */
  readonly lowerDown?: number;
  /** Multiplies how much the eye line and brows bow (n looking up, U looking down). */
  readonly bow?: number;
  /** Bends the mouth into an n looking up and a U looking down, in spans at its corners. */
  readonly mouthBow?: number;
  /** Looking up, extra neck length between the collar and the jaw, as a fraction of the neck. */
  readonly neckUp?: number;
  /** Looking up, how much further the jaw's shadow reaches down the neck (1 = twice as far). */
  readonly jawShadowUp?: number;
  /** On a full turn, moves the near-side side hair back out by this many spans, off the near cheek. */
  readonly sideHairNear?: number;
  /** Extra nod at full AngleY, in radians, rotating each point about an axis behind the face by its depth. */
  readonly pitchExtra?: number;
  /** pitchExtra looking down, when it differs from looking up. */
  readonly pitchExtraDown?: number;
  /** Looking down, raises the mouth toward the nose by this many spans. */
  readonly mouthDown?: number;
  /** Looking up, widens the top of the neck toward the jaw (1 = twice as wide at the head). */
  readonly neckFlareUp?: number;
  /** 0–1: how firmly the hidden top of the neck hangs from the jaw on a collar-pinned rig. */
  readonly neckHang?: number;
  /**
   * Narrows the far eye on a turn where it would reach past the face's outline. 0 (default)
   * off, 1 ends the eye on the outline; between, its lashes still stand out past it a little.
   */
  readonly eyeInside?: number;
  /** Each eye's lids arch into an n looking up (corners drop), flatten looking down. 0 = off. */
  readonly eyeArch?: number;
  /** Looking down the upper lid comes down over the eye (half closed). 0 = off. */
  readonly eyeLidDown?: number;
}
/** Looking 20 degrees down, level and 20 degrees up. */
type PitchTriple = readonly [down: number, level: number, up: number];
/**
 * Where a painted feature sits on the turning face, on top of the built-in projection. Canvas px
 * in the face's own frame (along and across the eye line) at 20 degrees. The feature moves as
 * one piece, so its drawing keeps the shape the projection gives it.
 */
interface FeaturePlace {
  /** Travel toward the turn with the head turned 20 degrees; mirrored for the other side. */
  readonly turn?: PitchTriple;
  /**
   * Share of the whole shift left at a full 30 degree turn, eased in from 20 degrees on, for a
   * feature that would run into the far eye. Without it the travel goes on growing with the turn.
   */
  readonly turnEnd?: number;
  /** Drop with the head pitched 20 degrees, turned or not: [down, up]. */
  readonly drop?: readonly [down: number, up: number];
  /** Eyes only: further drop of the eye on the far side with the head turned 20 degrees. */
  readonly far?: PitchTriple;
  /** Nose only: [x, y, radius] of nose shading painted on the face, which goes with the nose. */
  readonly skin?: readonly [x: number, y: number, radius: number];
  /** Nose only: what the closed mouth's layer shows above this canvas y is the nose's line. */
  readonly lineAbove?: number;
}
/**
 * Tucks in the corner of the jaw on the side turned toward the viewer, fading out along the
 * outline toward the chin and the ear and across the cheek. Lengths in eye spans except `turn`.
 */
interface JawPlace {
  /** Canvas px the corner moves in with the head turned 20 degrees, and no more than that at 30; mirrored for the other side. */
  readonly turn: PitchTriple;
  /** Height of the corner below the eye line. */
  readonly corner: number;
  /** How far up the outline the shift reaches, looking down, level and up. */
  readonly above: PitchTriple;
  /** How far down the outline toward the chin it reaches. */
  readonly below: number;
  /** How far across the cheek it reaches. */
  readonly across: number;
  /** Share of the shift that also goes up. */
  readonly lift: number;
  /**
   * The front hair lying on that corner goes in with it, by one field over all its layers: how
   * far out from the jaw (looking down, level, up) and how far below the corner it reaches.
   */
  readonly hair?: {
    readonly out: PitchTriple;
    readonly below: number;
  };
}
/** Feature placement over the head angles (rig.json faceTurn.place). */
interface FaceTurnPlace {
  readonly eyes?: FeaturePlace;
  readonly nose?: FeaturePlace;
  readonly mouth?: FeaturePlace;
  readonly jaw?: JawPlace;
}
/**
 * Optional per-rig multiplier for procedural head parallax/roll (`fAx`, `fAy`, `fAzRad`), e.g. for
 * Q-chibi proportions. Does not rescale `head9Axis` keyform evaluation.
 */
interface RigHeadRangeConfig {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}
/**
 * Optional localized chin/jaw mesh pull driven by `ParamMouthOpenY` across both `face_base`
 * and `face_extra` (e.g. muzzle/chin layers), keeping vertices above `pivotY` fixed.
 */
interface RigJawMeshConfig {
  readonly dropPx: number;
  readonly pivotY: number;
  readonly width: number;
  readonly bottomY?: number;
}
/** Gains on mouth inputs and geometry for the mouth shaping code. Omitted fields keep schema-2 defaults. */
interface RigMouthProfile {
  /** Fraction of mouth_cavity height, from the top, that stays fixed while the mouth opens. Range (0, 1). Default 0.24. */
  readonly hingeV?: number;
  /** Scales ParamMouthOpenY, ParamMouthUpperUp, and ParamMouthLowerDown. 0 keeps the cavity hidden. Range [0, 2]. Default 1. */
  readonly openGain?: number;
  /** Scales ParamMouthForm (smile and frown). Range [0, 2]. Default 1. */
  readonly formGain?: number;
  /** Scales funnel and pucker (O and U rounding). Range [0, 2]. Default 1. */
  readonly roundGain?: number;
  /** Scales press and shrug. Range [0, 2]. Default 1. */
  readonly pressGain?: number;
  /** Scales ParamMouthX. Range [0, 2]. Default 1. */
  readonly shiftGain?: number;
  /** Multiplies each fixed pixel offset in mouth shaping, such as the 4.2 px corner lift. Range (0, 4]. Default 1. */
  readonly pxScale?: number;
  /** Scales the fixed chin pull used when jawMesh is absent. 0 disables it, as for a visor. Range [0, 2]. Default 1. */
  readonly fallbackJawGain?: number;
}
/** Hair and headwear projection model for procedural head turns (`rig.json` `faceTurn.hairModel`). */
type FaceTurnHairModel = 'keyform' | 'analytic';
/** Procedural head-turn configuration (`rig.json` `faceTurn`). */
interface RigFaceTurnConfig {
  readonly chinHeight: number;
  readonly neckJoin?: readonly [number, number];
  /** Per-character shaping of the procedural head turn; omitted fields keep the defaults. */
  readonly shape?: FaceTurnShape;
  /** Moves the eyes, nose and mouth as whole pieces over the head angles. */
  readonly place?: FaceTurnPlace;
  /**
   * Takes the waves out of the turned face's outline from cheek to chin: how far along the line
   * the fit looks either way, in eye spans. Left out, the outline stays as the turn gives it.
   */
  readonly fairOutline?: number;
  /**
   * Hair and headwear projection model on procedural head turns. Omitted / `'keyform'` keeps the
   * legacy keyform tables; `'analytic'` unifies all head-attached roles on a single fold-free
   * analytic `HeadSolid` + `RearHair` surface.
   */
  readonly hairModel?: FaceTurnHairModel;
}
/** Normalized schema-2 RigManifest with guaranteed pixel-space anchors and part pivots. */
interface ParsedRigManifest {
  readonly faceTurn?: RigFaceTurnConfig;
  readonly headRange?: RigHeadRangeConfig;
  /**
   * How much of a head tilt (ParamAngleZ) long hair below the neck takes back as it hangs, 0 to
   * 1. Overrides `renderConfig.hairHang` when declared.
   */
  readonly hairHang?: number;
  readonly jawMesh?: RigJawMeshConfig;
  readonly mouth?: RigMouthProfile;
  readonly schema: 2;
  readonly packId: CharacterId;
  readonly contentHash: string;
  readonly modelName: string;
  readonly version: string;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly headPivot: readonly [number, number];
  readonly neckPivot: readonly [number, number];
  readonly eyeLCenter: readonly [number, number];
  readonly eyeRCenter: readonly [number, number];
  readonly mouthCenter: readonly [number, number];
  readonly parts: Live2DPartMeta[];
  readonly bust: RigBustConfig | null;
  readonly head9Axis: HeadTurnConfig | null;
  /** Pendulum chains from rig.json `physics.chains`, or null for the engine's built-in chains. */
  readonly physics: readonly PhysicsChainSpec[] | null;
  /** Physics step rate from rig.json physics.fps, or null for the default 60. */
  readonly physicsFps: number | null;
  /** The character's own expressions (rig.json `expressions`), or null for the shared presets. */
  readonly expressions: readonly ExpressionPreset[] | null;
  /** The character's own mouth shapes REST/A/I/U/E/O (rig.json `visemes`), or null for the shared ones. */
  readonly visemes: readonly VowelPreset[] | null;
  /** Blend layers from rig.json `blends` (empty when none). */
  readonly blends: readonly RigBlend[];
  /** Seams kept closed between parts (applied after every part is deformed). */
  readonly glue: readonly RigGlue[];
  /** Arm swing amplitudes and the keep-in-frame limit (rig.json "armSwing"), or null for the defaults. */
  readonly armSwing: ArmSwingConfig | null;
  readonly capabilities: RigCapabilities;
}
/**
 * A part that shows only while the head is turned some way: the shading on the far cheek, a
 * layer meant for the profile. rig.json gives it per part as `angleOpacity`, for the turn
 * (x, ParamAngleX) and the nod (y, ParamAngleY) separately; both in degrees.
 *
 * On one axis the part is at maxOpacity between the end of its fade-in and the start of its
 * fade-out, at minOpacity before the fade-in starts and after the fade-out ends, and eases
 * between the two across each fade. A side with no fade stays at maxOpacity.
 */
interface AngleFadeAxis {
  readonly minOpacity: number;
  readonly maxOpacity: number;
  readonly fadeInStart?: number;
  readonly fadeInEnd?: number;
  readonly fadeOutStart?: number;
  readonly fadeOutEnd?: number;
}
interface PartAngleFade {
  readonly x?: AngleFadeAxis;
  readonly y?: AngleFadeAxis;
}
type ParamId = 'ParamAngleX' | 'ParamAngleY' | 'ParamAngleZ' | 'ParamEyeLOpen' | 'ParamEyeROpen' | 'ParamEyeLSmile' | 'ParamEyeRSmile' | 'ParamEyeBallX' | 'ParamEyeBallY' | 'ParamEyeBallDiffX' | 'ParamEyeBallDiffY' | 'ParamEyeStarry' | 'ParamEyeHeart' | 'ParamBrowLY' | 'ParamBrowRY' | 'ParamBrowLAngle' | 'ParamBrowRAngle' | 'ParamBrowLForm' | 'ParamBrowRForm' | 'ParamMouthOpenY' | 'ParamMouthForm' | 'ParamMouthFunnel' | 'ParamMouthPucker' | 'ParamMouthX' | 'ParamMouthTongueOut' | 'ParamMouthPress' | 'ParamMouthShrug' | 'ParamMouthUpperUp' | 'ParamMouthLowerDown' | 'ParamNoseSneer' | 'ParamCheekPuff' | 'ParamCheek' | 'ParamBodyAngleX' | 'ParamBodyAngleY' | 'ParamBodyAngleZ' | 'ParamBodyPosX' | 'ParamBodyPosY' | 'ParamBodyPosZ' | 'ParamArmL' | 'ParamArmR' | 'ParamPose' | 'ParamPoseB' | 'ParamBreath' | 'ParamCatEarGlow' | 'ParamHairFront' | 'ParamHairSide1' | 'ParamHairSide2' | 'ParamHairBack1' | 'ParamHairBack2' | 'ParamHairBackOut1' | 'ParamHairBackOut2' | 'ParamAhoge' | 'ParamCatEarBounce' | 'ParamEyeJellyX' | 'ParamEyeJellyY' | 'ParamLashWiggle' | 'ParamSkirtSway' | 'ParamSkirtSway2' | 'ParamRibbonSway' | 'ParamTailSway' | 'ParamBustX' | 'ParamBustY' | 'ParamHeadRibbon1' | 'ParamHeadRibbon2' | 'ParamHeadPendant';
type ParamGroupId = 'head' | 'eyes' | 'brows' | 'mouth' | 'body' | 'physics';
interface ParamDefinition {
  id: ParamId;
  label: string;
  labelZh: string;
  group: ParamGroupId;
  min: number;
  max: number;
  defaultValue: number;
  step: number;
  unit?: string;
  readOnlyPhysics?: boolean;
}
type ParamValues = Record<ParamId, number>;
interface PartRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
declare const PART_GROUPS: readonly ["hair", "head", "face", "accessory", "body"];
interface Live2DPartMeta {
  id: string;
  name: string;
  nameZh: string;
  group: (typeof PART_GROUPS)[number];
  src: string;
  zIndex: number;
  /** Optional relative draw-order anchor resolved against part IDs or semantic layer tokens. */
  zAnchor?: PartZAnchor;
  pivot: [number, number];
  bounds: PartRect;
  meshCols: number;
  meshRows: number;
  visible: boolean;
  opacity: number;
  clipBy?: string;
  /** With clipBy: draw the part only where the clip part is NOT (Cubism's inverted mask). */
  clipInvert?: boolean;
  /** Never drawn itself; only used as another part's clip mask (clipBy). */
  maskOnly?: boolean;
  /** Opt-in (or explicit opt-out) for cybernetic LED glow on cat_ear layers. */
  ledGlow?: boolean;
  /** Cubism-style blend: 'multiply' darkens what is under the part (a shadow drawn as a multiply layer). Applies when the part is clipped. */
  blend?: 'multiply';
  /**
   * Deform exactly like another part's role: 'face_base' makes a shading or highlight layer laid over the
   * face follow the face's own procedural motion (same bounds give the same mesh coordinates), without
   * the face's shader blush and without standing in for the face when the jaw line is read.
   */
  roleAs?: 'face_base';
  /**
   * A body part deliberately carried by a head deformer (a neck whose top follows the jaw while
   * its foot stays in the collar). Without it a head deformer refuses body-following parts.
   */
  rideHead?: boolean;
  /** Keeps this part's `at` point (canvas px) locked onto the live position of the same point on `part`. */
  grip?: PartGrip;
  /** Fades the part in or out as the head turns or nods (see angleFade.ts). Applies while the head deformers run. */
  angleOpacity?: PartAngleFade;
  /**
   * Declared role (snake_case PartRole name, e.g. "eye_lashes_upper"). Decides how the engine
   * moves the part and which deformers may carry it. Omitted: guessed from the id.
   */
  role?: string;
  /** Declared side: the character's own left (L), right (R) or centre (C). Omitted: from the id. */
  side?: 'L' | 'R' | 'C';
  /**
   * Custom mesh (canvas px vertices + triangles + hash).
   * Without it the part is drawn on a meshCols x meshRows grid over its box.
   */
  mesh?: PartMesh;
  /**
   * Gravity drape for loose cloth inside a rigid part (a wide sleeve's hem below the hand).
   * Weights 0 (rigid) to 1 (free hem) on a (cols+1) x (rows+1) grid over the part's box,
   * row-major from the top. The weighted cloth swings with the cloth physics and keeps
   * hanging down while the part rotates. Used by arm parts.
   */
  drape?: PartDrape;
  /**
   * Arm parts posed against the body (a hand on the chest, an arm hugging something): 0 hangs
   * from the shoulder as a rigid limb (default), 1 moves every point with the torso under it,
   * so the hand stays where it touches the body while the body turns.
   */
  followBody?: number;
  /**
   * A rigid part worn on the head (a hat, a strap): on the arc-face head turn it moves as one
   * piece with the head surface at `at` (canvas px), taking the motion that hair of `kind`
   * has there. Without it such parts move point by point with their role's field.
   */
  headAnchor?: {
    at: readonly [number, number];
    kind: 'bangs' | 'side' | 'back' | 'headwear';
  };
  /**
   * Front hair split into strand groups (rigging spec: a fringe in pieces): on the arc-face
   * turn the whole piece swings about its roots by the turn at its own centre, so the pieces
   * on the near side spread apart and those on the far side close up instead of stretching.
   */
  strandGroup?: boolean | number;
  /**
   * The back of the head as a globe in three layers (rigging spec §5.3): `base` keeps the round
   * outline on the head, `fill` (painted wider, clipped to the base) rolls out from behind as
   * the head turns, `line` is the outline drawn over both and moves with the base. `behind` is
   * the back of the head: drawn below all of them, hidden from the front, it comes out on the
   * side the head turns away from (render.headSolid.back).
   */
  globeLayer?: 'base' | 'fill' | 'line' | 'behind';
  /** A strand of back hair that bends along its own centre line, root still, tip swinging most. */
  strand?: StrandSpec;
  /**
   * Optional hair deformation regime for `hair_bangs` and `hair_side` parts:
   * `'tuft'` runs a 360° root-anchored cantilever beam (also auto-enabled when omitted with
   * `pivotRelY > 0.70`); `'hang'` forces standard downward-hanging hair sway.
   */
  hairMode?: 'hang' | 'tuft';
  /**
   * Long hanging hair (a twintail) that swings as one piece from its root. Without it a
   * twintail turns rigidly with the head, which flings a long one sideways on a head tilt.
   * With it the root rides the head while the strand turns about the root by the hair pendulum
   * and keeps hanging. Twintail role only.
   */
  swing?: TwintailSwing;
}
interface TwintailSwing {
  /** Turn of the whole strand at full hair swing, radians (0..1.5). */
  amp: number;
  /** Share of the head's roll the strand still takes (0..1, default 0.25). */
  follow?: number;
  /** Share of the twintail's own bend it keeps on top of the swing (0..1, default 0.35). */
  bend?: number;
}
interface PartDrape {
  cols: number;
  rows: number;
  weights: number[];
  /** Hem swing in canvas px at full cloth physics. Default 30. */
  amp?: number;
}
type PartGripMode = 'blend' | 'rigid' | 'pendulum';
interface PartZAnchor {
  above?: string;
  below?: string;
}
interface PartGrip {
  part: string;
  at: [number, number];
  /** Optional grip transfer mode: `'blend'` (default), `'rigid'`, or `'pendulum'`. */
  mode?: PartGripMode;
  /** Optional second rest-pose anchor (canvas px) enabling rigid 2-point similarity tracking. */
  at2?: [number, number];
  /** Optional target part for `at2` when distinct from `part`. */
  part2?: string;
}
interface ExpressionPreset {
  id: string;
  name: string;
  nameZh: string;
  accent: string;
  description: string;
  params: Partial<ParamValues>;
}
interface VowelPreset {
  id: 'A' | 'I' | 'U' | 'E' | 'O' | 'REST';
  label: string;
  kana: string;
  params: Partial<ParamValues>;
}
interface PhysicsConfig {
  enabled: boolean;
  hairStiffness: number;
  hairDamping: number;
  eyeJellyIntensity: number;
  clothIntensity: number;
  earBounce: number;
  /** Bust local mesh-deform physics strength (0 = off). */
  bustIntensity: number;
  /** Bust softness: higher = lower spring rate and less damping (longer, looser jiggle). */
  bustSoftness: number;
  breathEnabled: boolean;
  breathSpeed: number;
  breathAmp: number;
  autoBlink: boolean;
  blinkInterval: number;
  ledPulse: boolean;
}
interface PhysicsExternalForce {
  gravityX: number;
  gravityY: number;
  impulseX: number;
  impulseY: number;
}
type TrackingMode = 'manual' | 'cursor' | 'gyro' | 'demo' | 'webcam';
type TrackingSource = 'webcam' | 'iphone';
/** Optional webcam face-tracking frame rate cap (`0` = unlimited / native monitor rate). */
type WebcamFpsLimit = 0 | 30 | 60;
interface IPhoneBridgeStatus {
  connected: boolean;
  receiving: boolean;
  iphoneIp: string;
  iphonePort: number;
  listenPort: number;
  pps: number;
  pcIps: string[];
  lastError: string | null;
}
interface SharedStudioControl {
  characterId?: CharacterId;
  expressionId?: string;
  partVisibility?: Record<string, boolean>;
  calibrateSeq?: number;
  trackingConfig?: Partial<FaceTrackingConfig>;
}
interface FaceTrackingConfig {
  mode: TrackingMode;
  mirror: boolean;
  privacyMode: boolean;
  smoothing: number;
  headSensitivity: number;
  eyeSensitivity: number;
  mouthSensitivity: number;
  /** Microphone audio lip-sync transition speed multiplier [0.3..1.5] (default 0.75). */
  micLipSpeed: number;
  showLandmarks: boolean;
  audioLipSync: boolean;
  /**
   * Optional FPS cap when webcam tracking is active (`0` = unlimited). It paces the host's loop;
   * pass it to `WebcamFaceTracker.setCaptureFpsLimit()` as well to set the camera's own rate.
   */
  webcamFpsLimit: WebcamFpsLimit;
}
/** The tracking settings a new session starts with: follow the cursor, and keep the camera picture to itself. */
declare const DEFAULT_FACE_TRACKING_CONFIG: Readonly<FaceTrackingConfig>;
/**
 * `base` with the usable settings of `patch` laid over it. A patch comes from other windows and
 * from saved state, so a setting that is missing, null or of the wrong kind leaves the base value
 * as it was. That keeps privacyMode on unless something really turns it off.
 */
declare function mergeTrackingConfig(base: FaceTrackingConfig, patch?: Partial<FaceTrackingConfig> | null): FaceTrackingConfig;
/** The starting settings, with `overrides` laid over them. */
declare const createDefaultTrackingConfig: (overrides?: Partial<FaceTrackingConfig> | null) => FaceTrackingConfig;
interface TrackingTelemetry {
  active: boolean;
  /** Face detections per second. */
  fps: number;
  /**
   * Webcam frames per second that really reach the page. A dim room, the camera or a busy machine
   * can keep it below the requested rate. Unset for sources without a camera track.
   */
  cameraFps?: number;
  faceDetected: boolean;
  confidence: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  jawOpen: number;
  eyeBlinkL: number;
  eyeBlinkR: number;
  error?: string;
}
interface RenderOptions {
  showMeshWireframe: boolean;
  /** Optional RGB [0..1] override for the mesh wireframe overlay. */
  wireframeColor?: readonly [number, number, number] | null;
  showPivots: boolean;
  showBounds: boolean;
  /** The viewer's switch for the rig's head deformers: on unless set to false. A rig without deformers ignores it. */
  head9AxisEnabled?: boolean;
  backgroundStyle: 'studio' | 'transparent' | 'dark' | 'chroma' | 'image' | 'md3';
  backgroundImageUrl?: string | null;
  /** Which MD3 baseline backdrop the 'md3' style shows (an id from src/stage/md3Backdrops.ts). */
  backgroundColorId?: string | null;
  zoom: number;
  panX: number;
  panY: number;
  /**
   * Fixed animation clock in seconds for time-driven effects (sparkle, idle sway). Omit to use
   * the live clock; headless renders pass a constant so the same data gives the same image.
   */
  timeSec?: number;
}
declare const PARAM_DEFINITIONS: ParamDefinition[];
declare function createDefaultParams(): ParamValues;
declare const VOWEL_PRESETS: VowelPreset[];
declare const EXPRESSION_PRESETS: ExpressionPreset[];
/** Returns true when any parameter channel differs by more than `eps`. */
declare function haveParamsChanged(prev: ParamValues | null, next: ParamValues, eps?: number): boolean;
export { RigHeadRangeConfig as $, createDefaultTrackingConfig as A, FaceTurnHairModel as B, TrackingSource as C, VowelPreset as D, VOWEL_PRESETS as E, BodiceRig as F, HairPhysicsTuning as G, FaceTurnShape as H, CharacterId as I, ParsedRigManifest as J, HatShape as K, CharacterRenderConfig as L, mergeTrackingConfig as M, PartAngleFade as N, WebcamFpsLimit as O, BackHairShadow as P, RigFaceTurnConfig as Q, CordBridge as R, TrackingMode as S, TwintailSwing as T, FeaturePlace as U, FaceTurnPlace as V, HairFinish as W, RigBustConfig as X, PitchTriple as Y, RigCapabilities as Z, PartZAnchor as _, IPhoneBridgeStatus as a, DEFAULT_PHYSICS_CHAINS as at, RenderOptions as b, PART_GROUPS as c, LipSeamConfig as ct, ParamId as d, RigJawMeshConfig as et, ParamValues as f, PartRect as g, PartGripMode as h, FaceTrackingConfig as i, RigBlend as it, haveParamsChanged as j, createDefaultParams as k, ParamDefinition as l, StrandSpec as lt, PartGrip as m, EXPRESSION_PRESETS as n, SceneLight as nt, Live2DPartMeta as o, PhysicsChainSpec as ot, PartDrape as p, JawPlace as q, ExpressionPreset as r, SkirtDrape as rt, PARAM_DEFINITIONS as s, HeadTurnConfig as st, DEFAULT_FACE_TRACKING_CONFIG as t, RigMouthProfile as tt, ParamGroupId as u, PhysicsConfig as v, TrackingTelemetry as w, SharedStudioControl as x, PhysicsExternalForce as y, EyeGazeConfig as z };