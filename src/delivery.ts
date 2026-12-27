import { setTimeout as pause } from "node:timers/promises";
import { letters, clamp } from "./common.ts";
export function typingMs(text: string, random = Math.random()) {
  return clamp(
    Math.round(650 + letters(text).length * 184 + random * 1750),
    1000,
    7000,
  );
}
export async function deliver(
  text: string,
  signal: AbortSignal,
  show: (text: string, visible: string, first: boolean) => void,
  voice?: (line: string) => Promise<boolean>,
  wait = (ms: number) => pause(ms, undefined, { signal }),
) {
  let visible = "";
  for (const [index, line] of text.split("\n").entries()) {
    signal.throwIfAborted();
    if (!voice) await wait(typingMs(line));
    signal.throwIfAborted();
    visible = visible ? visible + "\n" + line : line;
    show(line, visible, index === 0);
    if (voice && !(await voice(line))) {
      voice = undefined;
      await wait(typingMs(line));
    }
  }
  signal.throwIfAborted();
}
