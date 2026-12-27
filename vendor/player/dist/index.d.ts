import { $ as RigHeadRangeConfig, B as FaceTurnHairModel, D as VowelPreset, E as VOWEL_PRESETS, F as BodiceRig, G as HairPhysicsTuning, H as FaceTurnShape, I as CharacterId, J as ParsedRigManifest, K as HatShape, L as CharacterRenderConfig, N as PartAngleFade, P as BackHairShadow, Q as RigFaceTurnConfig, R as CordBridge, T as TwintailSwing, U as FeaturePlace, V as FaceTurnPlace, W as HairFinish, X as RigBustConfig, Y as PitchTriple, Z as RigCapabilities, _ as PartZAnchor, at as DEFAULT_PHYSICS_CHAINS, b as RenderOptions, c as PART_GROUPS, ct as LipSeamConfig, d as ParamId, et as RigJawMeshConfig, f as ParamValues, g as PartRect, h as PartGripMode, it as RigBlend, j as haveParamsChanged, k as createDefaultParams, l as ParamDefinition, lt as StrandSpec, m as PartGrip, n as EXPRESSION_PRESETS, nt as SceneLight, o as Live2DPartMeta, ot as PhysicsChainSpec, p as PartDrape, q as JawPlace, r as ExpressionPreset, rt as SkirtDrape, s as PARAM_DEFINITIONS, st as HeadTurnConfig, tt as RigMouthProfile, u as ParamGroupId, v as PhysicsConfig, y as PhysicsExternalForce, z as EyeGazeConfig } from "./live2d-CS8SO-bH.js";
interface LoadRigUrlOptions {
  /** Custom fetch implementation (defaults to globalThis.fetch). */
  fetch?: typeof globalThis.fetch;
  /** Optional custom resolver for part image URLs. */
  resolveAssetUrl?: (src: string, rigUrl: string, part: Live2DPartMeta) => string;
  /** AbortSignal to cancel the rig.json fetch. */
  signal?: AbortSignal;
  /** Optional character/rig identifier passed to parseRigManifest. */
  characterId?: string;
}
/**
 * Resolves a part's `src` path against the `rigUrl` that declared it.
 * Handles both rig-directory-relative paths (`./parts/face.png`) and site-root-style
 * paths that already include the rig folder prefix (`./model/parts/face.png` with
 * `./model/rig.json`) without duplicating the folder segment.
 */
export declare function resolveRigAssetUrl(src: string, rigUrl: string): string;
/**
 * Fetches, parses, and validates a `rig.json` manifest from a URL and resolves
 * each part's `src` relative to `rigUrl` (or via a custom `resolveAssetUrl` hook).
 */
export declare function loadRigFromUrl(rigUrl: string, options?: LoadRigUrlOptions): Promise<ParsedRigManifest>;
export declare class Live2DPhysicsEngine {
  private chainSpecs;
  private chains;
  /** Previous step's parameter values (for `move` inputs). */
  private prevParams;
  /** Fixed physics step (s); 1/60 unless the rig sets physics.fps. */
  private stepSec;
  private accumulator;
  /** Simulation clock: advances by stepSec per step (breeze, water wave). */
  private simTime;
  private stepInput;
  private lastStepInput;
  /** Latest physics outputs, shown until the next step. */
  private physicsOut;
  private physicsPrevOut;
  private outputIds;
  /** Diagnostics: largest move input (after weights, before limit) seen per chain since setChains. */
  readonly impulsePeak: Record<string, number>;
  private bustX;
  private bustVX;
  private bustY;
  private bustVY;
  private prevBodyY;
  private prevBreath;
  private prevAngleX;
  private prevAngleY;
  private prevBodyX;
  private prevBodyZ;
  /** Where the body stood (ParamBodyPosX, Y, Z) at the last step, and how fast it was shifting then. */
  private readonly shiftWas;
  private readonly shiftSpeed;
  private prevInitialized;
  private elapsed;
  private hairDampingScale;
  private hairImpulseScale;
  private headRangeX;
  private headRangeY;
  private headRangeZ;
  private blinkTimer;
  private blinkPhase;
  private stageScratch;
  private outParams;
  /**
   * Per-character hair tuning from the pack's `render.hairPhysics`, on top of the user's
   * PhysicsConfig. Pass undefined to go back to the shared defaults.
   */
  setHairTuning(tuning: HairPhysicsTuning | undefined): void;
  /**
   * Per-rig head-angle range multiplier from `rig.json` `headRange`, keeping secondary physics
   * proportional to the renderer's effective head motion. Pass undefined to reset to 1.
   */
  setHeadRange(range: RigHeadRangeConfig | undefined): void;
  /**
   * Pendulum chains from the rig (`physics.chains`). Pass null/undefined for the built-in
   * defaults. Rebuilds the chains from rest.
   */
  setChains(specs: readonly PhysicsChainSpec[] | null | undefined, fps?: number | null): void;
  private clearSteps;
  reset(): void;
  update(dtRaw: number, input: ParamValues, config: PhysicsConfig, allowAutoBlink: boolean, externalForce?: PhysicsExternalForce): ParamValues;
  /**
   * One fixed physics step: chains and bust advance by dt with the parameters in `out`, and their
   * outputs are written back into `out`. Velocities are measured between consecutive steps.
   */
  private stepPhysics;
  /**
   * Bust physics: an under-damped 2D mass-spring hung from the rib cage.
   *
   * The chest is the moving support; the soft tissue lags behind it. Body/breath velocity is
   * fed in as a driving force (same convention as the hair chains), so steady motion yields a
   * lag offset and stopping releases a decaying ~2 Hz jiggle. Outputs are normalized offsets in
   * rest-pose canvas axes (+Y = down) consumed by the renderer's local mesh-deform field.
   */
  private rememberShift;
  private stepBust;
}
interface LoadRigOptions {
  resolveAssetUrl?: (src: string, part: Live2DPartMeta) => string;
  loadImage?: (url: string) => Promise<HTMLImageElement>;
}
interface Live2DWebGLDisposeOptions {
  /** Release the WebGL2 context via WEBGL_lose_context; only pass for disposable offscreen canvases. */
  releaseContext?: boolean;
}
interface Live2DWebGLRendererOptions extends LoadRigOptions {
  onContextRestored?: () => void;
  /** Only for a disposable canvas whose caller cannot reuse it after construction fails. */
  releaseContextOnInitFailure?: boolean;
}
export declare class Live2DWebGLRenderer {
  private readonly defaultAssets;
  private readonly loaderIds;
  private nextLoaderId;
  private canvas;
  private gl;
  private program;
  private manifest;
  private renderConfig;
  private hasIndependentPupilsL;
  private hasIndependentPupilsR;
  private parts;
  private partMap;
  private layers;
  private deferredMouthParts;
  private readonly fringeFrame;
  private readonly tongue;
  private readonly fine;
  private readonly lips;
  private lashThroughParts;
  private browParts;
  private gripParts;
  private head9AxisDeformers;
  private head9AxisStates;
  private h9LocalSet;
  private h9LocalX;
  private h9LocalY;
  private h9MapOut;
  private head9AxisDirty;
  private glues;
  private armSwing;
  private armOutLimit;
  private anchors;
  private rigCache;
  private disposed;
  private contextLost;
  private hasVisibleAnimatedProp;
  private onContextRestoredCallback;
  private loadVersion;
  private faceWarpDx;
  private faceWarpDy;
  private backHairWarpDx;
  private backHairWarpDy;
  private skirtWarpDx;
  private skirtWarpDy;
  private skirtSwayRowDiff;
  private hasSkirtSway2;
  private fSkirtSway2;
  private warpOut;
  /** Scratch point for helpers that hand back a position (float32, like the vertex buffers). */
  private readonly xy;
  private readonly roundedVowelScratch;
  private tmpX;
  private tmpY;
  private lastRotRad;
  private lastRotCos;
  private lastRotSin;
  private lastParams;
  private lastParamsValid;
  private lastTurnOn;
  private hitPixel;
  private neckJoin?;
  private readonly skull;
  private skullRole;
  private poseSpan;
  /** Length scale for long hair hanging back down on a head tilt; 0 leaves the hair rigid. */
  private hangSpan;
  private shoulderLift;
  private shoulderSlope;
  /** Whether the rig's head deformers run this frame: the viewer's switch, on a rig that has them. */
  private fTurnOn;
  /**
   * The head's turn and nod as the built-in parallax sees them (-1 to 1): scaled down, or to
   * nothing, by a rig whose deformers do the turning.
   */
  private fTurnX;
  private fTurnY;
  private fAx;
  private fAy;
  private fAzRad;
  private fBx;
  private fBy;
  private fBzRad;
  private fBreath;
  private fBodyPivotX;
  private fBodyPivotY;
  private fNeckBase0X;
  private fNeckBase0Y;
  private fNeckCollarY;
  private fNeckSpan;
  private fHeadBase0X;
  private fHeadBase0Y;
  private fUpperSpan;
  private fLiveNeckBaseX;
  private fLiveNeckBaseY;
  private fLiveBodyRollAtNeck;
  /** Share of the body's lean the neck takes back, keeping the head upright. */
  private fNeckUpright;
  /** Height of the head over the chest that a forward or back lean adds, in px. */
  private fNeckPitchY;
  private fNeckRoll;
  private fNeckFollowX;
  /** The collar's top edge comes from the pack: below it the body, not the neck, moves it. */
  private fCollarPinned;
  /** Where the chest's breathing swell starts (the rig's own collar line). */
  private fChestTopY;
  private fLiveHeadPivotX;
  private fLiveHeadPivotY;
  private fCosHeadRoll;
  private fSinHeadRoll;
  /** The head's tilt relative to the body (radians): the part long hanging hair takes back. */
  private fHeadOwnRoll;
  /** The body roll component carried through to the head (radians). */
  private fBodyRollAtHead;
  private readonly flexScratch;
  private readonly appendageScratch;
  private readonly tuftScratch;
  private fOpenL;
  private fOpenR;
  private fSmileL;
  private fSmileR;
  /** Where each eye looks, -1 to 1: left x, left y, right x, right y. */
  private readonly look;
  private fStarry;
  private fMouthOpen;
  private fMouthForm;
  private fMouthFunnel;
  private fMouthPucker;
  private fMouthX;
  /** Whether any mouth cavity layer shows this frame. */
  private fCavityShown;
  /** ParamNoseSneer, 0 to 1. */
  private fSneer;
  private fCheekPuff;
  private fClosedFactorL;
  private fClosedFactorR;
  /** The part of fClosedFactor that comes from a smile, not a blink (render.lashBend). */
  private fSmileClosedL;
  private fSmileClosedR;
  private fLashBend;
  private layout;
  private readonly lidL;
  private readonly lidR;
  private fMouthLine;
  private fPoutAlpha;
  private fPoutBlend;
  private fMouthFallbackWeight;
  private fSingleTopologyRoundness;
  private fAngleXDeg;
  private fAngleYDeg;
  private fOpenAlpha;
  private fClosedMouthAlpha;
  private fMouthScaleX;
  private fMouthScaleY;
  private fMouthShiftX;
  private mouthProfile;
  private fTeethHingeV;
  private fJawMesh;
  private fJawCenterX;
  private fJawDropPx;
  private fJawMeshDeltaPx;
  private fTailTravelActive;
  private fPendantSwing;
  private fTimeSec;
  private fBustActive;
  private fBustDX;
  private fBustDY;
  private fBustSquash;
  private fBustLX;
  private fBustLY;
  private fBustRX;
  private fBustRY;
  private fBustInvRx;
  private fBustInvRy;
  private fBustRx;
  private fBustRy;
  private uCanvasSize;
  private uViewportSize;
  private uZoom;
  private uPan;
  private uOffsetPx;
  private uTex;
  private uOpacity;
  private uAlphaCutoff;
  private uLedGlow;
  private uCheekBlush;
  private uSparkleBoost;
  private uHeadAngles;
  private uFaceAxis;
  private uFaceOrigin;
  private uNose;
  private uNoseAxis;
  private uFaceEdge;
  private uFaceRows;
  private readonly faceEdgeData;
  private faceEdgeProfile;
  private noseRest;
  private facePass;
  private uMode;
  private castTransform;
  private uCastStep;
  private uCastRamp;
  private uCast;
  private uShadowCol;
  private readonly hairMaterial;
  private readonly bodice;
  private readonly skirtSurface;
  private cullEmpty;
  private readonly sampling;
  private readonly cordMaterial;
  private readonly headwear;
  private readonly napePivot;
  private napeActive;
  private uLidShade;
  private lidShade;
  private uLashFold;
  private lashFoldActive;
  private uVClip;
  private cachedVClipX;
  private cachedVClipY;
  private vClipScratch;
  private uClipMask;
  private uUseClip;
  private clipFbo;
  private clipTex;
  private clipW;
  private clipH;
  private readonly bodyShift;
  private cachedProgram;
  private cachedVao;
  private cachedTexUnit;
  private cachedBoundTexture;
  private cachedArrayBuffer;
  private cachedBlendEnabled;
  private cachedBlendSrc;
  private cachedBlendDst;
  private cachedStencilTest;
  private cachedColorMask;
  private cachedTexUniformBound;
  private cachedMode;
  private cachedOpacity;
  private cachedAlphaCutoff;
  private cachedLedGlow;
  private cachedCheekBlush;
  private cachedSparkleBoost;
  private cachedOffsetX;
  private cachedOffsetY;
  private cachedCanvasW;
  private cachedCanvasH;
  private cachedViewportW;
  private cachedViewportH;
  private cachedZoom;
  private cachedPanX;
  private cachedPanY;
  /** Forgets the loaded character: its parts, its lists and what the last frame left behind. */
  private dropCharacter;
  private readonly handleContextLost;
  private readonly handleContextRestored;
  constructor(canvas: HTMLCanvasElement, options?: Live2DWebGLRendererOptions);
  private initProgramAndUniforms;
  private bindUniformLocations;
  private resetGlStateCache;
  private getRigCacheKey;
  private releaseParts;
  private activateRigEntry;
  /** Editors call this after changing deformer keyforms in place, so the next frame redeforms. */
  markHead9AxisDirty(): void;
  /** Live deformed vertex positions of a part (canvas px, x/y interleaved), or null. */
  getPartDeformedPositions(partId: string): Float32Array | null;
  /** Rest vertex positions of a part (canvas px, x/y interleaved), or null. */
  getPartBasePositions(partId: string): Float32Array | null;
  loadRig(manifest: ParsedRigManifest, renderConfig?: CharacterRenderConfig, signal?: AbortSignal, loadOptions?: LoadRigOptions): Promise<void>;
  /**
   * Moves / resizes one loaded part in place (no texture reload): rebuilds its rest-pose grid from
   * the stored UVs and re-roots its pivot. Used for live placement of user-attached accessories.
   */
  /** Rest and deformed mesh vertices of a loaded part, in rig pixels (read-only views, updated by render()). */
  getPartPositions(partId: string): {
    base: Float32Array;
    deformed: Float32Array;
  } | null;
  /** The part's triangles as drawn: vertex index triples into getPartPositions' arrays. */
  getPartTriangles(partId: string): Uint16Array | null;
  /** A part's opacity in the last rendered frame (after expressions, eye/mouth layer swaps, angle fades). */
  getPartLiveOpacity(partId: string): number | null;
  private bindStrand;
  updatePartGeometry(partId: string, bounds: PartRect, pivot: readonly [number, number]): boolean;
  /** Visibility or geometry changes the shared root, axis, and span for grouped appendages. */
  private refreshAppendageAnchors;
  /** Visibility or geometry changes the shared frame for layered cloth and split tails. */
  private refreshClothAnchors;
  /** Visibility or geometry changes the shared lead pivot per ungripped hand-prop slot. */
  private refreshPropHandAnchors;
  /** Recomputes unified arm anchors and auto-synthesized back-sleeve drape weights after arm geometry edits. */
  private refreshArmAnchorsAndDrape;
  updatePartState(partStates: Record<string, {
    visible: boolean;
    opacity: number;
  }>): void;
  private shouldDeformFrame;
  /** How far this eye's layers travel with the gaze: the rig's own figures, or the defaults for its kind of eye. */
  private gazeTravelFor;
  private rotate2DInPlace;
  private rotate2DCosSinInPlace;
  /**
   * Local bust mesh-deformation field, evaluated in rest-pose canvas space.
   *
   * Two elliptical soft-body regions (L/R) with a C1 (1 − d²)² falloff that reaches exactly zero
   * at the rim, so the deformed patch stays welded to the untouched torso. Each region:
   *  - translates by the physics offset, weighted toward the lower curve (the upper slope is
   *    tethered to the rib cage), and
   *  - squashes/stretches about its centre with ~constant area (sag = taller & narrower).
   * Every torso layer samples this same field, so shirt, jacket, straps and skin move as one.
   */
  private applyBustFieldInPlace;
  private evalBodyPointInPlace;
  private applyHeadTransformInPlace;
  private faceProfileCache;
  private jawCache;
  /** Canvas y of the face's lower edge at canvas x (rest pose), NaN past the face. */
  private artTopCache;
  /** Canvas y of the first opaque pixel of a part's art in the column at canvas x. */
  private artTopAt;
  private jawYAt;
  private lidCache;
  /**
   * The open (MOUTH_CAVITY) or rounded (MOUTH_POUT) mouth's own shape change for a rest point,
   * before the head transform, into tmpX/tmpY. u and v default to the point's place in b.
   */
  private mouthShapeInPlace;
  /**
   * Moves a mouth vertex near the outline so it keeps its rest distance to the outline after
   * mouthShapeInPlace stretches the mouth: the outline itself moves and bends as before, but
   * a line drawn along it keeps its width however wide or flat the mouth gets. Reads and
   * writes tmpX/tmpY (the vertex's plain shape change).
   */
  private keepMouthLineInPlace;
  /**
   * Near closure or rounded vowels the outline bands can overlap. Limit their common
   * correction before the head transform so the mouth never draws over itself.
   */
  private prepareMouthLine;
  /**
   * Canvas y of an eye white's top (or bottom) edge at canvas x (rest pose), smoothed over a
   * few pixels and held at its end values past the white's sides; NaN without the white's
   * alpha.
   */
  private lidYAt;
  /** How far canvas x lies past the sides of the eye white's drawn part (0 inside). */
  private lidOutside;
  /** How far canvas x lies from the middle of the eye white: 1 at its drawn sides. */
  private lidAcross;
  /** How far the head has turned this eye to the far side: 0 not at all, 1 fully. */
  private lidAway;
  /** Which way the nose lies from this eye: 1 for larger canvas x, -1 for smaller. */
  private lidInnerSide;
  /**
   * Canvas y, at canvas x, of the line an eye shuts onto (rest pose). A head drawn tilted has
   * its eyes on a slanted line: a lid that shut level would lie askew on that face. An eye
   * opened wider than drawn (open > 1) grows straight up and down.
   */
  private shutLineY;
  private lidEdges;
  /** The default drop is already part of faceWarpDy; overlays and seam targets reconstruct it. */
  private jawDeltaY;
  /** Where face_base draws its rest point (x, y) this frame (the FACE_BASE deform). */
  private faceRestToLiveInPlace;
  /** Inner and outer ends of the upper lashes, for the eye on the canvas' left, then right. */
  private eyeEndsFor;
  private faceProfileFor;
  private fairRowsCache;
  private fairRowsFor;
  /** Projects the painted nose tip the same way the nose part is deformed. */
  private setNoseUniforms;
  private readonly locks;
  private prepareLocks;
  private relaxHairInPlace;
  /**
   * render.frontHairUnified: bangs and side locks as one head of hair. Every point moves by the
   * same function of its height (one sway, one depth), so where a side lock meets the bangs
   * both layers move together and nothing slides or doubles.
   */
  private frontHairInPlace;
  /**
   * The front hair's turn at a point: the front of a dome over the fringe, the side of the
   * head toward the side locks, chosen by where the point lies (not by its layer), so where a
   * side lock overlaps the fringe both move alike.
   */
  private frontFieldInPlace;
  /** The live jaw corner the near front hair goes in with (faceTurn.place.jaw.hair). */
  private readonly tuck;
  private prepareTuck;
  /** One field over where the hair lies, so the layers of the front hair never slide apart. */
  private tuckHairInPlace;
  private placeOnCrown;
  /** render.hairRootPin: where a point riding rigidly with the crown seat goes (tmpX, tmpY). */
  private crownSeatInPlace;
  /**
   * Accumulate caster coverage once in the reusable clip mask
   * target. Drawing-space projection includes contributors just outside the
   * cropped view. The stencil prevents overlapping locks darkening twice.
   */
  private drawSoftCast;
  /**
   * Casts the live silhouettes of `casters` onto `receivers`, clipped to them, as a soft shadow:
   * a ring of taps `soft` px wide, each pixel darkened once however many casters and taps
   * cover it. `offset` gives each caster's offset (false: it casts nothing).
   */
  private drawCastShadow;
  /**
   * Keeps front hair off the eyes. At rest the art decides how the hair frames them; when the
   * head turns the eyes travel further than the hair beside them, and a swinging lock adds to
   * it. So a lock level with an eye is eased outward by whatever it has gained on the eye's
   * outer corner, plus a little more on a turn, and fringe tips are lifted by whatever they
   * have dropped toward the lashes. Above and below the eye the push fades out along the strand.
   */
  private clearEyesInPlace;
  /** Where the outer corners of the two eyes are this frame (0: the eye on the right of the canvas). */
  private readonly eyeGuard;
  private readyEyeGuard;
  /** Follow the crown at the root. Hand over to the hanging lengths from jaw to shoulder. */
  private blendHairRim;
  /** Shared projection for the simulated centre lines and their painted meshes. */
  private drapeRear;
  private readonly projectLength;
  /** Sideways swing of the inner back hair at a rest height: none at the nape, most at its ends. */
  private innerBackSway;
  /** render.backHairGlobe weights for the back hair's vertices, traced once from its alpha. */
  private globeWeights;
  private applyHairTransformInPlace;
  private applyNeckDeformInPlace;
  private readonly canClipPout;
  private preparePout;
  /**
   * Computes all frame-constant FK pivots, expression scalars, and shared 4x4 Bezier warp grids
   * ONCE per frame instead of 117x per frame — zero closures, zero allocations.
   */
  private prepareFrameKinematics;
  private readonly gripTarget;
  private readonly gripSelf;
  private readonly gripTarget2;
  private readonly gripFrame;
  /**
   * Rig-declared grip bindings (`grip: { part, at }`): after every part has been deformed this
   * frame, pull each gripping part so its `at` point lands exactly where the same rest-pose point
   * of the target part now is (e.g. a hand holding up a skirt follows the skirt sway).
   */
  private applyGlue;
  /** Vertex pairs of a glue as found at rest ([iA, iB, ...]), or null if it is not loaded. */
  getGluePairs(glueId: string): readonly number[] | null;
  private hasVisibleGripTarget;
  private applyOnePointRigidSE2Grip;
  private applyGripBindings;
  /**
   * Guards jaw-coupled layers against inverted triangles without doubling `deformPart` cost on
   * idle frames or merely foreshortened `faceTurn` silhouettes.
   */
  private guardJaw;
  private deformPart;
  /** One mask target shared by the eye clips and successive cast shadows. */
  private beginMask;
  private bindMask;
  /** Unbinds the clip texture, so the next mask can be drawn into it. */
  private endClip;
  private setStencilTest;
  private setColorMask;
  private setBlend;
  private drawPartMesh;
  getManifest(): ParsedRigManifest | null;
  render(params: ParamValues, options: RenderOptions, sizeOverride?: {
    width: number;
    height: number;
  }): void;
  isOpaqueAtClientPoint(clientX: number, clientY: number, alphaThreshold?: number): boolean;
  /** Midpoint of the eyes at rest, in client pixels, in the view last drawn. */
  faceClientPoint(): {
    x: number;
    y: number;
  } | null;
  captureSnapshot(): string;
  private releaseContext;
  dispose(options?: Live2DWebGLDisposeOptions): void;
}
interface PlayerViewOptions {
  zoom?: number;
  panX?: number;
  panY?: number;
}
/** Minimal renderer contract so CuteRigPlayer can also be tested headlessly in Node. */
interface PlayerRendererLike {
  loadRig(manifest: ParsedRigManifest, renderConfig?: CharacterRenderConfig, signal?: AbortSignal, loadOptions?: LoadRigOptions): Promise<void>;
  updatePartState(partStates: Record<string, {
    visible: boolean;
    opacity: number;
  }>): void;
  render(params: ParamValues, options: RenderOptions, sizeOverride?: {
    width: number;
    height: number;
  }): void;
  dispose(): void;
}
interface CuteRigPlayerOptions {
  /** URL to rig.json to load automatically via `createPlayer`. */
  rigUrl?: string;
  /** Pre-parsed RigManifest to load automatically via `createPlayer`. */
  manifest?: ParsedRigManifest;
  /** Optional character render config (hair hang, bangs shadow, etc.). */
  renderConfig?: CharacterRenderConfig;
  /** Optional physics tuning overrides. */
  physicsConfig?: Partial<PhysicsConfig>;
  /** Optional renderer visual options. */
  renderOptions?: Partial<RenderOptions>;
  /** Initial camera framing (`zoom`, `panX`, `panY`). */
  view?: PlayerViewOptions;
  /** Enable automatic blinking (default true). */
  autoBlink?: boolean;
  /** Enable automatic breathing (default true). */
  autoBreath?: boolean;
  /** Follow window pointer movement automatically (default true). */
  cursorFollow?: boolean;
  /** Start animation loop automatically after loading (default true). */
  autoPlay?: boolean;
  /** Custom part asset URL resolver. */
  resolveAssetUrl?: (src: string, part: Live2DPartMeta) => string;
  /** Custom image loader (e.g. for Blob / cached images). */
  loadImage?: (url: string) => Promise<HTMLImageElement>;
  /** Custom fetch implementation for `loadRigUrl`. */
  fetch?: typeof globalThis.fetch;
  /** Optional error hook for async lifecycle errors. */
  onError?: (error: unknown) => void;
  /** Optional injected renderer (for headless tests or custom render backends). */
  renderer?: PlayerRendererLike;
}
export declare function createDefaultPhysicsConfig(overrides?: Partial<PhysicsConfig>): PhysicsConfig;
export declare function createDefaultRenderOptions(overrides?: Partial<RenderOptions>): RenderOptions;
/**
 * Framework-free high-level character player wrapping `Live2DWebGLRenderer` and
 * `Live2DPhysicsEngine` with an optional `requestAnimationFrame` loop, smooth
 * expression blending, cursor follow, and deterministic `step(dt)` execution.
 */
export declare class CuteRigPlayer {
  readonly renderer: PlayerRendererLike;
  readonly physics: Live2DPhysicsEngine;
  private readonly canvas;
  private readonly defaultFetch?;
  private readonly defaultResolveAssetUrl?;
  private readonly defaultLoadImage?;
  private readonly onError?;
  private manifest;
  private physicsConfig;
  private renderOptions;
  private partStates;
  private cursorFollowEnabled;
  private cursorTargetX;
  private cursorTargetY;
  private cursorSmoothX;
  private cursorSmoothY;
  private activeExpressionId;
  private expressionTarget;
  private expressionCurrent;
  private manualOverrides;
  private externalForce;
  private latestParams;
  private workingParams;
  private playing;
  private rafId;
  private lastFrameMs;
  private loadAbort;
  private disposed;
  private pointerAttached;
  constructor(canvas: HTMLCanvasElement | null, options?: CuteRigPlayerOptions);
  private readonly handlePointerMove;
  private attachPointerListener;
  private detachPointerListener;
  loadRigUrl(rigUrl: string, options?: LoadRigUrlOptions & {
    renderConfig?: CharacterRenderConfig;
  }): Promise<ParsedRigManifest>;
  loadManifest(manifest: ParsedRigManifest, renderConfig?: CharacterRenderConfig, signal?: AbortSignal): Promise<void>;
  getManifest(): ParsedRigManifest | null;
  getExpressions(): readonly ExpressionPreset[];
  getActiveExpression(): string | null;
  setExpression(id: string | null): boolean;
  setParam(id: ParamId, value: number): void;
  setParams(patch: Partial<ParamValues>): void;
  clearParamOverrides(): void;
  setExternalForce(force: PhysicsExternalForce | null): void;
  setCursor(x: number, y: number): void;
  setCursorFollow(enabled: boolean): void;
  setView(view: PlayerViewOptions): void;
  setPhysicsConfig(patch: Partial<PhysicsConfig>): void;
  setRenderOptions(patch: Partial<RenderOptions>): void;
  setPartState(partId: string, state: Partial<{
    visible: boolean;
    opacity: number;
  }>): void;
  getParams(): ParamValues;
  step(dtSec: number, nowSec?: number): ParamValues;
  private readonly rafLoop;
  play(): void;
  pause(): void;
  isPlaying(): boolean;
  destroy(): void;
}
/**
 * Convenience helper to create a `CuteRigPlayer`, optionally load a rig from
 * `options.rigUrl` or `options.manifest`, and start its animation loop.
 */
export declare function createPlayer(canvas: HTMLCanvasElement, options?: CuteRigPlayerOptions): Promise<CuteRigPlayer>;
/** What the loaded rig offers, for the viewer to show the matching switches: read from its part names and sections. */
export declare function deriveRigCapabilities(parts: readonly Live2DPartMeta[], bust?: RigBustConfig | null, headTurn?: HeadTurnConfig | null, expressions?: readonly ExpressionPreset[] | null, blends?: readonly RigBlend[]): RigCapabilities;
/**
 * A package that was asked for by a moving ref (a branch, say), and the fixed address its files
 * were fetched from.
 */
type RemoteRigRebindConfig = Readonly<{
  owner: string;
  repo: string;
  /** The ref as the package was asked for, e.g. "main". */
  floatingRef: string;
  /** The repository's root at the commit that was fetched, e.g. "https://cdn.jsdelivr.net/gh/o/r@<sha>". */
  targetRepoBaseUrl: string;
}>;
interface ParseRigOptions {
  /** When loading a remote GitHub character rig, resolves relative part paths against this HTTPS CDN base URL. */
  assetBaseUrl?: string;
  /** Maximum number of parts allowed (guards client GPU memory for untrusted remote rigs). */
  maxParts?: number;
  /** Maximum canvas width/height allowed. */
  maxCanvasDim?: number;
  /** For a package asked for by a moving ref: add "?v=<rig hash>" to its own part images (see tagOwnPartUrls). */
  cacheTagByRigHash?: boolean;
  /** For a package asked for by a moving ref: part URLs that name that ref are pointed at the commit that was fetched. */
  rebindSameRepoFloatingUrls?: RemoteRigRebindConfig;
}
export declare function parseRigManifest(raw: unknown, packId: CharacterId, options?: ParseRigOptions): ParsedRigManifest;
declare const labels: {
  'zh-CN': {
    ParamHeadRibbon1: string;
    ParamHeadRibbon2: string;
    ParamHeadPendant: string;
  };
  'zh-TW': {
    ParamHeadRibbon1: string;
    ParamHeadRibbon2: string;
    ParamHeadPendant: string;
  };
  en: {
    ParamHeadRibbon1: string;
    ParamHeadRibbon2: string;
    ParamHeadPendant: string;
  };
  ja: {
    ParamHeadRibbon1: string;
    ParamHeadRibbon2: string;
    ParamHeadPendant: string;
  };
  ko: {
    ParamHeadRibbon1: string;
    ParamHeadRibbon2: string;
    ParamHeadPendant: string;
  };
};
export declare function extraLabels(locale: keyof typeof labels): {
  ParamHeadRibbon1: string;
  ParamHeadRibbon2: string;
  ParamHeadPendant: string;
} | {
  ParamHeadRibbon1: string;
  ParamHeadRibbon2: string;
  ParamHeadPendant: string;
} | {
  ParamHeadRibbon1: string;
  ParamHeadRibbon2: string;
  ParamHeadPendant: string;
} | {
  ParamHeadRibbon1: string;
  ParamHeadRibbon2: string;
  ParamHeadPendant: string;
} | {
  ParamHeadRibbon1: string;
  ParamHeadRibbon2: string;
  ParamHeadPendant: string;
};
/** Extend the validated settings without changing the pack registry or input data. */
export declare function refineRender(base: CharacterRenderConfig, render: Record<string, unknown>, sourcePath: string): CharacterRenderConfig;
export declare const extraMirrorChannels: readonly ["ParamHeadRibbon1", "ParamHeadRibbon2", "ParamHeadPendant"];
/**
 * Motions that belong to a character (motions.json next to its rig.json). Idle ones play by
 * themselves, one after the other, on top of whatever moves the character. Click ones play once
 * when they are asked for, and take over the parameters they have keys for. Hold ones are poses
 * that are switched on and off: they run to their last keyframe and stay there, and run back
 * when switched off. They should only have keys for what the pose needs; the rest keeps moving.
 */
interface ModelMotion {
  id: string;
  name: string;
  /** The name in other languages, by locale ("en", "zh-TW"); `name` where one is missing. */
  names?: Readonly<Record<string, string>>;
  kind: 'idle' | 'click' | 'hold';
  /** Hold ones of one group never show together: the old one goes before the new one comes. */
  group?: string;
  durationSec: number;
  /** Evenly spaced, the first at 0 and the last at the end. */
  keyframes: readonly {
    params: Readonly<Record<string, number>>;
  }[];
}
/** Reads the file, leaving out what cannot be played. */
export declare function parseModelMotions(data: unknown): ModelMotion[];
export declare class ModelMotionPlayer {
  private idle;
  private idles;
  private idleWeight;
  private clicks;
  private holds;
  private readonly onChange;
  /** `onChange` hears which click motion plays now. */
  constructor(onChange?: (id: string | null) => void);
  setIdle(motions: readonly ModelMotion[]): void;
  play(motion: ModelMotion): void;
  stop(): void;
  /** The hold motions that are on from now; the others go back. Of one group the last one counts. */
  setHeld(motions: readonly ModelMotion[]): void;
  /** Changes `working` in place. True when the motions blink by themselves. */
  sample(working: ParamValues, dt: number, idleOn: boolean): boolean;
  private sampleIdle;
  /** Alone, and ending as it began: it can go round without a fade. */
  private repeats;
  /** Blinking goes on under a hold: it only multiplies how far the eyes are open. */
  private sampleHolds;
  private sampleClicks;
}
/**
 * Part roles: what each part of a character is. A rig states the role of every part
 * (`parts[].role`, plus `parts[].side` for the left or right one of a pair); nothing here looks
 * at part ids. The table below is the whole vocabulary, with what the engine needs to know
 * about each role: which family it belongs to, what carries it when the head moves, and
 * whether it normally comes as a left/right pair.
 */
/** What moves a part when the head turns: the head, the body, or (the jaw's shadow) the neck under the head. */
type RoleCarrier = 'head' | 'jawShadow' | 'body';
type RoleFamily = 'face' | 'eye' | 'mouth' | 'hair' | 'headwear' | 'torso' | 'limb' | 'cloth' | 'prop';
interface RoleInfo {
  readonly family: RoleFamily;
  readonly carrier: RoleCarrier;
}
declare const ROLE_INFO: {
  readonly face_base: RoleInfo;
  readonly face_extra: RoleInfo;
  readonly blush: RoleInfo;
  readonly nose: RoleInfo;
  readonly ear: RoleInfo;
  readonly brow: RoleInfo;
  readonly eye_sclera: RoleInfo;
  readonly eye_iris: RoleInfo;
  readonly eye_pupil: RoleInfo;
  readonly eye_highlight_main: RoleInfo;
  readonly eye_highlight_sub: RoleInfo;
  readonly eye_starry: RoleInfo;
  readonly eye_lashes_upper: RoleInfo;
  readonly eye_lashes_lower: RoleInfo;
  readonly eye_crease: RoleInfo;
  readonly eye_closed: RoleInfo;
  readonly eye_generic: RoleInfo;
  readonly mouth_closed: RoleInfo;
  readonly mouth_pout: RoleInfo;
  readonly mouth_cavity: RoleInfo;
  readonly mouth_teeth: RoleInfo;
  readonly mouth_tongue: RoleInfo;
  readonly mouth_tongue_out: RoleInfo;
  readonly mouth_generic: RoleInfo;
  readonly hair_bangs: RoleInfo;
  readonly hair_side: RoleInfo;
  readonly hair_back_strand: RoleInfo;
  readonly back_hair_warp: RoleInfo;
  readonly twintail: RoleInfo;
  readonly ahoge: RoleInfo;
  readonly cat_ear: RoleInfo;
  readonly head_fin: RoleInfo;
  readonly maid_headdress: RoleInfo;
  readonly butterfly: RoleInfo;
  readonly glasses: RoleInfo;
  readonly body_inner: RoleInfo;
  readonly body_generic: RoleInfo;
  readonly jacket_torso: RoleInfo;
  readonly chest_accessory: RoleInfo;
  readonly neck_shadow: RoleInfo;
  readonly arm_limb: RoleInfo;
  readonly lower_body: RoleInfo;
  readonly whale_tail: RoleInfo;
  readonly skirt_pleated: RoleInfo;
  readonly cloth_sway: RoleInfo;
  readonly strap: RoleInfo;
  readonly hip_pouch: RoleInfo;
  readonly waist_ribbon: RoleInfo;
  readonly ribbon: RoleInfo;
  readonly prop_head: RoleInfo;
  readonly prop_hand: RoleInfo;
  readonly prop_float: RoleInfo;
  readonly pendant: RoleInfo;
  readonly fallback_head: RoleInfo;
  readonly fallback_body: RoleInfo;
};
/** A role name as written in rig.json, e.g. "eye_lashes_upper". */
type RigRole = keyof typeof ROLE_INFO;
export declare const ROLE_NAMES: readonly RigRole[];
/** The role names as constants: `Role.EYE_PUPIL === 'eye_pupil'`. */
export declare const Role: { readonly [K in RigRole as Uppercase<K>]: K; };
export declare function isRigRole(value: unknown): value is RigRole;
/** The part turns and tilts with the head. */
export declare function movesWithHead(role: RigRole): boolean;
type PartSide = 'L' | 'R' | 'C';
/** The fields of a rig part that decide its role. */
interface RoleDeclaration {
  readonly role?: string;
  readonly side?: PartSide;
  /** Move exactly like a part of this role (a layer painted over the face, say); it has no side. */
  readonly roleAs?: string;
}
interface ResolvedRole {
  readonly role: RigRole;
  readonly side: -1 | 0 | 1;
  /** True when the role came from `roleAs`: the part borrows the motion, it is not that part. */
  readonly borrowed: boolean;
}
/**
 * What a part's id says it is, by the naming convention above. `group` (the rig's own grouping:
 * head, face, hair, body ...) decides only where an unrecognised part goes: with the head, or
 * with the body.
 */
export declare function roleFromName(id: string, group?: string): {
  role: RigRole;
  side: -1 | 0 | 1;
};
/**
 * A part's role and side: what it declares (`roleAs`, then `role` and `side`), and failing that
 * what its id says. `named` is false when the declaration settled the role.
 */
export declare function resolveRole(part: RoleDeclaration & {
  readonly id: string;
  readonly group?: string;
}): ResolvedRole & {
  readonly named: boolean;
};
export declare const isMouthRole: (role: RigRole) => boolean;
export declare const isEyeRole: (role: RigRole) => boolean;
export declare const followsGaze: (role: RigRole) => boolean;
type Layer = {
  role: RigRole;
  meta: Pick<Live2DPartMeta, 'maskOnly' | 'clipInvert' | 'ledGlow'>;
};
/**
 * The layered SDK and earlier rigs share a format number. Use their authored
 * part flags to distinguish the two conventions, including on cache restore.
 * A visibility toggle must not switch the rig to another coordinate system.
 */
export declare function rigLayout(parts: readonly Layer[], render: CharacterRenderConfig): {
  projectLids: boolean;
  cavityCutoff: number;
  authoredMouth: boolean;
  worldSkirt: boolean;
};
interface CanvasRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}
/**
 * Convert CSS client coordinates into clamped WebGL framebuffer pixel coordinates
 * with Y-axis flipped (origin at bottom-left). Returns null when outside the canvas.
 */
export declare function resolveCanvasPixelCoords(clientX: number, clientY: number, rect: CanvasRectLike, canvasWidth: number, canvasHeight: number): {
  glX: number;
  glY: number;
} | null;
export declare function resolveEffectiveGripMode(grip: Readonly<PartGrip>, isPendantRole: boolean): PartGripMode;
interface GripOrderNode {
  readonly id: string;
  readonly grip?: {
    readonly part: string;
    readonly part2?: string;
  };
}
/**
 * Validates that grip bindings form an acyclic directed graph over unique target IDs (across both
 * `grip.part` and `grip.part2` edges) and returns the gripped nodes ordered target-before-source
 * (deterministic topological order).
 */
export declare function resolveGripOrder<T extends GripOrderNode>(parts: readonly T[]): T[];
/** Adds (dx, dy) to every deformed vertex, weighted by its rest-pose position along root -> grip. */
export declare function applyGripOffsetInPlace(deformed: Float32Array, base: Float32Array, rootX: number, rootY: number, gripX: number, gripY: number, dx: number, dy: number): void;
/** Translates every vertex rigidly by `(dx, dy)` (constant weight 1.0). */
export declare function applyRigidGripOffsetInPlace(deformed: Float32Array, dx: number, dy: number): void;
/**
 * Evaluates the per-part world-space pendulum swing angle `theta` (radians, clamped to [-0.35, 0.35])
 * for a `pendant` part from its dynamic lag delta. Returns 0 when `delta === 0` or `physicsScale === 0`.
 */
export declare function evalPendantSwingAngle(delta: number, physicsScale: number): number;
/**
 * Rotates a pendant mesh rigidly in rest space around `(pivotX, pivotY)` by `theta` radians
 * without applying head or body roll, preserving world-plumb orientation.
 * Copies `base` bit-for-bit when `theta === 0`.
 */
export declare function deformPendantRestInPlace(base: Readonly<Float32Array>, deformed: Float32Array, pivotX: number, pivotY: number, theta: number): void;
/**
 * Maps rest-pose vertices `base` into `deformed` via the 2D similarity transform carrying
 * rest anchors `(ax1, ay1), (ax2, ay2)` onto live target points `(tx1, ty1), (tx2, ty2)`.
 * Exact bit-identical copy when targets equal rest anchors; scale clamped to [0.45, 2.2].
 */
export declare function applySimilarityGripFromRestInPlace(deformed: Float32Array, base: Readonly<Float32Array>, ax1: number, ay1: number, ax2: number, ay2: number, tx1: number, ty1: number, tx2: number, ty2: number): void;
export declare const Z_ANCHOR_SEMANTIC_TOKENS: readonly ["back_hair", "body", "body_inner", "ear", "face", "face_base", "eyes", "hair_side", "hair_bangs", "headdress"];
type ZAnchorSemanticToken = (typeof Z_ANCHOR_SEMANTIC_TOKENS)[number];
interface ZAnchorPartLike {
  readonly id: string;
  readonly group?: Live2DPartMeta['group'];
  readonly role?: Live2DPartMeta['role'];
  readonly side?: Live2DPartMeta['side'];
  readonly roleAs?: Live2DPartMeta['roleAs'];
  zIndex: number;
  readonly zAnchor?: PartZAnchor;
}
/**
 * Resolves `zAnchor` on parts in place, assigning deterministic fractional `zIndex` values while
 * leaving all non-`zAnchor` parts (and any parts before `startIndex`) untouched.
 */
export declare function resolvePartZAnchors<T extends ZAnchorPartLike>(parts: readonly T[], startIndex?: number): void;
/**
 * Blend weight (0..1) for switching from the open mouth cavity to a dedicated `mouth_pout` layer
 * on U/O vowels. Returns 0 when the rig has no visible `mouth_pout` layer so U/O vowels never
 * fade the cavity out into nothing.
 */
export declare function computePoutBlend(poutDriver: number, poutKeep: number, hasVisiblePout: boolean): number;
/**
 * Horizontal mouth scale for open mouth layers. When a rig lacks a visible `mouth_pout`
 * layer, simultaneous funnel + pucker + negative mouthForm would otherwise pinch the single-
 * topology mouth cavity down to a ~0.16 slit; enforce a round O/U floor (0.44) in that case,
 * and a 0.25 non-inversion safety floor otherwise.
 */
export declare function computeMouthScaleX(mouthForm: number, mouthFunnel: number, mouthPucker: number, fineDelta: number, hasVisiblePout: boolean): number;
export declare class MouthDetail {
  /** The four fine values this frame, each in [0, 2] (supporting mouth profile gains up to 2). */
  press: number;
  shrug: number;
  upperUp: number;
  lowerDown: number;
  /** Opacity multiplier for the cavity and tongue: dimmer behind pressed lips. */
  cavityAlpha: number;
  /** Opacity multiplier for the teeth. */
  teethAlpha: number;
  /** Vertical scale of the open mouth. Always positive, so the mesh never turns inside out. */
  heightScale: number;
  /** Whether shrug or lip parting moves cavity vertices this frame. */
  shifts: boolean;
  set(mouthOpen: number, mouthFunnel: number, mouthPucker: number, mouthPress: number, mouthShrug: number, mouthUpperUp: number, mouthLowerDown: number): this;
  /**
   * How far down (rig px) a cavity vertex moves, at (u, v) across and down the mouth box. The
   * upper lip lifts the top edge, the lower lip drops the bottom edge, both most at the centre;
   * a shrug lifts the whole mouth. Never decreases with v, so rows cannot cross.
   */
  /**
   * The four values weighed into one number: how much they change some measure of the mouth
   * (a width, a height, a drop). Each weight is that measure's change at a value of 1.
   */
  weigh(press: number, shrug: number, upperUp: number, lowerDown: number): number;
  /** What pressed lips leave of a height or an alpha: 1 at rest, 1 - amount when fully pressed. */
  pressed(amount: number): number;
  /**
   * Vertical shift of a lip point at height v (0 top, 1 bottom), in pixels at a value of 1:
   * a shrug lifts the whole mouth, the upper lip lifts its top, the lower lip drops its bottom.
   */
  lipShiftY(v: number, shrug: number, upperUp: number, lowerDown: number): number;
  cavityShiftY(u: number, v: number): number;
}
interface ResolvedMouthProfile {
  readonly hingeV: number;
  readonly openGain: number;
  readonly formGain: number;
  readonly roundGain: number;
  readonly pressGain: number;
  readonly shiftGain: number;
  readonly pxScale: number;
  readonly fallbackJawGain: number;
}
/** Accepted range of one `rig.json` mouth field; `min` and `max` are inclusive unless marked exclusive. */
interface MouthProfileRange {
  readonly min: number;
  readonly max: number;
  readonly minExclusive: boolean;
  readonly maxExclusive: boolean;
}
export declare const MOUTH_PROFILE_RANGES: Readonly<Record<keyof ResolvedMouthProfile, MouthProfileRange>>;
/** Fills every omitted field of a parsed `rig.json` mouth block with its default. */
export declare function resolveMouthProfile(profile: RigMouthProfile | undefined): ResolvedMouthProfile;
/**
 * Sticking the tongue out (ParamMouthTongueOut, 0..1), as the renderer needs it for one frame.
 *
 * A character shows it in one of two ways. With a tongue-out layer (role mouth_tongue_out) the
 * layer slides down out of the mouth from a line just under the upper teeth; what is still above
 * that line is cut away in texture space, and the tongue inside the mouth hands over to it.
 * Without one, the tongue inside the mouth is stretched: its tip droops and narrows, and a second
 * pass redraws it over the lower lip.
 *
 * `TongueFrame.set` is called once per frame; everything else reads from it.
 */
interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
/** Below this the tongue stays in: tracking jitter does not flick it out. */
export declare const TONGUE_STARTS = 0.08;
/** The lips part at least this far once the tongue is out. */
export declare const TONGUE_OPENS_MOUTH = 0.3;
export declare class TongueFrame {
  /** ParamMouthTongueOut, cleaned to [0, 1]. */
  out: number;
  /** How far the tongue-out layer has slid out, 0..1. Eases out: it moves at once and settles. */
  slide: number;
  /** The mouth is drawn at least this open, so the tongue never pokes through a closed line. */
  mouthOpenFloor: number;
  /** Multiplier on the pout blend: the pout layer is gone by the time the tongue shows. */
  poutKeep: number;
  /** The rig has a tongue-out layer that is shown. */
  hasOutLayer: boolean;
  /** The stretched inner tongue is redrawn over the lower lip this frame. */
  overLipPass: boolean;
  /** Index (in the cavity list given to `plan`) of the layer that pass follows, or -1. */
  overLipAfter: number;
  private narrow;
  private swayX;
  private rootDrop;
  private tipDroop;
  set(tongueOut: number, allowClosedBlep?: boolean): this;
  /**
   * Looks at the mouth layers and decides how the tongue is shown this frame. Call after `set`.
   * @param cavity   the mouth cavity layers, in draw order
   * @param inner    the tongue layers inside the mouth
   * @param outward  the tongue-out layers
   * @param ownOpacity  the layer's own opacity, 0 when it is hidden
   * @param liveOpacity the opacity it is drawn with this frame, 0 when it is hidden
   */
  plan<T>(cavity: readonly T[], inner: readonly T[], outward: readonly T[], ownOpacity: (layer: T) => number, liveOpacity: (layer: T) => number): this;
  /** Tongue-out layer alpha. 0 until the tongue starts (and while the mouth is shut unless closed blep is enabled). */
  outLayerAlpha(layerOpacity: number, mouthOpenAlpha: number, allowClosedBlep?: boolean): number;
  /**
   * Alpha of a tongue inside the mouth.
   * @param clipped        the layer is clipped to the mouth cavity
   * @param overLipDrawn   a cavity layer is drawn this frame, so the over-lip pass can run
   */
  innerAlpha(layerOpacity: number, mouthOpenAlpha: number, poutBlend: number, clipped?: boolean, overLipDrawn?: boolean): number;
  /** Alpha of the stretched tongue in the over-lip pass. 0 while the mouth is shut. */
  overLipAlpha(layerOpacity: number, mouthOpenAlpha: number): number;
  /** Length of the tongue-out layer relative to its artwork. */
  private get layerLength();
  /**
   * The texture-space cut for the tongue-out layer: texels with v below out[0] are still inside
   * the mouth and are not drawn; out[1] is the half-width of the soft edge, in v.
   */
  outLayerCutInto(boxHeight: number, out: Float32Array | [number, number]): void;
  /** A vertex of the tongue-out layer: (x, y) in rig pixels, (u, v) across and down its box. */
  deformOutLayerInto(x: number, y: number, u: number, v: number, box: Box, mouthWidthScale: number, mouthShiftX: number, mouthX: number, out: Float32Array | [number, number]): void;
  /** The stretch at height v of a box h tall: how much narrower, how far sideways, how far down. */
  /**
   * How far the inner tongue itself stretches out: not at all when the rig has a tongue-out
   * layer, which slides out in its place.
   */
  get stretch(): number;
  private reach;
  /** A vertex of a tongue inside the mouth. With the tongue in, it only follows the mouth shape. */
  deformInnerInto(x: number, y: number, u: number, v: number, box: Box, mouthWidthScale: number, mouthShiftX: number, mouthOpen: number, mouthPucker: number, mouthX: number, out: Float32Array | [number, number]): void;
  /**
   * The same stretch for a point the mouth shape has already moved (a tongue painted as part of
   * the cavity). With the tongue in, the point is returned untouched.
   */
  stretchInto(x: number, y: number, v: number, box: Box, mouthShiftX: number, mouthX: number, out: Float32Array | [number, number]): void;
}
interface TailSpineMetrics {
  rootX: number;
  rootY: number;
  dirX: number;
  dirY: number;
  perpX: number;
  perpY: number;
  maxProj: number;
  mode: 'spine' | 'radial';
  maxRadius: number;
}
interface TailSpineSet {
  shared: TailSpineMetrics;
  left: TailSpineMetrics | null;
  right: TailSpineMetrics | null;
}
interface UnifiedSkirtBounds {
  hasSkirtBounds: boolean;
  skirtX: number;
  skirtY: number;
  skirtW: number;
  skirtH: number;
}
interface AnchorPartLike {
  readonly role: RigRole;
  readonly sideSign: number;
  readonly rootX: number;
  readonly rootY: number;
  readonly isBackLayer?: boolean;
  readonly meta: {
    readonly id: string;
    readonly side?: PartSide;
    readonly visible: boolean;
    readonly bounds: {
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
    };
  };
}
/**
 * Resolves the shared root anchor for multi-layer `HEAD_FIN` parts on one side.
 * Preserves legacy `head_fin_L` / `head_fin_R` priority while falling back to the
 * primary `HEAD_FIN` part on that side so custom-ID or multi-layer fins never separate.
 */
export declare function resolveHeadFinAnchor<T extends AnchorPartLike>(parts: readonly T[], partMap: ReadonlyMap<string, T>, side: 'L' | 'R'): T | undefined;
/**
 * Resolves the shared shoulder anchor for multi-part `ARM_LIMB` layers on one side
 * (e.g. `arm_L_upper`, `sleeve_L`, `hand_L`). Preserves exact `arm_L` / `arm_R` priority.
 */
export declare function resolveArmAnchor<T extends AnchorPartLike>(parts: readonly T[], partMap: ReadonlyMap<string, T>, side: 'L' | 'R'): T | undefined;
/**
 * Computes unified skirt bounds across `SKIRT_PLEATED` and `CLOTH_SWAY` parts:
 * - Horizontal span covers all `SKIRT_PLEATED` and `CLOTH_SWAY` parts so wide dresses
 *   and overskirts are never truncated at the edge of a narrow inner skirt box.
 * - Vertical span comes from `SKIRT_PLEATED` (falling back to non-back `CLOTH_SWAY`
 *   layers) so `isBackLayer` coat tails keep their lower-hem `extraV` extension.
 */
export declare function computeUnifiedSkirtBounds(parts: readonly AnchorPartLike[], _partMap: ReadonlyMap<string, AnchorPartLike>): UnifiedSkirtBounds;
/**
 * Computes tail spine metrics for `WHALE_TAIL` parts:
 * - Single central tails (including rigs with `whale_tail_base` + `whale_tail_fin_L/R`)
 *   share one continuous spine so fins remain 0.00px locked to the central tail.
 * - Bilateral paired tails (no central/un-sided active tail part, with both L and R tail
 *   parts) compute independent left and right spines.
 * - Hidden alternate tails are ignored when visible tail parts exist so they cannot distort
 *   the active tail's spine.
 */
export declare function computeTailSpineSet(parts: readonly AnchorPartLike[], _partMap: ReadonlyMap<string, AnchorPartLike>, canvasW: number, canvasH: number): TailSpineSet;
export declare function selectTailSpine(spines: TailSpineSet, sideSign: number): TailSpineMetrics;
export { type AnchorPartLike, type BackHairShadow, type BodiceRig, type CanvasRectLike, type CharacterId, type CharacterRenderConfig, type CordBridge, type CuteRigPlayerOptions, DEFAULT_PHYSICS_CHAINS, EXPRESSION_PRESETS, type ExpressionPreset, type EyeGazeConfig, type FaceTurnHairModel, type FaceTurnPlace, type FaceTurnShape, type FeaturePlace, type GripOrderNode, type HairFinish, type HairPhysicsTuning, type HatShape, type HeadTurnConfig, type JawPlace, type LipSeamConfig, type Live2DPartMeta, type Live2DWebGLDisposeOptions, type Live2DWebGLRendererOptions, type LoadRigOptions, type LoadRigUrlOptions, type ModelMotion, type MouthProfileRange, PARAM_DEFINITIONS, PART_GROUPS, type ParamDefinition, type ParamGroupId, type ParamId, type ParamValues, type PartAngleFade, type PartDrape, type PartGrip, type PartGripMode, type PartRect, type PartSide, type PartZAnchor, type PhysicsChainSpec, type PhysicsConfig, type PhysicsExternalForce, type PitchTriple, type PlayerRendererLike, type PlayerViewOptions, type RenderOptions, type ResolvedMouthProfile, type RigBustConfig, type RigCapabilities, type RigFaceTurnConfig, type RigHeadRangeConfig, type RigJawMeshConfig, type ParsedRigManifest as RigManifest, type RigMouthProfile, type RigRole, type SceneLight, type SkirtDrape, type StrandSpec, type TailSpineMetrics, type TailSpineSet, type TwintailSwing, type UnifiedSkirtBounds, VOWEL_PRESETS, type VowelPreset, type ZAnchorPartLike, type ZAnchorSemanticToken, createDefaultParams, haveParamsChanged };