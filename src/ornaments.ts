// All motifs are local vector paths. No fonts, scripts, or external references.
const art = {
  clover: `<g transform="translate(59 56) rotate(15)">
    ${[0, 90, 180, 270].map((a) => '<path transform="rotate(' + a + ')" fill="url(#jade)" d="M0 4Q-37-17-22-37Q-9-48 0-34Q13-49 23-36Q35-16 0 4Z"/>').join("")}
    <path d="M-1-8V-28M-8-1H-28M8 0H28M0 8V28" stroke="#fff9d6" stroke-width="2"/><circle r="10" fill="url(#gold)"/></g><path d="M68 68Q79 94 98 98" fill="none" stroke="#956739" stroke-width="5"/>`,
  petals: `<path d="M18 78Q57 76 94 23M56 61L98 68" fill="none" stroke="#7c543d" stroke-width="5"/>
    <path d="M59 66Q87 42 107 60Q95 83 59 66M36 77Q3 79 10 50Q39 55 36 77" fill="url(#jade)"/>
    ${[
      [42, 53, 1],
      [82, 81, 0.69],
      [82, 26, 0.52],
    ]
      .map(
        ([x, y, s]) =>
          '<g transform="translate(' +
          x +
          " " +
          y +
          ") scale(" +
          s +
          ')">' +
          [0, 72, 144, 216, 288]
            .map(
              (a) =>
                '<path d="M0 0C-28-25-8-42 0-30C12-43 26-18 0 0Z" transform="rotate(' +
                a +
                ')" fill="url(#pink)"/>',
            )
            .join("") +
          '<circle r="8" fill="#ffe6a1"/></g>',
      )
      .join("")}`,
  moon: `<path d="M77 13A47 47 0 1 0 108 77Q44 94 77 13Z" fill="url(#gold)"/><path d="M38 29Q13 58 39 81" stroke="#fff9cf" stroke-width="6" fill="none"/><path d="M87 20L93 38L109 43L94 49L87 68L81 49L65 43L81 37Z" fill="#fff5cc"/><circle cx="56" cy="91" r="7" fill="#f6a89e"/>`,
  bow: `<path d="M40 55L24 105L43 97L53 110L61 63L75 107L85 94L102 99L76 51Z" fill="url(#jade)"/><path d="M60 49Q9 3 8 34L10 66Q17 91 60 61Q108 88 111 65L112 34Q107 6 60 49Z" fill="url(#jade)"/><path d="M21 37L51 54L24 62M99 37L68 54L98 61" fill="none" stroke="#a6e0c2"/><rect x="47" y="40" width="26" height="28" rx="9" fill="url(#gold)"/><circle cx="60" cy="54" r="7" fill="#316f60"/>`,
  bell: `<path d="M57 25Q14-9 15 23Q17 46 56 32Q103 47 105 20Q99-5 57 25Z" fill="url(#pink)"/><circle cx="60" cy="28" r="10" fill="url(#gold)"/><circle cx="60" cy="70" r="39" fill="url(#gold)"/><path d="M22 69H98" stroke-width="8"/><path d="M21 67H98" stroke="#ffeab6" stroke-width="4"/><circle cx="60" cy="86" r="6" fill="#614537"/><path d="M60 86V109M36 54Q41 44 50 44" fill="none"/>`,
  star: `<path d="M18 13Q41 38 60 38Q84 38 102 13" fill="none" stroke-width="6"/><path d="M60 28L73 49L102 54L81 76L85 104L60 91L34 104L39 76L18 54L46 49Z" fill="url(#gold)"/><path d="M60 49L72 67L60 83L48 67Z" fill="url(#jade)"/>`,
  tile: `<g transform="rotate(11 60 60)"><rect x="23" y="12" width="77" height="98" rx="13" fill="url(#jade)"/><rect x="18" y="7" width="76" height="95" rx="13" fill="url(#ivory)"/><path d="M34 76Q42 40 80 31Q77 70 40 72M52 62L72 45M43 75L36 83" fill="url(#jade)" stroke="#21685d" stroke-width="5"/><circle cx="34" cy="23" r="5" fill="#d35c4e" stroke="none"/></g>`,
  bird: `<path d="M80 77Q98 54 112 61L98 89L71 92Z" fill="url(#jade)"/><path d="M55 26Q25 2 22 23Q30 34 51 35Q66 4 78 15Q80 28 55 35" fill="url(#jade)"/><path d="M14 66Q16 29 53 29Q94 30 94 74Q93 103 54 103Q10 103 14 66Z" fill="url(#ivory)"/><ellipse cx="60" cy="77" rx="21" ry="13" fill="#eadfc6"/><circle cx="34" cy="55" r="5" fill="#392f35"/><path d="M18 56L6 63L18 67" fill="url(#gold)"/><ellipse cx="40" cy="67" rx="8" ry="4" fill="#ffa7a0" stroke="none"/>`,
  peach: `<path d="M59 35Q22 42 15 14Q45 6 59 35Q85 3 106 17Q100 42 59 35" fill="url(#jade)"/><path d="M60 38C100 10 137 87 60 109C-16 87 17 10 60 38Z" fill="url(#pink)"/><path d="M60 38Q76 55 61 73M32 61Q33 50 44 49" fill="none" stroke="#fff1d7" stroke-width="6"/>`,
  knot: `<path d="M60 4V22M47 66L39 106M60 66V114M73 66L81 106" stroke="#a84341" stroke-width="7"/><path d="M60 15L94 47L60 79L26 47Z" fill="url(#pink)"/><path d="M60 27L82 47L60 68L38 47Z" fill="url(#gold)"/><circle cx="60" cy="47" r="10" fill="url(#jade)"/>`,
  fish: `<path d="M60 4V26" fill="none" stroke-width="6"/><circle cx="60" cy="19" r="7" fill="url(#gold)"/><path d="M62 31Q106 61 65 84L90 108Q58 103 41 112L57 84Q11 57 62 31Z" fill="url(#pink)"/><path d="M39 60Q63 69 82 57M45 71Q61 79 77 69" fill="none" stroke="#fff3b3"/><circle cx="56" cy="46" r="5" fill="#593837"/>`,
  gourd: `<path d="M60 4V29" fill="none" stroke-width="5"/><path d="M43 53C14 13 103 9 77 53C118 91 82 110 60 110C24 110 6 82 43 53Z" fill="url(#jade)"/><path d="M39 54H81M47 70L41 82" fill="none" stroke="#ffeeab" stroke-width="7"/><path d="M79 56L102 79L96 90L77 57" fill="#e88067"/>`,
};
const defs = Object.entries({
  jade: ["#abebc2", "#2b8c7b", "#164b50"],
  gold: ["#ffffc5", "#ffcd60", "#ca743c"],
  pink: ["#fff6d7", "#ffad9d", "#da5a60"],
  ivory: ["#fffef2", "#fff4dc", "#d4bf95"],
})
  .map(
    ([id, c]) =>
      '<linearGradient id="' +
      id +
      '" x2="0.34" y2="1"><stop stop-color="' +
      c[0] +
      '"/><stop offset=".54" stop-color="' +
      c[1] +
      '"/><stop offset="1" stop-color="' +
      c[2] +
      '"/></linearGradient>',
  )
  .join("");
export function icon(id: keyof typeof art) {
  return (
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 120 120"><defs>' +
        defs +
        '</defs><g stroke="#694937" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">' +
        art[id] +
        "</g></svg>",
    )
  );
}
export const slots: readonly {
  key: string;
  name: string;
  host: string;
  x: number;
  y: number;
  size: number;
  items: readonly (readonly [keyof typeof art, string])[];
}[] = [
  {
    key: "hairCharm",
    name: "发间",
    host: "hair_crown",
    x: 898,
    y: 234,
    size: 163,
    items: [
      ["clover", "四叶草"],
      ["petals", "小桃花"],
      ["moon", "弯月星"],
    ],
  },
  {
    key: "neckCharm",
    name: "领口",
    host: "pajama_92",
    x: 1086,
    y: 798,
    size: 187,
    items: [
      ["bow", "青缎结"],
      ["bell", "招财铃"],
      ["star", "星芒坠"],
    ],
  },
  {
    key: "pocketCharm",
    name: "口袋",
    host: "pajama_95",
    x: 1260,
    y: 1015,
    size: 132,
    items: [
      ["tile", "一叶牌"],
      ["bird", "小白雀"],
      ["peach", "蜜桃"],
    ],
  },
  {
    key: "cuffCharm",
    name: "袖口",
    host: "arm_R_106",
    x: 580,
    y: 1747,
    size: 151,
    items: [
      ["knot", "如意结"],
      ["fish", "小锦鲤"],
      ["gourd", "玉葫芦"],
    ],
  },
] as const;
export function charmParts() {
  return slots.flatMap(({ host, x, y, size, items, key }, index) =>
    items.map(([id, name], j) => ({
      id: "wear_" + id,
      name: id,
      nameZh: name,
      role: key === "hairCharm" ? "fallback_head" : "jacket_torso",
      group: "accessory",
      pivot: [x, y],
      zIndex: 128 + 3 * index + j,
      meshCols: 4,
      meshRows: 4,
      bounds: {
        x: Math.round(x - size / 2),
        y: Math.round(
          y -
            size *
              (key === "cuffCharm" ? 0.05 : key === "neckCharm" ? 0.25 : 0.5),
        ),
        w: size,
        h: size,
      },
      grip: { part: host, at: [x - 17, y], at2: [x + 17, y], mode: "rigid" },
      visible: false,
      opacity: 1,
      src: icon(id),
    })),
  );
}
