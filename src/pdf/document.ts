import { jsPDF } from 'jspdf'
import { COULEURS, type Profil } from '../donnees'
import { eur } from '../format'
import { nomSigne, type Contenu } from './contenu'
import titreTtf from './polices/Gabarito-SemiBold.ttf?inline'
import texteTtf from './polices/Figtree-Regular.ttf?inline'
import grasTtf from './polices/Figtree-SemiBold.ttf?inline'

const L = 595.28
const H = 841.89
const MARGE = 42
const LARGEUR = L - 2 * MARGE
/** Rien ne descend plus bas : le pied de page commence ici. */
const BAS = H - 66
const ENCRE = '#15161a'
const DOUX = '#595b62'
const CARTE = '#f3f3f1'
const TRAIT = '#dededa'
const PARTS = ['#1b1d2a', '#8d9099', '#c3c5cc', '#dededa']

type Police = 'Titre' | 'Texte' | 'Gras'

/** Met le contenu en page, au format A4. */
export function creerPdf(c: Contenu, profil: Profil): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  for (const [nom, url] of [['Titre', titreTtf], ['Texte', texteTtf], ['Gras', grasTtf]] as const) {
    doc.addFileToVFS(`${nom}.ttf`, url.slice(url.indexOf(',') + 1))
    doc.addFont(`${nom}.ttf`, nom, 'normal')
  }
  doc.setProperties({ title: c.titre, author: profil.nom, creator: 'Calculette Immo' })
  doc.setLanguage('fr')
  let y = MARGE

  const style = (police: Police, taille: number, couleur = ENCRE) => {
    doc.setFont(police, 'normal')
    doc.setFontSize(taille)
    doc.setTextColor(couleur)
  }
  // L'espace fine insécable manque dans ces polices.
  const net = (s: string) => s.replace(/\u202f/g, '\u00a0')
  const lignes = (s: string, largeur: number): string[] => doc.splitTextToSize(net(s), largeur)
  /** Écrit un paragraphe et renvoie sa hauteur. */
  const para = (s: string, x: number, haut: number, largeur: number, taille: number, inter = 1.45) => {
    const l = lignes(s, largeur)
    l.forEach((t, i) => doc.text(t, x, haut + taille * 0.95 + i * taille * inter))
    return l.length * taille * inter
  }
  /** Réduit la taille jusqu'à ce que le texte tienne sur une ligne. */
  const ajuster = (s: string, taille: number, largeur: number) => {
    doc.setFontSize(taille)
    const l = doc.getTextWidth(net(s))
    if (l > largeur) doc.setFontSize((taille * largeur) / l)
  }
  const place = (hauteur: number) => {
    if (y + hauteur <= BAS) return
    doc.addPage()
    entete()
  }

  function entete() {
    y = MARGE
    if (profil.logo) {
      const { width, height } = doc.getImageProperties(profil.logo)
      const k = Math.min(140 / width, 46 / height)
      doc.addImage(profil.logo, 'PNG', MARGE, y, width * k, height * k)
    }
    const coord = [profil.telephone, profil.email].filter(Boolean).join(' · ')
    let h = y
    if (profil.nom) {
      style('Titre', 13)
      doc.text(net(nomSigne(profil)), L - MARGE, h + 12, { align: 'right' })
      h += 17
    }
    style('Texte', 10, DOUX)
    for (const t of ['Mandataire immobilier, agent commercial', coord].filter(Boolean)) {
      doc.text(net(t), L - MARGE, h + 9, { align: 'right' })
      h += 14
    }
    y += 66
  }

  function maison(x: number, sol: number, k: number, mur: string) {
    const r = (a: number, b: number, l: number, h: number, coul: string) => {
      doc.setFillColor(coul)
      doc.rect(x + a * k, sol - (130 - b) * k, l * k, h * k, 'F')
    }
    r(60, 2, 13, 34, '#1b1d2a')
    r(10, 48, 86, 82, mur)
    r(76, 48, 20, 82, '#d9dadd')
    doc.setFillColor('#1b1d2a')
    doc.triangle(x, sol - 78 * k, x + 53 * k, sol - 124 * k, x + 106 * k, sol - 78 * k, 'F')
    r(20, 60, 18, 20, '#cfe9fb')
    r(62, 60, 14, 20, '#cfe9fb')
    r(44, 92, 18, 38, '#1b1d2a')
  }

  const ligne = (nom: string, valeur: string, fort: boolean) => {
    style(fort ? 'Gras' : 'Texte', 11.5)
    const l = lignes(nom, LARGEUR - 150)
    const h = l.length * 15 + 9
    place(h)
    style(fort ? 'Gras' : 'Texte', 11.5)
    l.forEach((t, i) => doc.text(t, MARGE, y + 16 + i * 15))
    style('Titre', 12.5)
    doc.text(net(valeur), L - MARGE, y + 16, { align: 'right' })
    y += h
    doc.setDrawColor(TRAIT)
    doc.setLineWidth(0.75)
    doc.line(MARGE, y, L - MARGE, y)
  }
  const titre2 = (s: string, suite: number) => {
    place(suite + 34)
    y += 20
    style('Titre', 18)
    doc.text(net(s), MARGE, y + 12)
    y += 22
  }

  entete()
  style('Titre', 32)
  ajuster(c.titre, 32, LARGEUR)
  doc.text(net(c.titre), MARGE, y + 24)
  y += 38
  style('Gras', 12)
  y += para(c.pour, MARGE, y, LARGEUR, 12)
  if (c.mot) {
    style('Texte', 12)
    y += 2
    // Un mot très long continue sur la page suivante plutôt que de déborder.
    for (const t of lignes(c.mot, LARGEUR)) {
      place(18)
      style('Texte', 12)
      doc.text(t, MARGE, y + 11)
      y += 17.4
    }
  }

  if (c.vedette) {
    const fond = COULEURS[profil.couleur]
    const texte = profil.couleur === 'nuit' ? '#ffffff' : ENCRE
    place(156)
    y += 16
    doc.setFillColor(fond)
    doc.roundedRect(MARGE, y, LARGEUR, 130, 20, 20, 'F')
    maison(L - MARGE - 132, y + 130, 0.92, '#ffffff')
    const l = LARGEUR - 172
    style('Gras', 13, texte)
    doc.text(net(c.vedette.titre), MARGE + 22, y + 33)
    style('Titre', 52, texte)
    ajuster(c.vedette.valeur, 52, l)
    doc.text(net(c.vedette.valeur), MARGE + 21, y + 80)
    style('Texte', 11.5, texte)
    para(c.vedette.suite, MARGE + 22, y + 92, l, 11.5, 1.25)
    y += 130
  }

  if (c.repartition) {
    const { titre, parts, total, nomTotal } = c.repartition
    titre2(titre, 24 + (parts.length + 1) * 25)
    let x = MARGE
    let gris = 0
    const vous = profil.couleur === 'nuit' ? '#f47230' : COULEURS[profil.couleur]
    for (const p of parts) {
      const w = (p.valeur / total) * LARGEUR
      const couleur = p.pourVous ? vous : PARTS[Math.min(gris++, PARTS.length - 1)]
      doc.setFillColor(couleur)
      doc.rect(x, y, Math.max(0.8, w - 1.5), 18, 'F')
      x += w
    }
    y += 24
    ligne(nomTotal, eur(total), true)
    for (const p of parts) ligne(p.nom, eur(p.valeur), !!p.pourVous)
  }

  for (const b of c.blocs) {
    titre2(b.titre, 118)
    style('Texte', 11.5, DOUX)
    doc.text(net(b.label), MARGE, y + 10)
    style('Titre', 28)
    ajuster(b.valeur, 28, LARGEUR)
    doc.text(net(b.valeur), MARGE, y + 38)
    y += 46
    style('Texte', 11.5)
    y += para(b.phrase, MARGE, y, LARGEUR, 11.5) + 8
    const w = (LARGEUR - (b.faits.length - 1) * 9) / b.faits.length
    style('Texte', 10)
    const noms = b.faits.map((f) => lignes(f.nom, w - 22))
    const h = Math.max(...noms.map((n) => n.length)) * 13 + 34
    place(h)
    b.faits.forEach((f, i) => {
      const x = MARGE + i * (w + 9)
      doc.setFillColor(CARTE)
      doc.roundedRect(x, y, w, h, 12, 12, 'F')
      style('Texte', 10, DOUX)
      noms[i].forEach((t, k) => doc.text(t, x + 11, y + 17 + k * 13))
      style('Titre', 14)
      ajuster(f.valeur, 14, w - 22)
      doc.text(net(f.valeur), x + 11, y + h - 11)
    })
    y += h + 7
    style('Texte', 9, DOUX)
    for (const t of lignes(b.note, LARGEUR)) {
      place(13)
      style('Texte', 9, DOUX)
      doc.text(t, MARGE, y + 9)
      y += 12.5
    }
  }

  if (c.indique.length) {
    doc.addPage()
    entete()
    style('Titre', 26)
    doc.text("D'où viennent ces chiffres", MARGE, y + 18)
    y += 26
    titre2('Ce qui a été retenu', 60)
    for (const i of c.indique) ligne(i.hypothese ? `${i.nom} (hypothèse)` : i.nom, i.valeur, false)
  }
  if (c.regles.length) {
    titre2('Les règles appliquées', 90)
    for (const r of c.regles) {
      style('Texte', 10)
      const l = lignes(r.regle, LARGEUR)
      const h = 18 + l.length * 13.5 + 13 + 12
      place(h)
      style('Gras', 11.5)
      doc.text(net(r.titre), MARGE, y + 14)
      style('Texte', 10)
      l.forEach((t, i) => doc.text(t, MARGE, y + 30 + i * 13.5))
      style('Texte', 9, DOUX)
      doc.text(net(`Source : ${r.source}`), MARGE, y + 30 + l.length * 13.5)
      y += h
    }
  }

  const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    doc.setDrawColor(TRAIT)
    doc.setLineWidth(0.75)
    doc.line(MARGE, H - 54, L - MARGE, H - 54)
    style('Texte', 9, DOUX)
    doc.text(net(c.mention), MARGE, H - 40)
    // Une mention longue se resserre plutôt que de sortir de la page.
    for (const [texte, bas] of [[c.signature, 27], [c.agence, 14]] as const) {
      ajuster(texte, 9, LARGEUR)
      if (texte) doc.text(net(texte), MARGE, H - bas)
    }
    style('Texte', 9, DOUX)
    doc.text(`${i} / ${n}`, L - MARGE, H - 40, { align: 'right' })
  }
  return doc
}
