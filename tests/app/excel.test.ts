/**
 * Classeur Excel de l'app (fiche 11.3, T5/T6) : cartouche, traduction en
 * anglais (aucun reste de francais, concordance inchangee) et nom de fichier.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { classeurDeCalcul as miseEnPage, definirLangue, ecartsDeConcordance, verifierGabaritXlsx, type AnnexeNationale, type ClasseurCalcul } from 'aedificium-ui';
import { calculer, type DonneesSilo } from '../../src/index';
import { profilDeLAnnexe } from '../../app/src/annexe';
import { classeurDuCalcul, fichierExcel } from '../../app/src/excel';
import { v1, v3, v4, v5 } from '../fixtures';

const INFOS = { titre: 'Pressions dans les silos', projet: 'Essai', element: '', date: '2026-11-29' };

function classeur(d: DonneesSilo, annexe: AnnexeNationale = 'recommande', z?: number): ClasseurCalcul {
  const profil = profilDeLAnnexe(annexe);
  return classeurDuCalcul(calculer(d, profil), profil, annexe, INFOS, z);
}

const CAS: Array<[string, DonneesSilo, AnnexeNationale, number | undefined]> = [
  ['elance, fond plat', v1(), 'recommande', undefined],
  ['intermediaire, fond plat, annexe luxembourgeoise', v3(), 'lu', 8],
  ['peu elance, sous le talus', v5(), 'recommande', undefined],
  ['peu elance, au dessus du talus', v5(), 'recommande', 0.5],
  ['tremie, vidange par le haut', { ...v4(), exploitation: { ...v4().exploitation, vidangeParLeHaut: true } }, 'recommande', 12],
  ['ecoulement en cheminee', { ...v1(), exploitation: { ...v1().exploitation, ecoulementEnCheminee: true } }, 'recommande', undefined],
];

/** Textes affiches d'un classeur : titres, grandeurs, donnees de texte et sources. */
function textesDe(c: ClasseurCalcul): string[] {
  const t: string[] = [];
  for (const g of c.donnees) {
    t.push(g.titre);
    for (const l of g.lignes) t.push(l.grandeur, ...(l.source === undefined ? [] : [l.source]), ...(typeof l.valeur === 'string' ? [l.valeur] : []));
  }
  for (const g of c.calcul) {
    t.push(g.titre);
    for (const l of g.lignes) t.push(l.grandeur, ...(l.clause === undefined ? [] : [l.clause]));
  }
  return t;
}

afterEach(() => definirLangue('fr'));

describe('classeur de l app', () => {
  for (const [nom, d, annexe, z] of CAS) {
    it(`${nom} : concordance et gabarit, en francais et en anglais`, () => {
      definirLangue('fr');
      const fr = classeur(d, annexe, z);
      expect(ecartsDeConcordance(fr)).toEqual([]);
      expect(verifierGabaritXlsx(miseEnPage(fr))).toEqual([]);
      definirLangue('en');
      const en = classeur(d, annexe, z);
      expect(ecartsDeConcordance(en)).toEqual([]);
      expect(verifierGabaritXlsx(miseEnPage(en))).toEqual([]);

      // memes formules et memes valeurs dans les deux langues
      expect(en.calcul.flatMap((g) => g.lignes.map((l) => [l.nom, l.formule, l.valeur]))).toEqual(fr.calcul.flatMap((g) => g.lignes.map((l) => [l.nom, l.formule, l.valeur])));

      // aucun reste de francais : tout texte est traduit, ou identique dans les deux langues sans lettre francaise
      const tf = textesDe(fr);
      const te = textesDe(en);
      expect(te.length).toBe(tf.length);
      te.forEach((x, i) => {
        expect(x, `« ${tf[i]} »`).not.toMatch(/[àâçéèêëîïôûùüœÀÉ’]/);
        expect(x, `« ${tf[i]} »`).not.toMatch(/\b(profondeur|hauteur|pression|vidange|remplissage|paroi|matériau|rapport|frottement|diamètre|côté|élancement|talus|tableau|éq)\b/i);
        if (x === tf[i]) expect(x).toMatch(/^[\d.()A-Za-z_,;:§ -]*$/);
      });
      expect(te).not.toContain('Profondeur de référence C1');
      expect(te).toContain('Reference depth C1');
    });
  }

  it('le cartouche porte l outil, la norme, l annexe et un nom d element par defaut', () => {
    const c = classeur(v1());
    expect(c.cartouche.outil).toBe('silo');
    expect(c.cartouche.norme).toBe('EN 1991-4:2006');
    expect(c.cartouche.element).toBe('Silo');
    expect(c.cartouche.annexe).toBeTruthy();
    expect(classeur(v1(), 'lu').cartouche.norme).toContain('AN-LU');
  });

  it('le classeur n a aucune verification', () => {
    expect(classeur(v1()).verifications).toEqual([]);
  });

  it('nom de fichier sans accent ni espace', () => {
    const c = classeur(v1());
    const f = fichierExcel({ ...c, cartouche: { ...c.cartouche, element: 'Silo n°1 é' } }, 'silo');
    expect(f.nom).toBe('silo_Silo-n-1-e_silo_2026-11-29.xlsx');
    expect(f.octets.length).toBeGreaterThan(1000);
  });
});
