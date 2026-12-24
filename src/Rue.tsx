import type { Categorie } from './tools/type'

const INK = 'var(--trait)'

function Fenetres({ x, y, cols, rangs, l = 14, h = 20, dx = 26, dy = 34, graine = 0 }: {
  x: number; y: number; cols: number; rangs: number; l?: number; h?: number; dx?: number; dy?: number; graine?: number
}) {
  return (
    <>
      {Array.from({ length: cols * rangs }, (_, i) => {
        const allumee = (i * 7 + graine) % 5 < 2
        return (
          <rect
            key={i} x={x + (i % cols) * dx} y={y + Math.floor(i / cols) * dy} width={l} height={h} rx="1.5"
            className={allumee ? 'fenetre allumee' : 'fenetre'} style={{ animationDelay: `${((i * 37 + graine * 11) % 23) / 5}s` }}
          />
        )
      })}
    </>
  )
}

const Arbre = ({ x, r = 20 }: { x: number; r?: number }) => (
  <g>
    <rect x={x - 2} y={250 - r} width="4" height={r + 10} fill={INK} />
    <circle cx={x} cy={236 - r} r={r} className="feuille" />
    <path d={`M${x} ${236 - 2 * r}a${r} ${r} 0 0 1 0 ${2 * r}a${r * 1.4} ${r * 1.4} 0 0 0 0 ${-2 * r}`} className="feuille-ombre" />
  </g>
)

function Maison({ panneau = true }: { panneau?: boolean }) {
  return (
    <>
        <rect x="462" y="120" width="13" height="34" fill={INK} />
        <rect x="412" y="166" width="86" height="82" className="b-vendeur" />
        <rect x="478" y="166" width="20" height="82" className="ombre" />
        <path d="M402 170l53-46 53 46z" fill={INK} />
        <Fenetres x={422} y={178} cols={2} rangs={1} l={18} h={20} dx={42} graine={2} />
        <rect x="446" y="210" width="18" height="38" rx="2" fill={INK} /><circle cx="460" cy="230" r="1.6" className="b-activite" />
        {panneau && (
          <>
          <path d="M394 248v-46h2.500" stroke={INK} strokeWidth="3" fill="none" />
          <g className="panneau"><rect x="378" y="196" width="36" height="22" rx="2" className="b-panneau" /><text x="396" y="205.500" textAnchor="middle">À</text><text x="396" y="214" textAnchor="middle">VENDRE</text></g>
          </>
        )}
    </>
  )
}

/** La maison seule, pour la présentation au client. */
export const MaisonAVendre = ({ panneau }: { panneau: boolean }) => (
  <svg className="maison" viewBox="352 106 178 142" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><Maison panneau={panneau} /></svg>
)

/** Silhouettes de la ville, de part et d'autre de la rue. */
const FOND = [-20, 40, 104, 160, 214, 280, 330, 392, 450, 508, 566, 630, 690, 742, 806, 868, 920, 980, 1040, 1104, 1160]

/** La rue de l'accueil : chaque bâtiment mène à une famille de calculettes. */
export function Rue({ onChoix }: { onChoix: (c: Categorie) => void }) {
  return (
    <svg className="rue" viewBox="0 0 1200 262" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="722" cy="52" r="24" className="astre" />
      <g className="nuages">
        <path d="M470 62h64a13 13 0 0 0 0-26 9 9 0 0 0-8 3 20 20 0 0 0-37-2 14 14 0 0 0-19 25z" />
        <path d="M980 92h74a15 15 0 0 0 0-30 10 10 0 0 0-9 4 23 23 0 0 0-43-3 16 16 0 0 0-22 29z" />
        <path d="M130 80h74a15 15 0 0 0 0-30 10 10 0 0 0-9 4 23 23 0 0 0-43-3 16 16 0 0 0-22 29z" />
      </g>
      <g className="lointain">
        {FOND.map((x, i) => {
          const h = 70 + ((i * 53) % 74)
          return i % 3 === 0
            ? <path key={x} d={`M${x} 250V${250 - h}l28 -22 28 22V250z`} />
            : <rect key={x} x={x} y={250 - h} width={i % 2 ? 54 : 62} height={h} />
        })}
      </g>
      <rect y="246" width="1200" height="44" className="trottoir" />
      <Arbre x={350} r={24} /><Arbre x={300} r={17} /><Arbre x={842} r={15} /><Arbre x={962} r={22} />
      <Arbre x={150} r={26} /><Arbre x={1070} r={26} /><Arbre x={40} r={20} /><Arbre x={1160} r={18} />

      {/* Vendeurs : la maison à vendre */}
      <g className="batiment" onClick={() => onChoix('vendeur')} style={{ animationDelay: '.05s' }}>
        <Maison />
      </g>

      {/* Acheteurs : l'immeuble haussmannien */}
      <g className="batiment" onClick={() => onChoix('acheteur')} style={{ animationDelay: '.13s' }}>
        <rect x="528" y="52" width="10" height="20" fill={INK} /><rect x="580" y="52" width="10" height="20" fill={INK} />
        <path d="M514 96q2-28 14-30h64q12 2 14 30z" fill={INK} />
        <Fenetres x={528} y={76} cols={3} rangs={1} l={12} h={16} graine={1} />
        <rect x="514" y="96" width="92" height="152" className="b-acheteur" />
        <rect x="584" y="96" width="22" height="152" className="ombre" />
        <Fenetres x={526} y={106} cols={3} rangs={3} l={14} h={24} dx={27} dy={36} graine={3} />
        {[131, 167, 203].map((y) => <path key={y} d={`M520 ${y}h80M524 ${y - 6}v6M532 ${y - 6}v6M540 ${y - 6}v6M552 ${y - 6}v6M560 ${y - 6}v6M568 ${y - 6}v6M580 ${y - 6}v6M588 ${y - 6}v6M596 ${y - 6}v6M520 ${y - 6}h80`} stroke={INK} strokeWidth="1.300" />)}
        <path d="M549 248v-24a11 11 0 0 1 22 0v24z" fill={INK} />
      </g>

      {/* Investisseurs : la résidence à balcons */}
      <g className="batiment" onClick={() => onChoix('investisseur')} style={{ animationDelay: '.21s' }}>
        <rect x="622" y="112" width="88" height="136" className="b-investisseur" />
        <rect x="690" y="112" width="20" height="136" className="ombre" />
        <rect x="617" y="106" width="98" height="8" fill={INK} />
        <path d="M640 106v-20M632 92h16M635 86h10" stroke={INK} strokeWidth="2.200" />
        <Fenetres x={632} y={122} cols={2} rangs={3} l={28} h={20} dx={40} dy={33} graine={6} />
        {[139, 172, 205].map((y) => <g key={y}><rect x="627" y={y} width="38" height="8" className="balcon" /><rect x="667" y={y} width="38" height="8" className="balcon" /></g>)}
        <rect x="654" y="222" width="24" height="26" fill={INK} />
      </g>

      {/* Mon activité : l'agence */}
      <g className="batiment" onClick={() => onChoix('activite')} style={{ animationDelay: '.29s' }}>
        <rect x="726" y="158" width="92" height="90" className="b-activite" />
        <rect x="800" y="158" width="18" height="90" className="ombre" />
        <rect x="721" y="152" width="102" height="8" fill={INK} />
        <text x="763" y="177" textAnchor="middle" className="enseigne">AGENCE</text>
        <path d="M724 184h96l5 16h-106z" fill={INK} />
        {[0, 1, 2].map((i) => <path key={i} d={`M${741 + i * 32} 184h16l1.600 16h-17z`} className="store" />)}
        <rect x="734" y="206" width="44" height="30" className="fenetre allumee" />
        {[0, 1, 2].map((i) => <rect key={i} x={738 + i * 13} y="211" width="10" height="13" className={['b-vendeur', 'b-acheteur', 'b-investisseur'][i]} />)}
        <rect x="786" y="206" width="18" height="42" fill={INK} />
      </g>

      {/* Cas particuliers : la maison de famille */}
      <g className="batiment" onClick={() => onChoix('particulier')} style={{ animationDelay: '.37s' }}>
        <rect x="912" y="128" width="12" height="30" fill={INK} />
        <rect x="860" y="172" width="78" height="76" className="b-particulier" />
        <rect x="920" y="172" width="18" height="76" className="ombre" />
        <path d="M850 176l22-36h54l22 36z" fill={INK} />
        <path d="M886 158a13 13 0 0 1 26 0v4h-26z" className="fenetre allumee" />
        <Fenetres x={868} y={182} cols={2} rangs={1} l={16} h={20} dx={44} graine={4} />
        <path d="M889 248v-28a10 10 0 0 1 20 0v28z" fill={INK} />
        <circle cx="905" cy="234" r="1.600" className="b-activite" />
      </g>
    </svg>
  )
}
