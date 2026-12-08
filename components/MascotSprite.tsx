/**
 * 16x16 crisp pixel-art mascot sprites inspired by the 12 CAASUC III RCAF 2026
 * SUC character illustrations (The Blaze).
 * Rendered as pure inline SVG (`shapeRendering="crispEdges"`) — zero extra HTTP
 * requests and razor-sharp at every size.
 */

export const MASCOT_MONIKER: Record<string, string> = {
  CLSU: "Green Cobras",
  NEUST: "Phoenix",
  PSAU: "Sinukuan Vanguards",
  BASC: "Raging Buffalo",
  TSU: "Firefox",
  BPSU: "Stallions",
  PRMSU: "Blue Jaguars",
  PSU: "Golden Artisans",
  ASCOT: "Dolphins",
  TAU: "Carabaos",
  NAAP: "Iron Eagles",
  PMMA: "Marines",
};

type PixelArt = {
  palette: Record<string, string>;
  grid: string[]; // 16 strings of length 16, '.' = transparent
};

const SPRITES: Record<string, PixelArt> = {
  // CLSU Green Cobras: green skin, blue hair strands, orange headband, glowing white eyes, gold cobra hood cape, orange sash
  CLSU: {
    palette: {
      b: "#38bdf8", // blue hair
      o: "#f97316", // orange headband & sash
      g: "#4ade80", // bright cobra green skin
      d: "#15803d", // dark green shade
      w: "#ffffff", // glowing white eyes
      p: "#f472b6", // forked tongue
      y: "#eab308", // golden cobra hood cape
      k: "#14532d", // outline
    },
    grid: [
      ".....bbbbbb.....",
      "....boooooob....",
      "...boooooooob...",
      "...bggggggggb...",
      "...bgwggggwgb...",
      "...bggggggggb...",
      "...bgggpggggb...",
      "..yykddddddkyy..",
      ".yyyggggggggyyy.",
      ".yyggdggggdggyy.",
      ".yyggggggggggyy.",
      "..yygoooooogyy..",
      "...yooobbooooy..",
      "....ooodddooo...",
      "....dd....dd....",
      "...kkk....kkk...",
    ],
  },

  // NEUST Phoenix: radiant yellow flame hair, golden skin, glowing white eyes, navy feathered sleeves, floating flame feather
  NEUST: {
    palette: {
      f: "#fef08a", // bright flame hair
      y: "#facc15", // golden skin / flame
      o: "#f97316", // deep flame orange
      w: "#ffffff", // glowing eyes
      n: "#1e3a5f", // navy feathered sleeves
      g: "#eab308", // gold trim
      k: "#451a03", // dark outline
    },
    grid: [
      "......ffff......",
      "....ffffffff....",
      "...ffyyyyyyff...",
      "..ffywyffywyff..",
      "..ffyyyyyyyyff..",
      "...foyyyyyyof...",
      ".....oyyyyo...o.",
      "...nnngyygnnn.y.",
      "..nnngyyyygnno..",
      "..nn.yyyyyy.nn..",
      ".nn..oyyyyo..nn.",
      ".....nggggn.....",
      "....nnnnnnnn....",
      "....nn....nn....",
      "....oo....oo....",
      "....kk....kk....",
    ],
  },

  // PSAU Sinukuan Vanguards: olive-green skin, leafy dark-green hair, golden eyes, huge cream wings, gold sash, red waist
  PSAU: {
    palette: {
      h: "#166534", // leafy hair
      g: "#65a30d", // olive green skin
      y: "#facc15", // glowing gold eyes & sash
      w: "#fef9c3", // cream white wings
      c: "#fde68a", // wing feather shade
      r: "#b91c1c", // crimson waist sash
      d: "#365314", // dark green shade
    },
    grid: [
      ".....hhhhhh.....",
      "....hhhhhhhh....",
      "....hggggggh....",
      "....gygggygh....",
      "....gggggggg....",
      ".....dggggd.....",
      ".www.yyggyy.www.",
      "wwwwcyyggyycwwww",
      "wwwccggggggccwww",
      "wwcccggggggcccww",
      ".wwc.rrrrrr.cww.",
      "..w..rrrrrr..w..",
      ".....dd..dd.....",
      ".....gg..gg.....",
      ".....dd..dd.....",
      "....rrr..rrr....",
    ],
  },

  // BASC Raging Buffalo: green skin, spiky dark navy hair, white curved horns, maroon Filipiniana sleeves, golden mic
  BASC: {
    palette: {
      n: "#0f172a", // spiky navy-black hair
      w: "#f8fafc", // white horns & fangs
      g: "#65a30d", // green buffalo skin
      r: "#881337", // maroon butterfly sleeves
      y: "#facc15", // golden mic & bracelets
      p: "#e11d48", // tongue
      o: "#d97706", // striped skirt
    },
    grid: [
      "...nn.nnnn.nn...",
      "..nnnnnnnnnnnn..",
      ".wwnnnnnnnnnnww.",
      "..wwggggggggww..",
      "...ngkggggkgn...",
      "...nggggggggn...",
      "...ngwwppwwgn...",
      ".yy.rrggggrr....",
      ".yyrrrggggrrr...",
      ".g.rrrggggrrr.g.",
      "..y.rrrrrrrr.y..",
      "....oooooooo....",
      "....oooyyooo....",
      "....oo....oo....",
      "....gg....gg....",
      "....nn....nn....",
    ],
  },

  // TSU Firefox: red headscarf with fox ears, black bob, glowing yellow eyes, cream ethnic top, glowing flame candles
  TSU: {
    palette: {
      r: "#dc2626", // red headscarf & sash
      d: "#7f1d1d", // dark red shade
      k: "#1e1b4b", // black bob hair
      s: "#fdba74", // skin
      y: "#facc15", // glowing yellow eyes & flame
      w: "#fef3c7", // cream blouse & candle
      o: "#f97316", // flame glow
    },
    grid: [
      "....rr....rr....",
      "...rrrr..rrrr...",
      "...rrrrrrrrrr..y",
      "...krrrrrrrrk.oy",
      "...kksssssskk.ww",
      "...kysyssysyk.ww",
      "...kksssssskk...",
      "..y..wwwwww.....",
      ".oy.rwwwwwwr....",
      ".ww.swwddwws....",
      ".ww..wwwwww.....",
      ".....rrrrrr.....",
      "....rrrrrrrr....",
      "....rr....rr....",
      "....dd....dd....",
      "....kk....kk....",
    ],
  },

  // BPSU Stallions: reddish-brown pompadour, nose bandage, charcoal shirt, maroon suspenders, horse tail, glowing fist rune
  BPSU: {
    palette: {
      h: "#9a3412", // reddish-brown hair & tail
      s: "#d97757", // tanned skin
      b: "#f59e0b", // bandage & cuff button
      c: "#1f2937", // charcoal shirt
      r: "#7f1d1d", // maroon suspenders
      f: "#ef4444", // glowing fist rune
      k: "#111827", // dark pants
    },
    grid: [
      "....hhhhhhh.....",
      "...hhhhhhhhh....",
      "...hhssssshh....",
      "....sksbsksh....",
      "....sssssssh....",
      ".....sssssh.....",
      "...ccrcccrcch...",
      "..cccrcccrccch..",
      "..cccrcccrcc.h..",
      "..ssfccrccc..hh.",
      "..ssfcccccc..h..",
      "....kkkkkkkk....",
      "....kk....kk....",
      "....kk....kk....",
      "....kk....kk....",
      "...hhh....hhh...",
    ],
  },

  // PRMSU Blue Jaguars: deep indigo skin, white topknot, glowing yellow eyes, gold arm rings, red wrap, dual wooden staffs
  PRMSU: {
    palette: {
      w: "#e2e8f0", // white topknot
      b: "#1e3a8a", // deep indigo blue skin
      l: "#3b82f6", // blue highlight
      y: "#facc15", // glowing yellow eyes & gold rings
      r: "#991b1b", // red woven wrap
      t: "#92400e", // wooden arnis staffs
    },
    grid: [
      "......wwww......",
      ".....wwwwww.....",
      "tttttttttttttttt",
      "....bbbbbbbb....",
      "....bybbbbyb....",
      "....bbbbbbbb....",
      "....bbyyyybb....",
      "...ylbbbbbbly...",
      "..yybbbbbbbbyy..",
      "tttttttttttttttt",
      "....rrrrrrrr....",
      "....rrrrrrrr....",
      "....bb....bb....",
      "....bb....bb....",
      "....ll....ll....",
      "....tt....tt....",
    ],
  },

  // PSU Golden Artisans: dark topknot & thick beard, muscular gold-tattooed body, glowing golden hammer
  PSU: {
    palette: {
      k: "#1c1917", // dark hair & beard
      s: "#d6a374", // skin
      y: "#facc15", // glowing gold hammer & arms
      o: "#ea580c", // glowing orange tattoo
      g: "#ca8a04", // gold shade
      r: "#7f1d1d", // maroon belt
    },
    grid: [
      "......kkkk......",
      ".....kkkkkk.....",
      ".yyy..ssss......",
      ".yyy.kyssyk.....",
      ".yyy.kkkkkk.....",
      "..g..kkkkkk.....",
      "..g.yyskkssyy...",
      "..gyyossssoyy...",
      "..gyyossssoyy...",
      "...yyossssoyy...",
      "....yssssssy....",
      "....rrrrrrrr....",
      "....ss....ss....",
      "....gg....gg....",
      "....kk....kk....",
      "...kkk....kkk...",
    ],
  },

  // ASCOT Dolphins: teal-aqua skin, dark bangs, fin ears, glowing yellow eyes, translucent iridescent cape, coral pink fans
  ASCOT: {
    palette: {
      k: "#0f172a", // dark bangs
      a: "#2dd4bf", // aqua dolphin skin
      c: "#cffafe", // iridescent fin & cape
      y: "#facc15", // glowing yellow eyes
      p: "#fb7185", // coral pink fans
      f: "#fda4af", // light pink fan edge
      t: "#0d9488", // deep teal
    },
    grid: [
      "....kkkkkkkk....",
      "...kkkkkkkkkk.c.",
      ".ffkkkkkkkkkkcc.",
      "pffkkayaayakkc..",
      "ppp.kaaaaaak....",
      ".pp..aaaaaa.....",
      "..p.cccccccc....",
      "....cccaaccc....",
      "...cccaaaaccc...",
      "...cc.aaaa.cc...",
      "..pp..tttt......",
      ".ppp..tttt......",
      ".ff...aa.aa.....",
      "......aa.aa.....",
      "......tt.tt.....",
      "......kk.kk.....",
    ],
  },

  // TAU Carabaos: teal-green skin, purple hair, huge bone horns & crest, glowing white eyes, tan wrap, glowing blue potion
  TAU: {
    palette: {
      h: "#d6c7b2", // curved bone horns
      p: "#7e22ce", // purple wavy hair
      g: "#15803d", // teal-green skin
      t: "#0f766e", // teal shade
      w: "#ffffff", // glowing white eyes
      o: "#d97706", // tan wrap
      b: "#38bdf8", // glowing blue potion
    },
    grid: [
      ".hh....hh....hh.",
      "..hhh.hhhh.hhh..",
      "....pppppppp....",
      "...ppggggggpp...",
      "...ppwggggwpp...",
      "...ppggggggpp...",
      "...ppgppppgpp...",
      ".bb..gggggg.....",
      "bbbb.oooooo..w..",
      "bbbb.gggggg.w...",
      ".bb..gggggg.....",
      "....oooooooo....",
      "....oooooooo....",
      "....tt....tt....",
      "....gg....gg....",
      "....hh....hh....",
    ],
  },

  // NAAP Iron Eagles: chrome silver mechanical eagle, glowing cyan visor eye, metallic wings, golden bell in beak
  NAAP: {
    palette: {
      w: "#f8fafc", // bright chrome highlight
      s: "#94a3b8", // steel silver
      d: "#475569", // dark iron
      c: "#22d3ee", // glowing cyan visor
      y: "#facc15", // golden bell
      g: "#ca8a04", // bell shade
    },
    grid: [
      "......wwww......",
      "....wwssssww....",
      "...wssssssssw...",
      "..wwssccssssww..",
      ".wssssccssssssw.",
      ".wdddssssssdddw.",
      "..dd.ssddss.dd..",
      "..y..sdddds.....",
      ".yyy.wwssww.ww..",
      ".ygy.wssssw.ss..",
      ".....wssssw.dd..",
      ".....ddssdd.....",
      ".....dd..dd.....",
      ".....ss..ss.....",
      "....yyy..yyy....",
      "................",
    ],
  },

  // PMMA Marines: ocean-blue hood, glowing cyan eyes, pale skin, navy & cyan anchor crop jacket, gold bangles, purple skirt
  PMMA: {
    palette: {
      b: "#1d4ed8", // ocean blue hood
      c: "#38bdf8", // glowing cyan trim & eyes
      n: "#1e1b4b", // deep navy jacket
      s: "#cbd5e1", // pale sea-spirit skin
      y: "#facc15", // gold anchor & bangles
      p: "#6b21a8", // purple skirt
    },
    grid: [
      ".....bbbbbb.....",
      "....bbbbbbbb....",
      "...bbccccccbb...",
      "...bbnssssnbb...",
      "...bbncsscnbb...",
      "...bbnssssnbb...",
      "...bbnnyynnbb...",
      "..bbnncnnncnbb..",
      "..bbnnsnnnnsbb..",
      "..bb.yssssy.bb..",
      "..b..yyssyy..b..",
      ".....pppppp.....",
      "....pppppppp....",
      "....pp....pp....",
      "....bb....bb....",
      "....nn....nn....",
    ],
  },
};

export default function MascotSprite({
  code,
  size = 32,
  hopping = false,
  className = "",
}: {
  code: string;
  size?: number;
  hopping?: boolean;
  className?: string;
}) {
  const upper = code.toUpperCase();
  const art = SPRITES[upper];
  if (!art) return null;

  const moniker = MASCOT_MONIKER[upper] ?? upper;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`${upper} ${moniker} pixel mascot`}
      data-mascot={upper}
      className={
        `pixel-sprite anim-${upper.toLowerCase()}` +
        (hopping ? " hopping" : "") +
        (className ? ` ${className}` : "")
      }
      style={{ width: size, height: size }}
    >
      {art.grid.map((row, y) =>
        row.split("").map((ch, x) => {
          const fill = art.palette[ch];
          if (!fill) return null;
          return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />;
        }),
      )}
    </svg>
  );
}
