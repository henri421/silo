/**
 * Classeur Excel du calcul courant (fiche 11.3). Module PUR : la description
 * vient du noyau (`classeurSilo`), la mise en page d'aedificium-ui ; ici,
 * seulement le cartouche et la traduction des libelles du noyau.
 */

import {
  classeurDeCalcul,
  langueCourante,
  libelleAnnexe,
  nomDeFichierXlsx,
  traduireSource,
  type AnnexeNationale,
  type CartoucheXlsx,
  type ClasseurCalcul,
} from 'aedificium-ui';
import { classeurSilo, type ProfilSilos, type ResultatSilo } from '../../src/index';
import { phrase } from './textes';
import { VERSION_OUTIL } from './version';

export const TYPE_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Source d'une donnee telle qu'elle s'affiche : meme traitement que la note (« éq. » devient « Eq. »). */
function sourceAffichee(source: string): string {
  const traduite = traduireSource(source);
  return langueCourante() === 'en' ? traduite.replace(/éq\. /g, 'Eq. ').replace(/ et \(/g, ' and (') : traduite;
}

/** Classeur traduit dans la langue courante (les libelles du noyau sont en francais). */
export function classeurDuCalcul(
  r: ResultatSilo,
  profil: ProfilSilos,
  annexe: AnnexeNationale,
  infos: { titre: string; projet: string; element: string; date: string },
  z?: number
): ClasseurCalcul {
  const cartouche: CartoucheXlsx = {
    titre: infos.titre,
    projet: infos.projet,
    element: infos.element.trim() === '' ? 'Silo' : infos.element,
    outil: 'silo',
    version: VERSION_OUTIL,
    norme: annexe === 'lu' ? 'EN 1991-4:2006, ILNAS-EN 1991-4/AN-LU:2020' : 'EN 1991-4:2006',
    annexe: libelleAnnexe(annexe),
    date: infos.date,
  };
  const c = classeurSilo(r, profil, cartouche, z);
  const s = (t: string | undefined): string | undefined => (t === undefined ? t : sourceAffichee(t));
  return {
    ...c,
    donnees: c.donnees.map((g) => ({
      titre: phrase(g.titre),
      lignes: g.lignes.map((l) => ({ ...l, grandeur: phrase(l.grandeur), source: s(l.source), valeur: typeof l.valeur === 'string' ? phrase(l.valeur) : l.valeur })),
    })),
    calcul: c.calcul.map((g) => ({ titre: phrase(g.titre), lignes: g.lignes.map((l) => ({ ...l, grandeur: phrase(l.grandeur) })) })),
    verifications: [],
  };
}

/** Octets et nom du fichier. */
export function fichierExcel(c: ClasseurCalcul, base: string): { nom: string; octets: Uint8Array } {
  return {
    nom: nomDeFichierXlsx('silo', c.cartouche.element, base, c.cartouche.date),
    octets: classeurDeCalcul(c),
  };
}
