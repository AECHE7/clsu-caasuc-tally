/**
 * 20x20 high-detail crisp pixel-art mascot sprites crafted directly from the
 * 12 CAASUC III RCAF 2026 SUC character illustrations (The Blaze).
 * Includes animated pixel FX sparks/flames/auras and signature idle motions.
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
  grid: string[]; // 20 strings of length 20, '.' = transparent
  fx?: { x: number; y: number; color: string }[]; // animated pixel sparks
};

const SPRITES: Record<string, PixelArt> = {
  // CLSU Green Cobras: blue bangs, bright orange headband w/ trailing tie, green warrior, white glowing eyes, forked tongue, wide gold cobra hood cape, orange/blue sash
  CLSU: {
    palette: {
      k: "#0a2e16", // deep outline
      b: "#38bdf8", // blue hair strands
      o: "#f97316", // orange headband & sash
      g: "#4ade80", // cobra green skin
      l: "#86efac", // highlight green
      d: "#16a34a", // shade green
      w: "#ffffff", // glowing white eyes
      p: "#fb7185", // forked tongue
      y: "#eab308", // golden cobra hood cape
      t: "#ca8a04", // hood shade
    },
    grid: [
      "......kbbbbbbk......",
      ".....kboooooobk.....",
      "....kboooooooobko...",
      "....kbggggggggbkoo..",
      "....kbglgggglgbk....",
      "....kbgwggggwgbk....",
      "....kbggggggggbk....",
      "....kbgddppddgbk....",
      "..kkyykdggggdkyykk..",
      ".kyyyytggggggtyyyyk.",
      ".kyyytgglgglggtyyyk.",
      ".kyyytggdggdggtyyyk.",
      "..kyytggggggggtyyk..",
      "...ktygoooooogytk...",
      "....ktoobbbbootk....",
      ".....kooodddook.....",
      ".....kddk..kddk.....",
      ".....kggk..kggk.....",
      "....kdddk..kdddk....",
      "....kkkk....kkkk....",
    ],
    fx: [
      { x: 1, y: 7, color: "#4ade80" },
      { x: 18, y: 6, color: "#facc15" },
      { x: 2, y: 13, color: "#38bdf8" },
    ],
  },

  // NEUST Phoenix: tall blazing yellow-white flame hair, golden skin, pointed ears, glowing white eyes, navy feathered sleeves w/ gold trim, floating golden flame feather
  NEUST: {
    palette: {
      k: "#451a03", // outline
      f: "#fef9c3", // white-hot flame tip
      y: "#facc15", // radiant golden flame/skin
      o: "#f97316", // flame orange
      w: "#ffffff", // glowing white eyes
      n: "#1e3a5f", // navy feathered sleeves
      b: "#0f2544", // deep navy
      g: "#eab308", // gold armor trim
    },
    grid: [
      ".......ffffff.......",
      ".....ffffyyffff.....",
      "....ffyyyyyyyyff....",
      "...ffykyyyyyykyff...",
      "...ffyywyyyywyyff...",
      "...ffyyyyyyyyyyff.f.",
      "....foyyyyyyyyof.fy.",
      ".....koyyyyyyok.fyo.",
      "....knngyyyygnnk.o..",
      "...knnbgyyyyggnnk...",
      "..knnb.yyyyyy.bnnk..",
      "..knb..oyyyyo..bnk..",
      "...k...nggggn...k...",
      "......knnnnnnk......",
      ".....knnbggbnnk.....",
      ".....knnk..knnk.....",
      ".....kbbk..kbbk.....",
      ".....kook..kook.....",
      "....kgggk..kgggk....",
      "....kkkk....kkkk....",
    ],
    fx: [
      { x: 17, y: 4, color: "#fef08a" },
      { x: 18, y: 7, color: "#f97316" },
      { x: 2, y: 5, color: "#facc15" },
    ],
  },

  // PSAU Sinukuan Vanguards: leafy dark-green crown hair, olive-green skin, glowing gold eyes, huge layered cream wings, gold shoulder sash, crimson waist sash
  PSAU: {
    palette: {
      k: "#1a2e05", // dark outline
      h: "#15803d", // leafy hair
      g: "#65a30d", // olive skin
      l: "#84cc16", // highlight olive
      y: "#facc15", // glowing gold eyes & sash
      w: "#fefce8", // cream feather white
      c: "#fde68a", // cream feather shade
      r: "#b91c1c", // crimson waist sash
    },
    grid: [
      "......khhhhhhk......",
      ".....khhhhhhhhk.....",
      "....khhgggggghhk....",
      "....khglgggglghk....",
      "....khgyggggyghk....",
      "....khgggggggghk....",
      "..wwwk.dggggd.kwww..",
      ".wwwwckyyggyykcwwww.",
      "wwwwcckyyggyykccwwww",
      "wwwccckggggggkcccwww",
      "wwcccckglgglgkccccww",
      ".wwccckrrrrrrkcccww.",
      "..wwcckrrrrrrkccww..",
      "...ww..kggggk..ww...",
      ".......kggkgg.......",
      ".......kggkgg.......",
      "......khhkkhhk......",
      "......krrkkrrk......",
      ".....krrrkkrrrk.....",
      ".....kkkk..kkkk.....",
    ],
    fx: [
      { x: 1, y: 6, color: "#fef9c3" },
      { x: 18, y: 6, color: "#facc15" },
    ],
  },

  // BASC Raging Buffalo: green buffalo rocker, wild spiky navy hair, curved white horns, maroon Filipiniana butterfly sleeves, gold bracelets, vintage gold mic
  BASC: {
    palette: {
      k: "#090d16", // outline
      n: "#1e293b", // spiky navy hair
      w: "#f8fafc", // white horns & fangs
      g: "#65a30d", // green skin
      l: "#84cc16", // bright green
      r: "#9f1239", // maroon butterfly sleeves
      y: "#facc15", // gold mic & bracelets
      p: "#f43f5e", // rocking tongue
      o: "#d97706", // striped skirt
    },
    grid: [
      "....nn..nnnn..nn....",
      "...nnnnnnnnnnnnnn...",
      "..wwnnnnnnnnnnnnww..",
      ".kwwknggggggggnkwwk.",
      "..kwwnglgggglgnwwk..",
      "....kngkggggkgnk....",
      "....knggggggggnk....",
      ".kyykngwwppwwgnk....",
      ".kyyykrrggggrrkk....",
      ".kygkrrrggggrrrk....",
      ".kggkrrrggggrrrkgk..",
      "..kykrrrrrrrrrrkyk..",
      ".....koooooooook....",
      ".....koooyyyoook....",
      ".....koookkoook.....",
      ".....kgggk.kggk.....",
      ".....kgggk.kggk.....",
      "....krrrrk.krrrk....",
      "....knnnnk.knnnk....",
      "....kkkkk..kkkkk....",
    ],
    fx: [
      { x: 1, y: 5, color: "#facc15" },
      { x: 3, y: 6, color: "#fef08a" },
      { x: 18, y: 8, color: "#f43f5e" },
    ],
  },

  // TSU Firefox: red bandana w/ fox ears, black bob hair, glowing yellow fox eyes, cream ethnic blouse w/ brown motifs, red sash, twin glowing flame candles
  TSU: {
    palette: {
      k: "#1e1b4b", // dark outline & bob hair
      r: "#dc2626", // red headscarf & sash
      d: "#991b1b", // dark red
      s: "#fdba74", // skin
      y: "#facc15", // glowing yellow eyes & flame
      o: "#f97316", // candle flame glow
      w: "#fef3c7", // cream blouse & candle cup
      b: "#78350f", // ethnic brown trim
    },
    grid: [
      ".....krr....rrk.....",
      "....krrrr..rrrrk....",
      "....krrrrrrrrrrk..y.",
      "...kkrrrrrrrrrrk.oy.",
      "...kksssssssssskkww.",
      "...kkysyssssysykkww.",
      "...kksssssssssskk...",
      "..y..kksssssskk.....",
      ".oy..krwwwwwwrk.....",
      ".ww.kswwbwwbwwsk....",
      ".ww.kwwwbwwbwwwk....",
      "....krrrrrrrrrrk....",
      "....krrddrrddrrk....",
      "....krrrrrrrrrrk....",
      ".....krrrk.krrk.....",
      ".....kdddk.kddk.....",
      ".....ksssk.kssk.....",
      "....krrrrk.krrrk....",
      "....kkkkk..kkkkk....",
      "....................",
    ],
    fx: [
      { x: 18, y: 1, color: "#fef08a" },
      { x: 2, y: 6, color: "#facc15" },
      { x: 16, y: 3, color: "#f97316" },
    ],
  },

  // BPSU Stallions: rugged reddish-brown pompadour & horse tail, nose bandage, charcoal rolled shirt, maroon suspenders, glowing orange fist rune
  BPSU: {
    palette: {
      k: "#111827", // outline & pants
      h: "#9a3412", // reddish-brown hair & tail
      a: "#c2410c", // hair highlight
      s: "#d97757", // tanned skin
      b: "#f59e0b", // nose bandage & gold cuff
      c: "#374151", // charcoal shirt
      r: "#7f1d1d", // maroon suspenders
      f: "#ef4444", // glowing fist rune
    },
    grid: [
      ".....khhhhhhhk......",
      "....khaahhhhhhk.....",
      "....khhssssshhhk....",
      "....khsksbskshhk....",
      "....khssssssshhk....",
      ".....kssssssshk.....",
      "....kccrccccrcckh...",
      "...kcccrccccrccckh..",
      "..kcccrccccccrcckhh.",
      "..kssfccrccccrcckhh.",
      "..kssbfccccccccc.kh.",
      "...kk.kcccccccck.k..",
      "......kkkkkkkkkk....",
      "......kkkk..kkkk....",
      "......kkkk..kkkk....",
      "......kkkk..kkkk....",
      ".....khhhh..hhhhk...",
      ".....khhhh..hhhhk...",
      ".....kkkkk..kkkkk...",
      "....................",
    ],
    fx: [
      { x: 2, y: 8, color: "#f97316" },
      { x: 4, y: 7, color: "#fef08a" },
    ],
  },

  // PRMSU Blue Jaguars: deep indigo muscular warrior, white topknot bun, glowing yellow eyes, gold jaw & arm rings, red wrap, dual horizontal wooden arnis staffs
  PRMSU: {
    palette: {
      k: "#0c1433", // outline
      w: "#f1f5f9", // white topknot
      b: "#1e3a8a", // deep indigo skin
      l: "#3b82f6", // blue highlight
      y: "#facc15", // yellow eyes & gold rings
      r: "#991b1b", // red wrap
      t: "#92400e", // wooden arnis staffs
      m: "#d97706", // staff highlight
    },
    grid: [
      ".......kwwwwk.......",
      "......kwwwwwwk......",
      ".kttttmmmmmmmmttttk.",
      ".....kbbbbbbbbk.....",
      ".....kblbbbblbk.....",
      ".....kbybbbbybk.....",
      ".....kbbbbbbbbk.....",
      ".....kbbyyyybbk.....",
      "....kylbbbbbblyk....",
      "...kyybbbbbbbbyyk...",
      ".kttttmmmmmmmmttttk.",
      ".....krrrrrrrrk.....",
      ".....krrkrrkrrk.....",
      ".....krrrrrrrrk.....",
      ".....kbbbk.kbbk.....",
      ".....kbbbk.kbbk.....",
      ".....klllk.kllk.....",
      "....kttttk.ktttk....",
      "....kkkkk..kkkkk....",
      "....................",
    ],
    fx: [
      { x: 1, y: 1, color: "#60a5fa" },
      { x: 18, y: 9, color: "#facc15" },
    ],
  },

  // PSU Golden Artisans: dark topknot & huge beard, muscular gold-tattooed blacksmith, massive glowing golden forge hammer
  PSU: {
    palette: {
      k: "#1c1917", // outline, topknot & beard
      s: "#d6a374", // skin
      y: "#facc15", // glowing gold hammer & glow
      f: "#fef08a", // bright gold shine
      o: "#ea580c", // glowing orange arm tattoos
      g: "#ca8a04", // gold shade
      r: "#7f1d1d", // maroon belt
    },
    grid: [
      ".......kkkkkk.......",
      ".kffyk.kkkkkk.......",
      ".kyyyk.kssssk.......",
      ".kygyk.kyssyk.......",
      ".kgggk.kkkkkk.......",
      "...gk..kkkkkk.......",
      "...gk.kyykkkkyyk....",
      "...gkyyoossssoyyk...",
      "...gkyyossssssoyk...",
      "....kyyoossssoyyk...",
      ".....kysssssssyk....",
      ".....krrrrrrrrrk....",
      ".....krrgggggrrk....",
      ".....ksssk.ksssk....",
      ".....kgggk.kgggk....",
      ".....ksssk.ksssk....",
      "....kggggk.kggggk...",
      "....kkkkkk.kkkkkk...",
      "....................",
      "....................",
    ],
    fx: [
      { x: 1, y: 0, color: "#fef08a" },
      { x: 5, y: 2, color: "#f97316" },
      { x: 16, y: 7, color: "#facc15" },
    ],
  },

  // ASCOT Dolphins: aqua-teal dolphin spirit, dark bangs, translucent fin ears, glowing yellow eyes, iridescent cape, twin coral-pink folding fans
  ASCOT: {
    palette: {
      k: "#0f172a", // outline & dark bangs
      a: "#2dd4bf", // aqua skin
      t: "#0d9488", // deep teal
      c: "#cffafe", // iridescent cape & fin ear
      y: "#facc15", // glowing yellow eyes
      p: "#fb7185", // coral pink fan
      f: "#fda4af", // fan highlight
    },
    grid: [
      ".....kkkkkkkkkk.....",
      "....kkkkkkkkkkkk.cc.",
      "..ffkkkkkkkkkkkkccc.",
      ".pffkkayaayakkccc...",
      ".ppp.kaaaaaaaakc....",
      "..pp..kaaaaaak......",
      "...p.kcccccccck.....",
      "....kccccaaaccck....",
      "...kcccaaaaaaccck...",
      "...kcc.kaaaak.cck...",
      "..pp...kttttk.......",
      ".ppp...kttttk.......",
      ".ff....kaakak.......",
      ".......kaakak.......",
      ".......kttktt.......",
      "......kttkkttk......",
      "......kkkk.kkkk.....",
      "....................",
      "....................",
      "....................",
    ],
    fx: [
      { x: 1, y: 2, color: "#fda4af" },
      { x: 18, y: 1, color: "#67e8f9" },
      { x: 16, y: 8, color: "#2dd4bf" },
    ],
  },

  // TAU Carabaos: teal-green alchemist, purple wavy hair, huge curved bone horns + center crest, glowing white eyes, tan wrap, glowing blue potion flask
  TAU: {
    palette: {
      k: "#0f2922", // outline
      h: "#e5d5be", // bone horns & crest
      p: "#7e22ce", // purple wavy hair
      g: "#15803d", // teal-green skin
      t: "#0f766e", // shade
      w: "#ffffff", // glowing white eyes & smoke
      o: "#d97706", // tan wrap
      b: "#38bdf8", // glowing blue potion
      c: "#bae6fd", // potion shine
    },
    grid: [
      ".khh.....kh.....hhk.",
      "..khh...khhk...hhk..",
      "...khhh.khhk.hhhk...",
      ".....kppppppppk.....",
      "....kppggggggppk....",
      "....kppwggggwppk....",
      "....kppggggggppk....",
      "..c.kppgppppgppk.w..",
      ".kbbk..kggggk...w...",
      "kbcbbk.koooook.w....",
      "kbbbbk.kgggggk......",
      ".kbbk..kgggggk......",
      ".......koooook......",
      "......koooooook.....",
      "......ktttktttk.....",
      "......kgggkgggk.....",
      ".....kggggkggggk....",
      ".....khhhhkhhhhk....",
      ".....kkkkk.kkkkk....",
      "....................",
    ],
    fx: [
      { x: 2, y: 6, color: "#bae6fd" },
      { x: 17, y: 6, color: "#ffffff" },
      { x: 1, y: 8, color: "#38bdf8" },
    ],
  },

  // NAAP Iron Eagles: sleek chrome-silver mechanical eagle, glowing cyan visor eye, metallic wings, carrying golden bell in beak
  NAAP: {
    palette: {
      k: "#0f172a", // dark outline
      w: "#f8fafc", // chrome shine
      s: "#94a3b8", // steel silver
      d: "#475569", // dark iron
      c: "#22d3ee", // glowing cyan visor
      y: "#facc15", // golden bell
      g: "#ca8a04", // bell shade
    },
    grid: [
      ".......kwwwwk.......",
      ".....kwwsssswwk.....",
      "....kwsssssssswk....",
      "...kwwsscccssswwk...",
      "..kwsssscccssssswk..",
      "..kwddddsssssddddk..",
      "...kddkssdddsskddk..",
      "...kyk.ksddddsk.....",
      "..kyyykwwsssswwkww..",
      "..kygykwsssssswkss..",
      "...kkk.kwsssswkddd..",
      ".......kddssddk.....",
      ".......kddkkddk.....",
      ".......ksskkssk.....",
      "......kyyykkyyyk....",
      "......kgggk.kggk....",
      "......kkkk..kkkk....",
      "....................",
      "....................",
      "....................",
    ],
    fx: [
      { x: 7, y: 2, color: "#67e8f9" },
      { x: 3, y: 11, color: "#facc15" },
      { x: 18, y: 7, color: "#f8fafc" },
    ],
  },

  // PMMA Marines: ocean-blue hooded sea spirit, glowing cyan eyes, navy & cyan anchor crop jacket, gold bangles, purple skirt
  PMMA: {
    palette: {
      k: "#0c1433", // outline
      b: "#1d4ed8", // ocean-blue hood
      c: "#38bdf8", // glowing cyan trim & eyes
      n: "#1e1b4b", // deep navy jacket
      s: "#cbd5e1", // pale sea-spirit skin
      y: "#facc15", // gold anchor & bangles
      p: "#7e22ce", // purple skirt
    },
    grid: [
      "......kbbbbbbk......",
      ".....kbbbbbbbbk.....",
      "....kbbccccccbbk....",
      "....kbbnssssnbbk....",
      "....kbbncsscnbbk....",
      "....kbbnssssnbbk....",
      "....kbbnnyynnbbk....",
      "...kbbnncnnncnbbk...",
      "...kbbnnsnnnnsbbk...",
      "...kbbkyssssykbbk...",
      "...kbbkyyssyykbbk...",
      "....kbkppppppkbk....",
      ".....kppppppppk.....",
      ".....kppkppkppk.....",
      ".....kpppk.kppk.....",
      ".....kbbbk.kbbk.....",
      ".....knnnk.knnk.....",
      ".....kkkk..kkkk.....",
      "....................",
      "....................",
    ],
    fx: [
      { x: 2, y: 6, color: "#38bdf8" },
      { x: 17, y: 7, color: "#facc15" },
      { x: 3, y: 12, color: "#38bdf8" },
    ],
  },
};

export default function MascotSprite({
  code,
  size = 34,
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
      viewBox="0 0 20 20"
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
      {art.fx && (
        <g className="pixel-fx">
          {art.fx.map((pt, i) => (
            <rect key={`fx-${i}`} x={pt.x} y={pt.y} width={1} height={1} fill={pt.color} />
          ))}
        </g>
      )}
    </svg>
  );
}
