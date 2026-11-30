/**
 * Description du calcul pour le classeur Excel commun (fiche 11.3, T5/T6) :
 * les saisies, les formules en syntaxe Excel avec noms definis, et les
 * valeurs du noyau a mettre en cache. La mise en page est celle
 * d'aedificium-ui (`classeurDeCalcul`) ; ce module ne fournit que des donnees.
 *
 * Mode « formules ». Le classeur couvre le calcul des parois verticales aux
 * cas symetriques (remplissage et vidange) a UNE profondeur z choisie
 * (par defaut hc, la transition), puis la pression verticale a la transition
 * et, pour un fond plat, sur le fond. Il suit les memes combinaisons de
 * proprietes que le noyau : p_h en C1, p_w et n_zSk en C2, p_v en C3.
 *
 * Les hypotheses qui choisissent une branche du noyau (forme de la section,
 * elancement, profondeur au dessus ou au dessous du talus, vidange par le
 * haut, ecoulement en cheminee, fond plat) sont figees dans le classeur, qui
 * represente le cas calcule ; les nombres restent modifiables.
 *
 * N'y figurent pas : l'action localisee, la vidange excentree et ses canaux,
 * le remplissage excentre, les pressions de la trémie et les bandes de
 * chargement. Le noyau ne fait aucune comparaison resistance contre
 * sollicitation : le classeur n'a donc aucune verification.
 *
 * Import de TYPES et de fonctions pures du noyau seulement, rien de `app/`.
 * Unites : m, m2, kPa, kN/m, kN/m3, angles en degres.
 */

import type { CartoucheXlsx, ClasseurCalcul, GroupeXlsx, LigneCalculXlsx, LigneDonneeXlsx } from 'aedificium-ui';
import type { Combinaison, DonneesSilo, ResultatSilo } from './model/types';
import type { ProfilSilos } from './norms/profil';
import { pressionTransition } from './fond/transition';
import { janssen } from './parois/janssen';
import { exposantN, janssenModifie } from './parois/janssen-modifie';
import { etatParoi } from './parois/symetrique';

const donnee = (grandeur: string, symbole: string, nom: string, valeur: number, unite: string, source?: string, decimales?: number): LigneDonneeXlsx => ({
  grandeur, symbole, nom, valeur, unite, decimales, source,
});
const texte = (grandeur: string, valeur: string, source?: string): LigneDonneeXlsx => ({ grandeur, symbole: '', valeur, unite: '', source });
const ligne = (grandeur: string, symbole: string, nom: string, formule: string, valeur: number, unite: string, clause?: string, decimales?: number): LigneCalculXlsx => ({
  grandeur, symbole, nom, formule, valeur, unite, clause, decimales,
});

/** Libelles de texte des hypotheses (traduits par l'app). */
const FORMES = { circulaire: 'section circulaire', rectangulaire: 'section rectangulaire' } as const;
const ELANCEMENTS = { elance: 'silo élancé', intermediaire: 'silo intermédiaire', 'peu-elance': 'silo peu élancé' } as const;
const VIDANGES = { cheminee: 'écoulement en cheminée', haut: 'vidange par le haut', orifice: 'vidange par l’orifice' } as const;
const FONDS = { plat: 'fond plat', autre: 'fond en trémie' } as const;

type Id3 = 'C1' | 'C2' | 'C3';
const IDS: readonly Id3[] = ['C1', 'C2', 'C3'];

/** Hypotheses figees qui decident des lignes du classeur. */
interface Branches {
  circulaire: boolean;
  elance: boolean;
  elancement: keyof typeof ELANCEMENTS;
  /** Profondeur au dessous du talus (z > h_o), pour un silo non elance. */
  sousTalus: boolean;
  /** La transition est au dessous du talus (hc > h_o), pour un silo non elance. */
  transitionSousTalus: boolean;
  vidange: keyof typeof VIDANGES;
  fondPlat: boolean;
}

/** Classeur des parois verticales symetriques et du fond d'un silo, a la profondeur z (m, par defaut hc). */
export function classeurSilo(r: ResultatSilo, p: ProfilSilos, cartouche: CartoucheXlsx, z?: number): ClasseurCalcul {
  const d: DonneesSilo = r.donnees;
  const cl = r.classement;
  const g = cl.geometrie;
  const hc = d.silo.hc;
  const profondeur = z ?? hc;
  if (!Number.isFinite(profondeur) || profondeur < 0 || profondeur > hc) {
    throw new Error(`La profondeur z doit etre comprise entre 0 et hc = ${hc} m : ${profondeur}.`);
  }
  const m = d.materiau;
  const v = r.caracteristiques;
  const comb = (id: Id3): Combinaison => r.combinaisons.find((c) => c.id === id) as Combinaison;
  const c = { C1: comb('C1'), C2: comb('C2'), C3: comb('C3') };

  const elance = cl.elancement === 'elance';
  const vidange: keyof typeof VIDANGES = d.exploitation.ecoulementEnCheminee ? 'cheminee' : d.exploitation.vidangeParLeHaut ? 'haut' : 'orifice';
  const br: Branches = {
    circulaire: d.silo.forme === 'circulaire',
    elance,
    elancement: cl.elancement,
    sousTalus: !elance && profondeur > cl.h_o,
    transitionSousTalus: !elance && hc > cl.h_o,
    vidange,
    fondPlat: d.silo.fond === 'plat',
  };
  const etat = etatParoi(profondeur, d, cl, p);
  const transition = pressionTransition(d, cl, p, 'remplissage');
  const fondRemp = r.cas.find((x) => x.id === 'FOND_REMP');
  const fp = fondRemp === undefined ? null : fondRemp.fondPlat;

  // --- Donnees ---------------------------------------------------------------
  const silo: LigneDonneeXlsx[] = [texte('Forme de la section', FORMES[d.silo.forme])];
  if (br.circulaire) silo.push(donnee('Diamètre intérieur', 'd', 'd', d.silo.d as number, 'm'));
  else {
    silo.push(donnee('Grand côté intérieur', 'a', 'a', d.silo.a as number, 'm'));
    silo.push(donnee('Petit côté intérieur', 'b', 'b', d.silo.b as number, 'm'));
  }
  silo.push(donnee('Hauteur de paroi verticale', 'h_c', 'h_c', hc, 'm'));
  silo.push(donnee('Profondeur sous la surface équivalente', 'z', 'z', profondeur, 'm'));
  silo.push(texte('Élancement', ELANCEMENTS[br.elancement], '5.1(2)'));
  silo.push(texte('Cas de vidange', VIDANGES[br.vidange], br.vidange === 'cheminee' ? '5.1(8)' : undefined));
  silo.push(texte('Nature du fond', FONDS[br.fondPlat ? 'plat' : 'autre']));

  const cat = d.parois.verticale;
  const materiau: LigneDonneeXlsx[] = [
    donnee('Poids volumique de calcul', 'γ_u', 'gamma_u', m.gamma_u, 'kN/m³', m.sources.gamma_u, 1),
    donnee('Rapport de pression moyen', 'K_m', 'K_m', m.K_m, '-', m.sources.K_m),
    donnee('Coefficient de variation de K', 'a_K', 'a_K', m.a_K, '-', m.sources.a_K),
    texte('Catégorie de la paroi verticale', cat),
    donnee('Coefficient de frottement moyen de la paroi', 'μ_m', 'mu_m', m.mu_m[cat], '-', m.sources[`mu_m_${cat}`]),
    donnee('Coefficient de variation de μ', 'a_μ', 'a_mu', m.a_mu, '-', m.sources.a_mu),
  ];
  if (!br.elance) materiau.push(donnee('Angle de talus naturel', 'φ_r', 'phi_r', m.phi_r, '°', m.sources.phi_r, 1));

  const donnees: GroupeXlsx<LigneDonneeXlsx>[] = [
    { titre: 'Silo', lignes: silo },
    { titre: 'Matériau', lignes: materiau },
  ];
  const coefsAnnexe: LigneDonneeXlsx[] = [];
  if (br.vidange === 'orifice' && br.elancement === 'intermediaire') {
    coefsAnnexe.push(
      donnee('Pente de C_h en fonction de C_S', 'k_h', 'C_h_pente', p.valeurs.C_h_pente.valeur, '-', p.valeurs.C_h_pente.source, 2),
      donnee('Pente de C_w en fonction de C_S', 'k_w', 'C_w_pente', p.valeurs.C_w_pente.valeur, '-', p.valeurs.C_w_pente.source, 2)
    );
  } else if (br.vidange === 'orifice' && br.elance) {
    coefsAnnexe.push(
      donnee('Coefficient de vidange C_h du silo élancé', 'C_h', 'C_h_el', p.valeurs.C_h_elance.valeur, '-', p.valeurs.C_h_elance.source, 2),
      donnee('Coefficient de vidange C_w du silo élancé', 'C_w', 'C_w_el', p.valeurs.C_w_elance.valeur, '-', p.valeurs.C_w_elance.source, 2)
    );
  }
  const majore = r.C_b.C_b === p.valeurs.C_b_majore.valeur && p.valeurs.C_b_majore.valeur !== p.valeurs.C_b.valeur;
  const sourceCb = majore ? p.valeurs.C_b_majore.source : p.valeurs.C_b.source;
  coefsAnnexe.push(donnee('Coefficient C_b de la contrainte à la transition', 'C_b', 'C_b', r.C_b.C_b, '-', sourceCb, 2));
  donnees.push({ titre: 'Coefficients de l’annexe', lignes: coefsAnnexe });

  // --- Calcul ----------------------------------------------------------------
  const geometrie: LigneCalculXlsx[] = [
    ligne('Aire de la section', 'A', 'A_sec', br.circulaire ? 'PI()*POWER(d,2)/4' : 'a*b', g.A, 'm²', '4.1', 3),
    ligne('Périmètre de la section', 'U', 'U_sec', br.circulaire ? 'PI()*d' : '2*(a+b)', g.U, 'm', '4.1', 3),
    ligne('Dimension caractéristique', 'd_c', 'd_c', br.circulaire ? 'd' : 'b', g.d_c, 'm', '4.1', 3),
    ligne('Élancement relatif', 'h_c/d_c', 'hc_dc', 'h_c/d_c', cl.hc_dc, '-', '5.1(2)', 3),
  ];

  const proprietes: LigneCalculXlsx[] = [
    ligne('Rapport de pression supérieur', 'K_sup', 'K_sup', 'K_m*a_K', v.K_sup, '-', '4.2.3', 4),
    ligne('Rapport de pression inférieur', 'K_inf', 'K_inf', 'K_m/a_K', v.K_inf, '-', '4.2.3', 4),
    ligne('Coefficient de frottement supérieur', 'μ_sup', 'mu_sup', 'mu_m*a_mu', v.mu_sup, '-', '4.2.3', 4),
    ligne('Coefficient de frottement inférieur', 'μ_inf', 'mu_inf', 'mu_m/a_mu', v.mu_inf, '-', '4.2.3', 4),
  ];

  const parametres: LigneCalculXlsx[] = [];
  const kmu: Record<Id3, [string, string]> = { C1: ['K_sup', 'mu_inf'], C2: ['K_sup', 'mu_sup'], C3: ['K_inf', 'mu_inf'] };
  for (const id of IDS) {
    const [K, mu] = kmu[id];
    const j = r.janssen[id];
    parametres.push(
      ligne(`Profondeur de référence ${id}`, `z_o (${id})`, `z_o_${id}`, `A_sec/(${K}*${mu}*U_sec)`, j.z_o, 'm', '(5.3)', 3),
      ligne(`Pression horizontale de référence ${id}`, `p_ho (${id})`, `p_ho_${id}`, `gamma_u*${K}*z_o_${id}`, j.p_ho, 'kPa', '(5.4)', 3)
    );
  }

  const calcul: GroupeXlsx<LigneCalculXlsx>[] = [
    { titre: 'Géométrie de la section', lignes: geometrie },
    { titre: 'Propriétés caractéristiques du matériau', lignes: proprietes },
    { titre: 'Paramètres de Janssen par combinaison', lignes: parametres },
  ];

  // Talus et exposants du Janssen modifie (silo non elance).
  if (!br.elance) {
    const talus: LigneCalculXlsx[] = [
      ligne('Profondeur du contact le plus haut', 'h_o', 'h_o', br.circulaire ? 'd_c/2*TAN(RADIANS(phi_r))/3' : 'd_c*TAN(RADIANS(phi_r))/4', cl.h_o, 'm', br.circulaire ? '(5.77)' : '(5.78)', 3),
      ligne('Hauteur totale du talus', 'h_tp', 'h_tp', br.circulaire ? '3*h_o' : '2*h_o', cl.h_tp, 'm', br.circulaire ? '(5.77)' : '(5.78)', 3),
    ];
    for (const id of IDS) {
      talus.push(ligne(`Exposant de la fonction de forme ${id}`, `n (${id})`, `n_${id}`, `-(1+TAN(RADIANS(phi_r)))*(1-h_o/z_o_${id})`, exposantN(g, c[id], cl.h_o, m.phi_r), '-', '(5.76)', 4));
    }
    calcul.push({ titre: 'Talus du matériau (silo non élancé)', lignes: talus });
  }

  // Remplissage symetrique a la profondeur z.
  const rempl: LigneCalculXlsx[] = [];
  const rm = etat.remplissage;
  const zo = (id: Id3): number => r.janssen[id].z_o;
  const modifie = (id: Id3, prof: number) => janssenModifie(prof, g, c[id], cl.h_o, m.phi_r);
  const zV = (prof: string, id: Id3): string =>
    `h_o-(z_o_${id}-h_o-POWER(${prof}+z_o_${id}-2*h_o,n_${id}+1)/POWER(z_o_${id}-h_o,n_${id}))/(n_${id}+1)`;
  if (br.elance) {
    for (const id of IDS) {
      rempl.push(ligne(`Fonction de Janssen ${id}`, `Y_J (${id})`, `Y_J_${id}`, `1-EXP(-z/z_o_${id})`, 1 - Math.exp(-profondeur / zo(id)), '-', '(5.2)', 4));
    }
    rempl.push(
      ligne('Pression horizontale', 'p_h', 'p_h_remp', 'p_ho_C1*Y_J_C1', rm.p_h, 'kPa', '(5.1)', 3),
      ligne('Frottement de paroi', 'p_w', 'p_w_remp', 'mu_sup*p_ho_C2*Y_J_C2', rm.p_w, 'kPa', '(5.5)', 3),
      ligne('Pression verticale', 'p_v', 'p_v_remp', 'p_ho_C3/K_inf*Y_J_C3', rm.p_v, 'kPa', '(5.6)', 3),
      ligne('Effort vertical de paroi', 'n_zSk', 'nz_remp', 'mu_sup*p_ho_C2*(z-z_o_C2*Y_J_C2)', rm.n_zSk, 'kN/m', '(5.7)', 3)
    );
  } else if (br.sousTalus) {
    const yr1 = modifie('C1', profondeur);
    const yr2 = modifie('C2', profondeur);
    const yr3 = modifie('C3', profondeur);
    rempl.push(
      ligne('Fonction de forme C1', 'Y_R (C1)', 'Y_R_C1', '1-POWER((z-h_o)/(z_o_C1-h_o)+1,n_C1)', yr1.Y_R, '-', '(5.75)', 4),
      ligne('Fonction de forme C2', 'Y_R (C2)', 'Y_R_C2', '1-POWER((z-h_o)/(z_o_C2-h_o)+1,n_C2)', yr2.Y_R, '-', '(5.75)', 4),
      ligne('Profondeur équivalente C2', 'z_V (C2)', 'z_V_C2', zV('z', 'C2'), yr2.z_V, 'm', '(5.79)', 3),
      ligne('Profondeur équivalente C3', 'z_V (C3)', 'z_V_C3', zV('z', 'C3'), yr3.z_V, 'm', '(5.79)', 3),
      ligne('Pression horizontale', 'p_h', 'p_h_remp', 'p_ho_C1*Y_R_C1', rm.p_h, 'kPa', '(5.71)', 3),
      ligne('Frottement de paroi', 'p_w', 'p_w_remp', 'mu_sup*p_ho_C2*Y_R_C2', rm.p_w, 'kPa', '(5.72)', 3),
      ligne('Pression verticale', 'p_v', 'p_v_remp', 'gamma_u*z_V_C3', rm.p_v, 'kPa', '(5.80)', 3),
      ligne('Effort vertical de paroi', 'n_zSk', 'nz_remp', 'mu_sup*p_ho_C2*(z-z_V_C2)', rm.n_zSk, 'kN/m', '(5.81)', 3)
    );
  } else {
    rempl.push(
      ligne('Pression horizontale', 'p_h', 'p_h_remp', '0', rm.p_h, 'kPa', '5.3.1.1', 3),
      ligne('Frottement de paroi', 'p_w', 'p_w_remp', '0', rm.p_w, 'kPa', '5.3.1.1', 3),
      ligne('Pression verticale', 'p_v', 'p_v_remp', 'gamma_u*z', rm.p_v, 'kPa', '5.3.1.1', 3),
      ligne('Effort vertical de paroi', 'n_zSk', 'nz_remp', '0', rm.n_zSk, 'kN/m', '5.3.1.1', 3)
    );
  }
  calcul.push({ titre: 'Remplissage symétrique à la profondeur z', lignes: rempl });

  // Vidange symetrique : absente en ecoulement de cheminee (le noyau ne la calcule pas).
  const vd = etat.vidange;
  if (vd !== null) {
    const vid: LigneCalculXlsx[] = [];
    const k = r.vidange;
    if (br.vidange === 'haut' || br.elancement === 'peu-elance') {
      vid.push(
        ligne('Coefficient de vidange sur p_h', 'C_h', 'C_h', '1', k.C_h, '-', br.vidange === 'haut' ? '(5.20)' : '5.3.2.1(2)', 3),
        ligne('Coefficient de vidange sur p_w', 'C_w', 'C_w', '1', k.C_w, '-', br.vidange === 'haut' ? '(5.84)' : '5.3.2.1(2)', 3)
      );
    } else if (br.elancement === 'intermediaire') {
      vid.push(
        ligne('Élancement de vidange', 'C_S', 'C_S', 'hc_dc-1', k.C_S as number, '-', '5.3.2.1', 3),
        ligne('Coefficient de vidange sur p_h', 'C_h', 'C_h', '1+C_h_pente*C_S', k.C_h, '-', '(5.85)', 3),
        ligne('Coefficient de vidange sur p_w', 'C_w', 'C_w', '1+C_w_pente*C_S', k.C_w, '-', '(5.86)', 3)
      );
    } else {
      vid.push(
        ligne('Coefficient de vidange sur p_h', 'C_h', 'C_h', 'C_h_el', k.C_h, '-', '(5.21)', 3),
        ligne('Coefficient de vidange sur p_w', 'C_w', 'C_w', 'C_w_el', k.C_w, '-', '(5.22)', 3)
      );
    }
    vid.push(
      ligne('Pression horizontale', 'p_h', 'p_h_vid', 'C_h*p_h_remp', vd.p_h, 'kPa', '5.2.2.1', 3),
      ligne('Frottement de paroi', 'p_w', 'p_w_vid', 'C_w*p_w_remp', vd.p_w, 'kPa', '5.2.2.1', 3),
      ligne('Pression verticale', 'p_v', 'p_v_vid', 'p_v_remp', vd.p_v, 'kPa', '5.2.2.1', 3),
      ligne('Effort vertical de paroi', 'n_zSk', 'nz_vid', 'C_w*nz_remp', vd.n_zSk, 'kN/m', '5.2.2.1', 3)
    );
    calcul.push({ titre: 'Vidange symétrique à la profondeur z', lignes: vid });
  }

  // Fond : pression verticale a la transition (C3, au remplissage), puis fond plat.
  const fond: LigneCalculXlsx[] = [];
  const pvC3 = br.elance ? janssen(hc, g, c.C3).p_v : modifie('C3', hc).p_v;
  if (br.elance) {
    fond.push(
      ligne('Fonction de Janssen C3 à la transition', 'Y_J (C3, h_c)', 'Y_J_C3_hc', '1-EXP(-h_c/z_o_C3)', 1 - Math.exp(-hc / zo('C3')), '-', '(5.2)', 4),
      ligne('Pression verticale à la transition, C3', 'p_v (h_c)', 'p_v_C3_hc', 'p_ho_C3/K_inf*Y_J_C3_hc', pvC3, 'kPa', '(5.6)', 3)
    );
  } else if (br.transitionSousTalus) {
    fond.push(
      ligne('Profondeur équivalente C3 à la transition', 'z_V (C3, h_c)', 'z_V_C3_hc', zV('h_c', 'C3'), modifie('C3', hc).z_V, 'm', '(5.79)', 3),
      ligne('Pression verticale à la transition, C3', 'p_v (h_c)', 'p_v_C3_hc', 'gamma_u*z_V_C3_hc', pvC3, 'kPa', '(5.80)', 3)
    );
  } else {
    fond.push(ligne('Pression verticale à la transition, C3', 'p_v (h_c)', 'p_v_C3_hc', 'gamma_u*h_c', pvC3, 'kPa', '5.3.1.1', 3));
  }
  fond.push(ligne('Pression verticale à la transition', 'p_vft', 'p_vft', 'C_b*p_v_C3_hc', transition.p_vft, 'kPa', '6.1.2', 3));
  if (br.fondPlat && fp !== null) {
    if (br.elance) {
      fond.push(ligne('Pression verticale sur le fond plat', 'p_v', 'p_v_fond', 'p_vft', fp.p_v, 'kPa', '6.2.1', 3));
    } else {
      fond.push(
        ligne('Pression du talus au sommet', 'p_vtp', 'p_vtp', 'gamma_u*h_tp', fp.p_vtp as number, 'kPa', '(6.14)', 3),
        ligne('Pression du talus au contact', 'p_vho', 'p_vho', 'gamma_u*h_o', fp.p_vho as number, 'kPa', '(6.15)', 3),
        ligne('Facteur d’interpolation', 'f', 'f_fond', '(2-hc_dc)/(2-h_tp/d_c)', fp.facteur as number, '-', '(6.13)', 4),
        ligne('Pression verticale sur le fond plat', 'p_v', 'p_v_fond', 'p_vft+(p_vtp-p_vho)*f_fond', fp.p_v, 'kPa', '(6.13)', 3)
      );
    }
  }
  calcul.push({ titre: br.fondPlat ? 'Fond plat' : 'Transition du fond', lignes: fond });

  return { cartouche, donnees, calcul, verifications: [] };
}
