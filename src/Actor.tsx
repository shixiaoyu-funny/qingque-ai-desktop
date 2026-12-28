import { collectionKey, loadPieces } from "./collection.ts";
import { useEffect, useRef, useState } from "react";
import {
  CuteRigPlayer,
  parseRigManifest,
  EXPRESSION_PRESETS,
} from "../vendor/player/dist/index.js";
import pack from "./pack.json";
import { faces, clamp, frameRate } from "./common.ts";
import { petView } from "./geometry.ts";
import { charmStates, dressManifest } from "./closet.ts";
import { fabrics } from "./fabric.ts";
let assets: Promise<any> | undefined;
function character() {
  if (!assets)
    assets = new Promise((ok, no) => {
      const script = document.createElement("script");
      script.src = "./character.js";
      script.onload = () => {
        const rig = (window as any).qingqueRig;
        rig?.parts?.length ? ok(rig) : no(Error("角色数据不完整"));
      };
      script.onerror = () => no(Error("找不到 character.js"));
      document.head.append(script);
    });
  return assets;
}
const list = [...EXPRESSION_PRESETS, ...pack.expressions];
const buttons = Object.keys(faces);
import { mirrorKey } from "./mirror.ts";
import { breeze } from "./breeze.ts";
export function Actor({
  state,
  pet = false,
  full = false,
  detail = "normal",
}: any) {
  const canvas = useRef<HTMLCanvasElement>(null),
    current = useRef(state),
    [error, fail] = useState(""),
    [dressing, showProgress] = useState(false);
  current.current = state;
  const mode = useRef(detail);
  mode.current = detail;
  useEffect(() => {
    let closed = false,
      raf = 0,
      paused = false,
      last = 0,
      prevFace = "",
      oldCfg = "",
      down: any = null,
      click: any,
      lastMove = 0;
    const el = canvas.current!,
      player = new CuteRigPlayer(el, { autoPlay: false, cursorFollow: false });
    let poseTime = 0;
    const windFrame = breeze(player.renderer);
    const mask = document.createElement("canvas");
    mask.width = 96;
    mask.height = 168;
    const ctx = mask.getContext("2d", { willReadFrequently: true })!;
    let x = 2,
      y = 2,
      hx = 0,
      hy = 0,
      ex = 0,
      ey = 0,
      sent = true,
      check = 0;
    let snapshot = 0;
    function update(k: string, a: number, b: number) {
      if (pet && k === "mirror") snapshot = a;
      if (k === "cancelMirror" && snapshot === a) snapshot = 0;
      if (k === "cursor") {
        x = a;
        y = b;
      }
      if (k === "pause") {
        paused = !!a;
        last = 0;
        if (paused) cancelAnimationFrame(raf);
        else if (loaded) {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(draw);
        }
      }
    }
    const unsub = window.qq?.on(update) ?? (() => {});
    const pointer = (e: PointerEvent) => {
      if (!pet) {
        const r = el.getBoundingClientRect();
        x = (e.clientX - r.left) / r.width;
        y = (e.clientY - r.top) / r.height;
      }
    };
    const drag = (e: PointerEvent) => {
      if (!pet || !down || down.moving) return;
      if (Math.hypot(e.screenX - down.x, e.screenY - down.y) > 4) {
        down.moving = true;
        window.qq?.call("startDrag", { x: down.x, y: down.y });
      }
    };
    const start = (e: PointerEvent) => {
      if (!pet || e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      down = { x: e.screenX, y: e.screenY, moving: false };
    };
    const end = (e: PointerEvent) => {
      if (!down) return;
      const moved = down.moving;
      down = null;
      window.qq?.call("endDrag");
      if (!moved && e.type === "pointerup") {
        if (click) {
          clearTimeout(click);
          click = null;
          window.qq?.call("face", buttons[1 + Math.floor(Math.random() * 12)]);
        } else
          click = setTimeout(() => {
            click = null;
            window.qq?.call("talk");
          }, 260);
      }
    };
    const wheel = (e: WheelEvent) => {
      if (!pet || !e.ctrlKey) return;
      e.preventDefault();
      if (!down && e.deltaY) window.qq?.call("zoom", -Math.sign(e.deltaY));
    };
    el.onpointerdown = start;
    el.onpointermove = drag;
    el.onpointerup = end;
    el.onlostpointercapture = end;
    el.onwheel = wheel;
    window.addEventListener("pointermove", pointer);
    let loaded = false,
      rig: any;
    let renderedKey = "";
    let worn = "",
      changing = false;
    function wardrobeKey(s: any) {
      return (
        (s.cfg.outfit === "custom"
          ? "custom-" + (s.costume?.revision || 0)
          : s.cfg.outfit || "original") +
        "|" +
        [
          collectionKey(s.cfg),
          s.cfg.sockCut,
          s.cfg.sockTone,
          s.cfg.sockFabric,
          s.cfg.sockTrim,
          s.cfg.legCharm,
        ].join("|")
      );
    }
    async function load(key: string) {
      changing = true;
      if (loaded && !pet) showProgress(true);
      worn = key;
      const outfitCfg = { ...current.current.cfg };
      try {
        const raw = await character();
        if (closed) return;
        const [textures, images] = await Promise.all([
          fabrics(raw, outfitCfg),
          loadPieces(outfitCfg),
        ]);
        if (closed) return;
        if (loaded && key !== wardrobeKey(current.current)) return;
        const next: any = parseRigManifest(
          dressManifest(raw, textures, outfitCfg, images),
          "qingque" as Parameters<typeof parseRigManifest>[1],
        );
        console.info("QQ_BOOT:rig-parsed");
        next.expressions = list as any;
        await player.loadManifest(next, pack.render as any);
        if (closed) return;
        renderedKey = key;
        rig = next;
        prevFace = oldCfg = "";
        fail("");
        if (!loaded && !paused) raf = requestAnimationFrame(draw);
        loaded = true;
        console.info("QQ_BOOT:actor-ready");
      } catch (e) {
        if (!closed) {
          console.warn("QQ_BOOT:actor-error");
          fail(loaded ? "换装失败，请切回睡衣「再眯一刻」" : String(e));
        }
      } finally {
        changing = false;
        if (!closed && !pet) showProgress(false);
      }
    }
    function draw(now: number) {
      if (closed || paused) return;
      raf = requestAnimationFrame(draw);
      const { cfg, face } = current.current;
      if (!changing && worn !== wardrobeKey(current.current))
        void load(wardrobeKey(current.current));
      const period =
        1000 / (pet ? frameRate(false, !!down, cfg.fps || 240) : 60);
      if (last && now - last < period - 0.7) return;
      const dt = last ? Math.min(0.06, (now - last) / 1000) : 1 / 30;
      last = now - Math.max(0, Math.min(period / 2, now - last - period));
      const dpi = Math.min(devicePixelRatio, 2),
        width = Math.round(el.clientWidth * dpi),
        height = Math.round(el.clientHeight * dpi);
      if (!width || !height) return;
      if (el.width !== width || el.height !== height) {
        el.width = width;
        el.height = height;
      }
      const expressionChanged = prevFace !== face;
      if (expressionChanged) {
        const exp: any = list[buttons.indexOf(face)] || list[0];
        player.setExpression(exp.id);
        for (const part of rig.parts)
          if (!part.visible && !part.id.startsWith("wear_"))
            player.setPartState(part.id, {
              visible: !!exp.partVisibility?.[part.id],
            });
        prevFace = face;
      }
      const sig = JSON.stringify(cfg) + mode.current;
      if (expressionChanged || sig !== oldCfg)
        for (const item of charmStates(cfg))
          player.setPartState(item.id, { visible: item.visible });
      if (sig !== oldCfg) {
        player.setView(
          pet
            ? petView
            : mode.current === "head"
              ? { zoom: 3.05, panX: 0, panY: -2.28 }
              : mode.current === "lower"
                ? { zoom: 1.64, panX: 0, panY: 0.86 }
                : mode.current === "upper"
                  ? { zoom: 1.78, panX: 0, panY: -0.77 }
                  : full
                    ? { zoom: 0.985, panX: 0, panY: 0 }
                    : { zoom: 1.86, panX: 0, panY: -0.98 },
        );
        player.setPhysicsConfig({
          breathAmp: cfg.breath / 100,
          blinkInterval: cfg.blink,
          hairDamping: cfg.hair / 100,
        });
        oldCfg = sig;
      }
      const gx = cfg.follow && x !== 2 ? Math.tanh((x - 0.5) * 1.3) : 0,
        gy =
          cfg.follow && y !== 2
            ? Math.tanh(
                ((mode.current === "head"
                  ? 0.44
                  : mode.current === "upper"
                    ? 0.2
                    : pet || full
                      ? 0.13
                      : 0.27) -
                  y) *
                  1.55,
              )
            : 0;
      const k = 1 - Math.exp((-dt * 100) / cfg.smooth);
      hx += (gx - hx) * k;
      hy += (gy - hy) * k;
      ex += (gx - ex) * Math.min(1, 2.3 * k);
      ey += (gy - ey) * Math.min(1, 2.3 * k);
      const p: any = list[buttons.indexOf(face)]?.params || {};
      player.setParams({
        ParamAngleX: clamp(hx * cfg.angle + (p.ParamAngleX || 0), -26, 26),
        ParamAngleY: clamp(
          hy * cfg.angle * 0.76 + (p.ParamAngleY || 0),
          -19,
          19,
        ),
        ParamAngleZ: -hx * 3 + (p.ParamAngleZ || 0),
        ParamEyeBallX: clamp(
          (ex * cfg.eyes) / 100 + (p.ParamEyeBallX || 0),
          -1,
          1,
        ),
        ParamEyeBallY: (ey * cfg.eyes) / 100,
      });
      poseTime += dt;
      windFrame(poseTime, cfg.wind ?? 100, cfg.stance ?? 100);
      player.step(dt, now / 1000);
      // Read the just-drawn WebGL frame before compositing clears its buffer.
      if (
        pet &&
        snapshot &&
        !changing &&
        renderedKey === wardrobeKey(current.current)
      ) {
        const id = snapshot;
        snapshot = 0;
        let url = "";
        try {
          const frame = document.createElement("canvas");
          const scale = Math.min(1, 1024 / el.height);
          frame.width = Math.round(el.width * scale);
          frame.height = Math.round(el.height * scale);
          const target = frame.getContext("2d")!;
          target.drawImage(el, 0, 0, frame.width, frame.height);
          const rgba = target.getImageData(
            0,
            0,
            frame.width,
            frame.height,
          ).data;
          if (rgba.some((v, i) => i % 4 === 3 && v > 100))
            url = frame.toDataURL("image/png");
        } catch {}
        void window.qq.call("mirrorFrame", id, {
          key: mirrorKey(cfg, current.current.costume?.revision || 0),
          url,
        });
      }
      if (pet && !down) {
        let hit = false;
        if (x >= 0 && y >= 0 && x < 1 && y < 1) {
          if (now - check > 85) {
            ctx.clearRect(0, 0, 96, 168);
            ctx.drawImage(el, 0, 0, 96, 168);
            check = now;
          }
          hit = ctx.getImageData(x * 96, y * 168, 1, 1).data[3] > 22;
          if (
            hit &&
            y < 0.19 &&
            now - lastMove > 4200 &&
            face === "default" &&
            Math.abs(ex - gx) > 0.12
          ) {
            lastMove = now;
            window.qq?.call("face", "happy");
          }
        }
        if (hit !== sent) {
          sent = hit;
          window.qq?.call("hit", hit);
        }
      }
    }
    void load(wardrobeKey(current.current));
    return () => {
      closed = true;
      unsub();
      clearTimeout(click);
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", pointer);
      player.destroy();
    };
  }, [pet, full]);
  return (
    <>
      <canvas
        ref={canvas}
        className={pet ? "actor pet-canvas" : "actor"}
        onContextMenu={(e) => {
          e.preventDefault();
          if (pet) window.qq?.call("menu");
        }}
      />
      {dressing && detail !== "normal" && (
        <span role="status" className="dressing-notice">
          正在换装…
        </span>
      )}
      {error && <p className="absolute top-5 bg-white text-red-700">{error}</p>}
    </>
  );
}
