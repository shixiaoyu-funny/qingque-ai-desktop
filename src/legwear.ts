export const legDefaults = {
  sockCut: "high",
  sockTone: "white",
  sockFabric: "matte",
  sockTrim: "plain",
  legCharm: "none",
};
type Style = typeof legDefaults;
export const legChoices: {
  key: keyof Style;
  label: string;
  items: Record<string, string>;
}[] = [
  {
    key: "sockCut",
    label: "款式",
    items: {
      bare: "光脚",
      short: "短袜",
      mid: "中筒",
      high: "过膝",
      tights: "连裤",
    },
  },
  { key: "sockTone", label: "颜色", items: { white: "白色", black: "黑色" } },
  {
    key: "sockFabric",
    label: "材质",
    items: { matte: "哑光", light: "轻薄", silk: "丝织" },
  },
  {
    key: "sockTrim",
    label: "袜口",
    items: { plain: "素边", stripe: "双线", wave: "波浪" },
  },
  {
    key: "legCharm",
    label: "装饰",
    items: {
      none: "无",
      ring: "腿环",
      bird: "小鸟",
      bow: "蝴蝶结",
      leaf: "四叶草",
    },
  },
];
export function legStyle(c: Partial<Style> = {}) {
  const a = { ...legDefaults };
  for (const { key, items } of legChoices) {
    const v = c[key];
    if (v && Object.hasOwn(items, v)) a[key] = v;
  }
  return a;
}
export function activeOption(key: string, cut: string) {
  return (
    key === "sockCut" ||
    key === "legCharm" ||
    (cut !== "bare" && (key !== "sockTrim" || cut !== "tights"))
  );
}
export function legDescription(c: Partial<Style>) {
  const a = legStyle(c);
  return legChoices
    .filter(({ key }) => activeOption(key, a.sockCut) && a[key] !== "none")
    .map(({ items, key }) => items[a[key]])
    .join("·");
}
// Coordinates in the original 2160 × 3840 artboard. Keep the two stances asymmetric.
const outline = [
  "M749 1885 Q755 2060 791 2178 C809 2332 831 2447 817 2514 C807 2580 749 2685 743 2837 C737 2965 796 3166 787 3346 C784 3388 773 3414 779 3445 C783 3496 754 3575 743 3626 Q734 3662 739 3692",
  "M778 1885 Q782 2050 811 2178 C826 2320 843 2448 830 2501 C810 2595 762 2640 744 2828 C734 2980 790 3159 780 3346 C777 3390 765 3414 772 3445 C778 3492 763 3554 755 3617 Q747 3659 752 3692",
];
const inside = [
  "C912 3637 877 3554 894 3450 C897 3411 882 3376 892 3252 C904 3092 944 2947 956 2800 C960 2623 1007 2608 1013 2472 Q1018 2255 1063 1960 L1063 1885Z",
  "C922 3622 877 3535 886 3450 C889 3410 875 3360 882 3254 C894 3099 948 2950 966 2735 C977 2612 1023 2579 1029 2475 Q1045 2213 1090 1960 L1090 1885Z",
];
function accent(id: string) {
  const motif =
    id === "bird"
      ? '<path fill="#438879" d="M-40 -24 Q-18 -9 -7 -16 C0 -43 36 -37 32 -11 L44 -5 31 0 C22 34 -14 29 -21 10 L-43 14 -31 0Z"/><path fill="#d9efe0" d="M-24 -10 Q17 -3 21 8 Q-5 31 -24 -10"/><circle cx="16" cy="-17" r="4" fill="#253738"/>'
      : id === "leaf"
        ? [0, 90, 180, 270]
            .map(
              (d) =>
                '<path transform="rotate(' +
                d +
                ')" fill="#71ad93" d="M0 0 C-43 -23 -14 -50 0 -34 C14 -50 43 -23 0 0Z"/>',
            )
            .join("")
        : '<path fill="#508a7b" d="M0 0 L-14 46 -24 36 -37 39 -12 -6 M0 0 L16 44 25 33 40 36 10 -8"/><path fill="#8ac4a9" d="M0 0 Q-53 -54 -45 -8 Q-54 30 0 0 Q55 31 45 -10 Q54 -56 0 0Z"/>';
  return (
    '<g stroke="#39564d" stroke-width="3" stroke-linejoin="round">' +
    motif +
    '<circle r="9" fill="#ffda89"/></g>'
  );
}
export function legSvg(a: Style, right: boolean, shoeCut?: number) {
  const i = +right,
    off = right ? -8 : 0,
    bare = a.sockCut === "bare",
    black = a.sockTone === "black",
    silk = a.sockFabric === "silk",
    thin = !bare && (silk || a.sockFabric === "light");
  // Raise the ankle 30 units while keeping the floor at y=3770.
  // Both stances share a local forefoot, with different outward angles.
  const footX = right ? 752 : 739;
  // Local coordinates at the outside edge of the forefoot. The last
  // point of each arc is also the start of its tapered overlap shadow.
  const end = bare
    ? "c0 16 13 29 24 21 c3 15 17 24 28 15 c3 17 20 26 32 14 c4 20 25 26 36 8 c12 29 64 31 58 -57"
    : "c6 46 70 75 123 77 c41 2 62 -17 55 -76";
  const overlaps =
    "M24 21 Q29 13 25 1 Q33 14 24 25Z M52 36 Q58 24 52 9 Q62 21 52 40Z M84 50 Q90 34 83 16 Q96 34 84 54Z M120 58 C124 45 116 33 121 15 C122 33 132 48 120 63Z";
  const nails = [
    [13, 8, 10, 9, -21],
    [39, 21, 14, 12, -16],
    [68, 32, 17, 15, -10],
    [102, 40, 21, 18, -4],
    [150, 43, 33, 26, 6],
  ]
    .map(
      ([
        x,
        y,
        w,
        h,
        angle,
      ]) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${w / 32} ${h / 26})">
    <path d="M-15 6 Q-16 -7 -11 -10 Q-1 -15 11 -10 Q17 -7 15 7 Q13 14 0 13 Q-14 13 -15 6Z" fill="#fff0e8" stroke="#c8877d" stroke-width="1.9"/>
    <path d="M-12 6 Q-14 -7 -9 -8 Q0 -12 10 -8 Q14 -5 12 6 Q2 10 -12 6" fill="#f6cdc3"/>
    <path d="M-9 -4 Q-5 -7 0 -6" stroke="#fff9f0" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  </g>`,
    )
    .join("");
  const toes = `<g transform="translate(${footX} 3692)">
    <path d="${overlaps}" fill="#965d56" opacity=".74"/>
    <path d="M4 -16 Q14 -25 22 -12 M31 -8 Q40 -17 48 -5 M58 -1 Q70 -10 78 2 M91 5 Q101 -3 111 7 M134 7 Q146 0 161 6" stroke="#c3887a" stroke-linecap="round" stroke-width="2.4" opacity=".38" fill="none"/>
    ${bare ? nails : ""}</g>`;
  const d = outline[i] + end + inside[i];
  const y = (
    { short: 3230, mid: 2770, high: 2155, tights: 1810, bare: 3900 } as Record<
      string,
      number
    >
  )[a.sockCut];
  const x = y > 3100 ? 840 : y > 2600 ? 854 : 915 + i * 19;
  const w = y > 3100 ? 58 : y > 2600 ? 110 : 129;
  const band = a.sockCut !== "tights" && !bare;
  const edge = (dy: number) =>
    "M" +
    (x - w - 6) +
    " " +
    (y + dy) +
    " q" +
    (w + 6) +
    " 43 " +
    (2 * w + 12) +
    " 0";
  // Both thin fabrics share the same dye and transmission. Specular light
  // is reflected at the surface, independently of the underlying color.
  const color = black ? (thin ? "#403d47" : "#34343e") : "#ffffff";
  const coverage = thin ? (black ? 0.59 : 0.65) : 1;
  const line = black ? "#252331" : "#9697a4";
  const sheen = black ? "#f1edff" : "#ffffff";
  const defs: string[] = [];
  function glow(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    fill: string,
    opacity: number,
    angle = 0,
  ) {
    const id = "g" + defs.length;
    defs.push(
      `<radialGradient id="${id}"><stop stop-color="${fill}"/><stop offset="1" stop-color="${fill}" stop-opacity="0"/></radialGradient>`,
    );
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${angle} ${cx} ${cy})" fill="url(#${id})" opacity="${opacity}"/>`;
  }
  const skin =
    glow(935, 2010, 210, 144, "#f3afa1", 0.42) +
    glow(932, 2505, 122, 160, "#eea49d", 0.33) +
    glow(861, 2910, 80, 430, "#fffef6", 0.76, 5) +
    glow(840 + off, 3420, 75, 100, "#df9288", 0.28) +
    glow(footX + 89, 3600, 63, 132, "#fffaf0", 0.65, 5) +
    glow(footX + 141, 3602, 36, 116, "#c97970", 0.16, -8) +
    glow(footX + 94, 3732, 123, 63, "#ef9d90", 0.32, 16);
  const knee = (c: string) =>
    glow(977 + i * 14, 2570, 18, 135, c, 0.46, 19) +
    glow(866 + i * 14, 2568, 14, 102, c, 0.35, -6) +
    glow(931, 2583, 90, 109, c, 0.21);
  const footShadows = (c: string) =>
    glow(842 + off, 3444, 69, 31, c, 0.1, -6) +
    glow(footX + 98, 3753, 107, 30, c, 0.14, 16);
  const folds = (c: string) => knee(c) + footShadows(c);
  const whiteKnee = !black && (a.sockCut === "high" || a.sockCut === "tights");
  const cx = 918 + i * 14;
  // Fade only the white weave over the knee, never the outline or the skin layer.
  if (whiteKnee && thin)
    defs.push(
      `<radialGradient id="stretch" gradientUnits="userSpaceOnUse" cx="${cx}" cy="2515" r="148" gradientTransform="translate(0 2515) scale(1 1.2) translate(0 -2515)"><stop stop-color="white" stop-opacity=".62"/><stop offset="1" stop-color="white"/></radialGradient>`,
    );
  const softKnee = whiteKnee
    ? glow(cx, 2515, 139, 174, "#f1b4ac", thin ? 0.15 : 0.16) +
      glow(cx + 59, 2570, 28, 121, "#998696", thin ? 0.065 : 0.19, 19) +
      glow(cx - 52, 2568, 23, 96, "#998696", thin ? 0.05 : 0.14, -6) +
      glow(cx + 6, 2585, 95, 100, "#bb918f", thin ? 0.06 : 0.12)
    : "";
  const shine =
    glow(887 + i * 19, 2250, 78, 366, sheen, 0.16) +
    glow(845, 2840, 80, 320, sheen, 0.17, 4) +
    glow(900 + i * 19, 2464, 60, 48, sheen, 0.19) +
    glow(836, 3590, 50, 158, sheen, 0.19);
  // Keep the knitted outline continuous. Soft shadows beneath the fabric
  // fall away toward the reinforced front edge.
  const underlay = thin ? `<g opacity=".48">${toes}</g>` : "";
  const gloss =
    silk && !bare
      ? glow(
          874 + i * 19,
          2320,
          69,
          279,
          black ? "#c4bfd4" : "#b6c6df",
          black ? 0.12 : 0.25,
          -5,
        ) +
        glow(
          823,
          2850,
          62,
          304,
          black ? "#c4bfd4" : "#b6c6df",
          black ? 0.13 : 0.26,
          5,
        ) +
        glow(
          833,
          3520,
          44,
          258,
          black ? "#c4bfd4" : "#b6c6df",
          black ? 0.1 : 0.19,
          4,
        ) +
        glow(864 + i * 19, 2302, 24, 285, sheen, black ? 0.34 : 0.96, -5) +
        glow(
          891 + i * 19,
          2452,
          whiteKnee ? 52 : 45,
          whiteKnee ? 20 : 15,
          sheen,
          black ? 0.4 : whiteKnee ? 0.84 : 0.99,
          -8,
        ) +
        glow(807, 2831, 23, 228, sheen, black ? 0.44 : 0.99, 6) +
        glow(815, 3082, 14, 188, sheen, black ? 0.24 : 0.83, -5) +
        glow(816, 3570, 17, 139, sheen, black ? 0.3 : 0.94, 5)
      : "";
  const trim =
    a.sockTrim === "wave"
      ? `<path d="${edge(11)}" stroke="${black ? "#cabfae" : "#9bbdaf"}" stroke-width="13" stroke-dasharray="1 21" stroke-linecap="round" fill="none"/>`
      : a.sockTrim === "stripe"
        ? `<path d="${edge(12)} ${edge(27)}" fill="none" stroke="${black ? "#ddcfbf" : "#73988d"}" stroke-width="6"/>`
        : "";
  const ring = a.legCharm === "ring";
  const ornament = a.legCharm !== "none" && !right;
  const svg = `<path d="${d}" fill="#ffebe2"/>${skin}${folds("#bc7068")}
 <path d="M730 1960 Q925 2025 1100 1960 L1100 2018 Q938 2050 730 2002Z" fill="#da8a80" opacity=".62"/>
 ${
   bare
     ? toes
     : `<g clip-path="url(#sock)">${!black && thin ? '<path d="' + d + '" fill="#daeeff" opacity=".32"/>' : ""}${underlay}<g opacity="${coverage}"><path d="${d}" fill="${whiteKnee && thin ? "url(#stretch)" : color}"/>${whiteKnee ? softKnee + footShadows("#858ca2") : folds(black ? "#100e1c" : "#858ca2")}${shine}</g>${gloss}
 ${band ? `<path d="${edge(0)} v48 q-${w + 6} 43 -${2 * w + 12} 0Z" fill="${black ? "#252532" : "#f7faff"}" stroke="${line}" opacity="${thin ? 0.68 : 1}" stroke-width="3"/>${trim}` : ""}
 <path d="M${779 + off} 3437 q19 10 35 8 M${894 + off} 3421 q-8 10 -19 11" fill="none" stroke="${line}" stroke-width="3" opacity=".19"/></g>`
 }
 <path d="${d}" fill="none" stroke="#552f46" stroke-width="34" opacity=".055"/>
 <path d="${d}" fill="none" stroke="#493549" stroke-width="14" opacity=".10"/>
 ${ornament && ring ? '<path d="M750 2113 Q910 2168 1080 2117" stroke="#37554e" stroke-width="30" fill="none"/><path d="M750 2113 Q910 2168 1080 2117" stroke="#eccc92" stroke-width="5" fill="none"/>' : ""}`;
  const footClip = shoeCut
    ? '<clipPath id="foot"><rect width="416" height="' +
      (shoeCut - 1860) +
      '"/></clipPath>'
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="416" height="1930" viewBox="0 0 416 1930"><defs>${footClip}${defs.join("")}<clipPath id="leg"><path d="${d}"/></clipPath><clipPath id="sock"><path d="${band ? edge(0) : "M680 1800H1140"} L1140 3850 H680Z"/></clipPath></defs><g ${shoeCut ? 'clip-path="url(#foot)"' : ""}><g transform="${right ? "translate(1120 -1860) scale(-1 1)" : "translate(-700 -1860)"}"><g clip-path="url(#leg)">${svg}</g><path d="${d}" fill="none" stroke="#604b54" stroke-width="5" opacity=".76"/>${ornament ? `<g transform="translate(${ring || !band ? 835 : x - w * 0.51} ${ring || !band ? 2135 : y + 42}) scale(${ring ? 0.65 : y > 3100 ? 0.72 : 1})">${accent(ring ? "leaf" : a.legCharm)}</g>` : ""}</g></g></svg>`;
}
