/**
 * Cablage de l'interface des silos (SPEC §8.1).
 *
 * Ce module ne calcule RIEN : il lit les champs, appelle `donneesDepuisModele`
 * puis `calculer`, et confie a `form`, `vue` et `dessins` (tous purs) la
 * lecture de la saisie, la mise en forme et les dessins.
 *
 * Recalcul en continu : chaque frappe relance le calcul, sans bouton. Une
 * saisie refusee ou une erreur du noyau s'affiche dans la zone d'erreur et
 * laisse les resultats effaces : un resultat perime ne doit jamais rester a
 * l'ecran sous une saisie qui ne le produit plus.
 */

import {
  avertissementAnnexeLu,
  brancherFeuilles,
  definirLangue,
  echapper,
  langueDuDocument,
  lireAnnexe,
  lireNombre,
  noteDeCalculHtml, telechargerNotePdf,
  notationHtml,
  optionsAnnexe,
  ouvrirOuTelecharger,
  svgAutonome,
  telecharger,
  type AnnexeNationale,
  type BarreFeuilles,
  type Json,
} from 'aedificium-ui';
import {
  calculer,
  cartePressions,
  type CarteCas,
  type IdCas,
  type OptionsCarte,
  type ProfilSilos,
  type ResultatSilo,
} from '../../src/index';
import { coefsDeLAnnexe, profilDeCalcul, profilDeLAnnexe } from './annexe';
import {
  champsDepuisModele,
  champsDesCoefs,
  champsDuMateriau,
  donneesDepuisModele,
  modeleDepuisChamps,
  modeleParDefaut,
  type ModeleSaisie,
} from './form';
import {
  blocsSynthese,
  lignesCas,
  lignesPointsOuverts,
  identifiantsDeCas,
  messageDErreur,
  rendreBlocs,
  rendreTableau,
} from './vue';
import {
  dessinDeveloppe,
  dessinElevation,
  dessinPlan,
  dessinProfils,
  dessinTremie,
} from './dessins';
import {
  STYLES_DESSIN,
  csvBandes,
  csvCarte,
  csvLocalisee,
  csvProfils,
  csvSynthese,
  csvTremie,
  jsonResultat,
} from './export';
import { TYPE_XLSX, classeurDuCalcul, fichierExcel } from './excel';
import { noteDuCalcul } from './note';
import { textes } from './textes';
import './style.css';
import { brancherAides, brancherColonnes, langueCourante } from 'aedificium-ui';
import { aide } from './aides';

definirLangue(langueDuDocument(document));

/**
 * Profil de calcul courant : celui de l'annexe choisie, coefficients saisis
 * compris (`profilDeCalcul`). Il est mis a jour a chaque saisie valide, avant le calcul.
 */
let PROFIL: ProfilSilos = profilDeLAnnexe('recommande');
/** Annexe de la saisie courante, pour la note et le bandeau. */
let annexeCourante: AnnexeNationale = 'recommande';

/** Identifiants de tous les cas du resultat, dans son ordre. */
function idsCas(r: ResultatSilo): IdCas[] {
  return r.cas.map((c) => c.id);
}

/** Identifiants des cas de paroi : tous sauf les cas de fond. */
function idsParoi(r: ResultatSilo): IdCas[] {
  return idsCas(r).filter((id) => id !== 'FOND_REMP' && id !== 'FOND_VID');
}

/** Pas angulaires offerts par la carte, en degres (diviseurs de 360). */
const PAS_CARTE: readonly number[] = [5, 10, 15, 30];

type Grandeur = 'p_h' | 'p_w' | 'p_v' | 'n_zSk';
const GRANDEURS: readonly Grandeur[] = ['p_h', 'p_w', 'p_v', 'n_zSk'];

/** Element attendu de la page ; son absence est une erreur de developpement. */
function exige<T extends Element>(selecteur: string): T {
  const trouve = document.querySelector(selecteur);
  if (trouve === null) throw new Error(textes().messages.elementAbsent(selecteur));
  return trouve as T;
}

const formulaire = document.querySelector<HTMLFormElement>('#formulaire');

// Infobulles d'aide des champs (aedificium-ui) : survol du libelle, focus au clavier, toucher.
// Delegation sur la racine : les listes regenerees gardent leur aide.
if (formulaire !== null) brancherAides(formulaire, aide);

/** Les champs de saisie de la page (aucun sur la version anglaise du lot 7). */
function champs(): (HTMLInputElement | HTMLSelectElement)[] {
  return formulaire === null ? [] : Array.from(formulaire.querySelectorAll('[data-champ]'));
}

/** Valeur d'un champ : `oui` ou `non` pour une case, sa valeur sinon. */
function valeursDesChamps(): Record<string, string> {
  const valeurs: Record<string, string> = {};
  for (const el of champs()) {
    const nom = el.getAttribute('data-champ');
    if (nom === null) continue;
    valeurs[nom] =
      el instanceof HTMLInputElement && el.type === 'checkbox' ? (el.checked ? 'oui' : 'non') : el.value;
  }
  return valeurs;
}

/** Ecrit un modele complet dans les champs, sans perdre les valeurs masquees. */
function ecrireModele(modele: ModeleSaisie): void {
  const valeurs = champsDepuisModele(modele);
  for (const el of champs()) {
    const nom = el.getAttribute('data-champ');
    if (nom === null || valeurs[nom] === undefined) continue;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = valeurs[nom] === 'oui';
    else el.value = valeurs[nom];
  }
}

/** Masque les champs qui ne s'appliquent pas a la forme ou au fond. */
function ajusterGroupes(forme: string, fond: string): void {
  const visibilites: Record<string, boolean> = {
    circulaire: forme === 'circulaire',
    rectangulaire: forme === 'rectangulaire',
    tremie: fond !== 'plat',
  };
  for (const [nom, visible] of Object.entries(visibilites)) {
    const groupe = document.querySelector<HTMLElement>(`[data-groupe="${nom}"]`);
    if (groupe !== null) groupe.hidden = !visible;
  }
}

/**
 * Choix lus dans les commandes de la carte : cas, pas angulaire et position
 * z_p. La position n'est transmise que si le champ est actif (classe 3).
 */
function choixCarte(r: ResultatSilo): { cas: IdCas; pas: number; z_p: number | null } {
  const casEl = exige<HTMLSelectElement>('[data-role="carte-cas"]');
  const pasEl = exige<HTMLSelectElement>('[data-role="carte-pas"]');
  const zpEl = exige<HTMLInputElement>('[data-role="carte-zp"]');
  const disponibles = idsParoi(r) as readonly string[];
  const cas = disponibles.includes(casEl.value) ? (casEl.value as IdCas) : 'REMP';
  const pas = PAS_CARTE.includes(Number(pasEl.value)) ? Number(pasEl.value) : 10;
  return { cas, pas, z_p: zpEl.disabled ? null : lireNombre(zpEl.value) };
}

/** Choix lus dans les commandes de dessin, avec leurs valeurs par defaut. */
function choixAffichage(r: ResultatSilo): { cas: IdCas; grandeur: Grandeur } {
  const cas = exige<HTMLSelectElement>('[data-role="cas-elevation"]').value;
  const grandeur = exige<HTMLSelectElement>('[data-role="grandeur-profils"]').value;
  return {
    cas: (idsCas(r) as readonly string[]).includes(cas) ? (cas as IdCas) : 'REMP',
    grandeur: (GRANDEURS as readonly string[]).includes(grandeur) ? (grandeur as Grandeur) : 'p_h',
  };
}

/** Options d'un selecteur, sans perdre la valeur choisie quand elle demeure offerte. */
function poserOptions(el: HTMLSelectElement, html: string): void {
  const avant = el.value;
  if (el.innerHTML !== html) {
    el.innerHTML = html;
    el.value = avant;
  }
  if (el.value === '' && el.options.length > 0) el.value = el.options[0].value;
}

/** Options des selecteurs de dessin : identifiants du resultat et libelles de textes.ts. */
function initialiserCommandes(r: ResultatSilo): void {
  poserOptions(
    exige<HTMLSelectElement>('[data-role="cas-elevation"]'),
    idsCas(r).map((id) => `<option value="${id}">${echapper(textes().cas.libelles[id])}</option>`).join('')
  );
  poserOptions(
    exige<HTMLSelectElement>('[data-role="grandeur-profils"]'),
    GRANDEURS.map(
      (g) => `<option value="${g}">${echapper(textes().interface.grandeurs[g])}</option>`
    ).join('')
  );
  poserOptions(
    exige<HTMLSelectElement>('[data-role="carte-cas"]'),
    idsParoi(r).map((id) => `<option value="${id}">${echapper(textes().cas.libelles[id])}</option>`).join('')
  );
}

// La barre des feuilles est branchee sur les deux pages, qui portent le meme
// formulaire et le meme script.
let barre: BarreFeuilles | null = null;
let resultat: ResultatSilo | null = null;

/** Options de la carte courante, pour l'export : pas et position acceptee. */
let optionsCarte: OptionsCarte = { pasTheta: 10 };

/** Elements de resultat de la page francaise. */
interface Zones {
  synthese: HTMLElement;
  cas: HTMLElement;
  pointsOuverts: HTMLElement;
  elevation: HTMLElement;
  profils: HTMLElement;
  plan: HTMLElement;
  tremie: HTMLElement;
  developpe: HTMLElement;
  erreur: HTMLElement;
}

let zones: Zones | null = null;
let rafraichir: () => void = () => {};

/** Affiche une erreur et efface les resultats, qui ne sont plus a jour. */
function afficherErreur(message: string): void {
  resultat = null;
  for (const nom of Object.keys(dessinsCourants) as NomDessin[]) delete dessinsCourants[nom];
  if (zones === null) return;
  zones.erreur.innerHTML = notationHtml(message);
  zones.erreur.hidden = false;
  for (const zone of [
    zones.synthese,
    zones.cas,
    zones.pointsOuverts,
    zones.elevation,
    zones.profils,
    zones.plan,
    zones.tremie,
    zones.developpe,
  ]) {
    zone.innerHTML = '';
  }
}

/** Nom court d'un dessin exportable. */
type NomDessin = 'elevation' | 'profils' | 'plan' | 'tremie' | 'carte';

/** Les SVG du dernier rendu, pour les boutons d'export des dessins. */
const dessinsCourants: Partial<Record<NomDessin, string>> = {};

/** Sous chaque dessin, les boutons SVG et PNG autonomes. */
function boutonsDessin(nom: NomDessin): string {
  const t = textes().exports;
  return `<div class="boutons-dessin"><button type="button" data-action="exporter-dessin" data-dessin="${nom}" data-format="svg">${echapper(
    t.svg
  )}</button><button type="button" data-action="exporter-dessin" data-dessin="${nom}" data-format="png">${echapper(
    t.png
  )}</button></div>`;
}

/** Pose un dessin et ses boutons ; un dessin absent efface la zone. */
function poserDessin(zone: HTMLElement, nom: NomDessin, svg: string | null): void {
  if (svg === null) {
    delete dessinsCourants[nom];
    zone.innerHTML = '';
    return;
  }
  dessinsCourants[nom] = svg;
  zone.innerHTML = svg + boutonsDessin(nom);
}

/** Redessine les dessins pour le resultat courant, carte comprise. */
function redessiner(): void {
  if (resultat === null || zones === null) return;
  const r = resultat;
  initialiserCommandes(r);
  const { cas, grandeur } = choixAffichage(r);
  const avecBandes = exige<HTMLInputElement>('[data-role="bandes-elevation"]').checked;
  poserDessin(zones.elevation, 'elevation', dessinElevation(r, cas, avecBandes));
  poserDessin(zones.profils, 'profils', dessinProfils(r, grandeur, idsParoi(r)));
  poserDessin(zones.plan, 'plan', dessinPlan(r));
  poserDessin(zones.tremie, 'tremie', dessinTremie(r));

  // Carte p(z, θ) : le champ de position n'est actif que si la norme laisse
  // la zone a toute hauteur (classe 3). Une position refusee s'affiche dans
  // la zone du dessin, sans effacer les autres resultats.
  const choix = choixCarte(r);
  const zpEl = exige<HTMLInputElement>('[data-role="carte-zp"]');
  try {
    let carte = cartePressions(r, PROFIL, choix.cas, { pasTheta: choix.pas });
    if (carte.z_pChoisi && choix.z_p !== null) {
      carte = cartePressions(r, PROFIL, choix.cas, { pasTheta: choix.pas, z_p: choix.z_p });
    }
    zpEl.disabled = !carte.z_pChoisi;
    optionsCarte =
      carte.z_pChoisi && choix.z_p !== null
        ? { pasTheta: choix.pas, z_p: choix.z_p }
        : { pasTheta: choix.pas };
    poserDessin(zones.developpe, 'carte', dessinDeveloppe(carte));
  } catch (e) {
    delete dessinsCourants.carte;
    zpEl.disabled = false;
    optionsCarte = { pasTheta: choix.pas };
    zones.developpe.innerHTML = `<p class="erreur">${notationHtml(messageDErreur(e))}</p>`;
  }
}

/** Peint un resultat complet : synthese, cas, points ouverts et dessins. */
function peindre(r: ResultatSilo): void {
  if (zones === null) return;
  zones.erreur.hidden = true;
  zones.erreur.textContent = '';
  zones.synthese.innerHTML = rendreBlocs(blocsSynthese(r));
  zones.cas.innerHTML = rendreTableau(lignesCas(r), textes().interface.entetesCas);
  zones.pointsOuverts.innerHTML = rendreTableau(
    lignesPointsOuverts(r),
    textes().interface.entetesPointsOuverts
  );
  redessiner();
}

if (formulaire !== null) {
  zones = {
    synthese: exige<HTMLElement>('[data-role="synthese"]'),
    cas: exige<HTMLElement>('[data-role="cas"]'),
    pointsOuverts: exige<HTMLElement>('[data-role="points-ouverts"]'),
    elevation: exige<HTMLElement>('[data-role="elevation"]'),
    profils: exige<HTMLElement>('[data-role="profils"]'),
    plan: exige<HTMLElement>('[data-role="plan"]'),
    tremie: exige<HTMLElement>('[data-role="tremie"]'),
    developpe: exige<HTMLElement>('[data-role="developpe"]'),
    erreur: exige<HTMLElement>('[data-role="erreur"]'),
  };

  // Bandeau de l'annexe luxembourgeoise : ecrit par `rafraichir`, cache sinon.
  const bandeauAnnexe = exige<HTMLElement>('[data-role="bandeau-annexe"]');

  rafraichir = (): void => {
    barre?.signaler();
    const valeurs = valeursDesChamps();

    // Le bandeau de l'annexe suit le choix brut, meme quand une saisie est refusee.
    const avertissement = lireAnnexe(valeurs.annexe) === 'lu' ? avertissementAnnexeLu() : '';
    bandeauAnnexe.textContent = avertissement;
    bandeauAnnexe.hidden = avertissement === '';

    const lecture = modeleDepuisChamps(valeurs);

    // Les groupes suivent la saisie brute, meme quand un nombre est encore
    // illisible : un champ masque ne doit pas rester affiche par accident.
    if (!lecture.ok) {
      ajusterGroupes(valeurs.forme ?? 'rectangulaire', valeurs.fond ?? 'plat');
      afficherErreur(lecture.message);
      return;
    }

    const modele = lecture.modele;
    ajusterGroupes(modele.forme, modele.fond);
    let r: ResultatSilo;
    try {
      PROFIL = profilDeCalcul(modele.annexe, modele.coefs);
      annexeCourante = modele.annexe;
      r = calculer(donneesDepuisModele(modele), PROFIL);
    } catch (e) {
      afficherErreur(messageDErreur(e));
      return;
    }
    resultat = r;
    peindre(r);
  };

  const choixAnnexe = exige<HTMLSelectElement>('[data-champ="annexe"]');
  choixAnnexe.innerHTML = optionsAnnexe('recommande');
  ecrireModele(modeleParDefaut());
  // Changer d'annexe repremplit les coefficients ; chacun reste modifiable ensuite.
  choixAnnexe.addEventListener('change', () => {
    const coefs = champsDesCoefs(coefsDeLAnnexe(lireAnnexe(choixAnnexe.value)));
    for (const [cle, valeur] of Object.entries(coefs)) {
      exige<HTMLInputElement>(`[data-champ="${cle}"]`).value = valeur;
    }
  });
  // Les valeurs du materiau restent visibles : choisir un materiau de la
  // bibliotheque les remplit, modifier l'une d'elles passe en materiau saisi.
  const choixMateriau = exige<HTMLSelectElement>('[data-champ="materiau"]');
  choixMateriau.addEventListener('change', () => {
    const id = choixMateriau.value;
    if (id !== 'sable' && id !== 'defaut') return;
    const valeurs = champsDuMateriau(id);
    for (const [cle, valeur] of Object.entries(valeurs)) {
      exige<HTMLInputElement>(`[data-champ="${cle}"]`).value = valeur;
    }
  });
  for (const cle of Object.keys(champsDuMateriau('sable'))) {
    exige<HTMLInputElement>(`[data-champ="${cle}"]`).addEventListener('input', () => {
      choixMateriau.value = 'saisi';
    });
  }
  formulaire.addEventListener('input', rafraichir);
  formulaire.addEventListener('change', rafraichir);
  const commandes = exige<HTMLElement>('#commandes-dessins');
  commandes.addEventListener('input', redessiner);
  commandes.addEventListener('change', redessiner);
  const commandesCarte = exige<HTMLElement>('#commandes-carte');
  commandesCarte.addEventListener('input', redessiner);
  commandesCarte.addEventListener('change', redessiner);
  rafraichir();
}

// La feuille de projet est le releve des champs, comme dans les autres outils.
barre = brancherFeuilles({
  app: 'silo',
  nomApp: document.querySelector('header h1')?.textContent ?? 'silo',
  conteneur: exige<HTMLElement>('[data-role="feuilles"]'),
  lire: () => valeursDesChamps() as Json,
  charger: (d) => {
    if (formulaire === null) return;
    // Valeurs par defaut d'abord : un fichier ancien, sans annexe ni coefficients,
    // se relit avec les valeurs recommandees.
    ecrireModele(modeleParDefaut());
    if (d !== null) {
      const v = d as Record<string, string>;
      for (const el of champs()) {
        const valeur = v[el.getAttribute('data-champ') ?? ''];
        if (valeur === undefined) continue;
        if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = valeur === 'oui';
        else el.value = valeur;
      }
    }
    rafraichir();
  },
});

/** Date du jour, pour le cartouche et les en-tetes de fichiers. */
function dateDuJour(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Cartouche de la note : celui du projet quand la page travaille dans une
 * feuille de projet (audit I15), sinon projet fixe et element de la page.
 */
function cartoucheNote(): { projet: string; element: string; date: string } {
  const projet = barre?.cartouche() ?? null;
  if (projet !== null) return { ...projet, date: dateDuJour() };
  return {
    projet: 'Silo',
    element: document.querySelector('header h1')?.textContent?.trim() || 'Silo',
    date: dateDuJour(),
  };
}

/** Telecharge un dessin en PNG : SVG autonome rendu dans un canvas, puis toBlob. */
function telechargerPng(svg: string, nom: string): void {
  const autonome = svgAutonome(svg, STYLES_DESSIN);
  const url = URL.createObjectURL(new Blob([autonome], { type: 'image/svg+xml;charset=utf-8' }));
  const image = new Image();
  image.onload = (): void => {
    const boite = /viewBox="0 0 ([0-9.]+) ([0-9.]+)"/.exec(svg);
    const largeur = boite === null ? 1200 : Math.max(300, Math.round(Number(boite[1]) * 2));
    const hauteur = boite === null ? 900 : Math.max(200, Math.round(Number(boite[2]) * 2));
    const canvas = document.createElement('canvas');
    canvas.width = largeur;
    canvas.height = hauteur;
    const contexte = canvas.getContext('2d');
    URL.revokeObjectURL(url);
    if (contexte === null) return;
    contexte.drawImage(image, 0, 0, largeur, hauteur);
    canvas.toBlob((blob) => {
      if (blob === null) return;
      const adresse = URL.createObjectURL(blob);
      const lien = document.createElement('a');
      lien.href = adresse;
      lien.download = `silo-${nom}.png`;
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      URL.revokeObjectURL(adresse);
    });
  };
  image.onerror = (): void => {
    URL.revokeObjectURL(url);
  };
  image.src = url;
}

// Les exports : un bouton par fichier, et un couple SVG / PNG sous chaque dessin.
document.addEventListener('click', (evenement) => {
  const cible = evenement.target;
  if (!(cible instanceof HTMLElement)) return;
  const action = cible.dataset.action;
  if (action === undefined || !action.startsWith('exporter-') || resultat === null) return;
  const r = resultat;
  const telechargerCsv = (nom: string, contenu: string): void => {
    telecharger(`silo-${nom}.csv`, contenu, 'text/csv;charset=utf-8');
  };
  if (action === 'exporter-profils') telechargerCsv('profils', csvProfils(r));
  else if (action === 'exporter-bandes') telechargerCsv('bandes', csvBandes(r));
  else if (action === 'exporter-tremie') telechargerCsv('tremie', csvTremie(r));
  else if (action === 'exporter-localisee') telechargerCsv('localisee', csvLocalisee(r));
  else if (action === 'exporter-carte') {
    const cartes: CarteCas[] = idsParoi(r).map((id) =>
      cartePressions(r, PROFIL, id, optionsCarte)
    );
    telechargerCsv('carte', csvCarte(r, cartes));
  } else if (action === 'exporter-synthese') telechargerCsv('synthese', csvSynthese(r));
  else if (action === 'exporter-json') {
    telecharger('silo-resultat.json', jsonResultat(r), 'application/json;charset=utf-8');
  } else if (action === 'exporter-excel') {
    const cartouche = cartoucheNote();
    const classeur = classeurDuCalcul(r, PROFIL, annexeCourante, { titre: exige<HTMLElement>('header h1').textContent ?? 'silo', ...cartouche });
    const f = fichierExcel(classeur, 'silo');
    telecharger(f.nom, f.octets, TYPE_XLSX);
  } else if (action === 'exporter-note' || action === 'exporter-note-pdf') {
    const pdf = action === 'exporter-note-pdf';
    const noteCalc = noteDuCalcul(r, cartoucheNote(), PROFIL, annexeCourante);
    // PDF construit au clic ; en cas d'echec, la note HTML prend le relais.
    if (pdf) void telechargerNotePdf('silo-note.pdf', noteCalc, STYLES_DESSIN).catch(() => ouvrirOuTelecharger('silo-note.html', identifiantsDeCas(noteDeCalculHtml(noteCalc, STYLES_DESSIN))));
    else ouvrirOuTelecharger('silo-note.html', identifiantsDeCas(noteDeCalculHtml(noteCalc, STYLES_DESSIN)));
  } else if (action === 'exporter-dessin') {
    const nom = cible.dataset.dessin as NomDessin | undefined;
    if (nom === undefined) return;
    const svg = dessinsCourants[nom];
    if (svg === undefined) return;
    if (cible.dataset.format === 'png') telechargerPng(svg, nom);
    else {
      telecharger(`silo-${nom}.svg`, svgAutonome(svg, STYLES_DESSIN), 'image/svg+xml;charset=utf-8');
    }
  }
});

/**
 * Colonnes redimensionnables (aedificium-ui) : la saisie et les resultats se partagent la largeur au
 * gre de l'utilisateur, largeurs gardees dans ce navigateur, double-clic pour revenir
 * aux largeurs par defaut. Seulement au-dessus de 60rem ; en dessous, la feuille de
 * style empile les colonnes et rien n'est applique.
 */
const grille = document.querySelector('main');
if (grille instanceof HTMLElement) {
  brancherColonnes(grille, {
    cle: 'silo',
    minimums: [320, 400],
    actifSi: '(min-width: 60.01rem)',
    libelle:
      langueCourante() === 'en'
        ? 'Drag to resize the columns; double-click: default widths'
        : 'Tirer pour redimensionner les colonnes ; double-clic : largeurs par défaut',
  });
}

// Hors navigateur (tests), pas de service worker.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void import('./pwa').then((m) => m.enregistrerServiceWorker());
}
