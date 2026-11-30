/**
 * Classeur Excel a formules (fiche 11.3, T5/T6) : le classeur dit la meme
 * chose que le noyau sur chaque branche (silo elance, intermediaire, peu
 * elance ; au dessus et au dessous du talus ; vidange par le haut, par
 * l'orifice, ecoulement en cheminee ; fond plat et trémie ; C_b majore) et
 * respecte le gabarit commun. Le noyau ne verifie rien contre une resistance :
 * le classeur n'a aucune verification.
 */

import { describe, expect, it } from 'vitest';
import { classeurDeCalcul, ecartsDeConcordance, FONCTIONS_XLSX_PERMISES, verifierGabaritXlsx, type CartoucheXlsx, type ClasseurCalcul } from 'aedificium-ui';
import { calculer, classeurSilo, en1991_4Recommande, etatParoi, type DonneesSilo } from '../src/index';
import { v1, v2, v3, v4, v5, v6 } from './fixtures';

const P = en1991_4Recommande();
const CARTOUCHE: CartoucheXlsx = {
  titre: 'Pressions dans les silos',
  projet: 'Essai',
  element: 'Silo S1',
  outil: 'silo',
  version: '0.3.0 (test)',
  norme: 'EN 1991-4:2006',
  date: '2026-11-29',
};

function classeur(d: DonneesSilo, z?: number): ClasseurCalcul {
  return classeurSilo(calculer(d, P), P, CARTOUCHE, z);
}
const lignes = (c: ClasseurCalcul) => c.calcul.flatMap((g) => g.lignes);
const noms = (c: ClasseurCalcul): string[] => lignes(c).map((l) => l.nom);
const valeur = (c: ClasseurCalcul, nom: string): number => {
  const l = lignes(c).find((x) => x.nom === nom);
  if (l === undefined) throw new Error(`ligne absente : ${nom}`);
  return l.valeur;
};

const avec = (d: DonneesSilo, o: Partial<DonneesSilo['exploitation']>): DonneesSilo => ({ ...d, exploitation: { ...d.exploitation, ...o } });

const CAS: Array<[string, DonneesSilo, number | undefined]> = [
  ['rectangulaire elance, fond plat, a la transition', v1(), undefined],
  ['rectangulaire elance, a mi-hauteur', v1(), 7.3],
  ['circulaire elance, tremie conique', v2(), undefined],
  ['circulaire elance, surface equivalente (z = 0)', v2(), 0],
  ['circulaire intermediaire, fond plat (eq. 6.13)', v3(), undefined],
  ['circulaire intermediaire, tremie peu profonde', v6(), 9],
  ['circulaire peu elance, au dessous du talus', v5(), undefined],
  ['circulaire peu elance, au dessus du talus (z <= h_o)', v5(), 0.5],
  ['vidange par le haut', avec(v3(), { vidangeParLeHaut: true }), 12],
  ['ecoulement en cheminee (pas de vidange)', avec(v1(), { ecoulementEnCheminee: true }), undefined],
  ['materiau cohesif : C_b majore', { ...v1(), parois: { ...v1().parois, faiblementCohesif: false } }, undefined],
  ['trémie : fond du v4, mi-hauteur', v4(), 11],
];

describe('classeur de formules du silo', () => {
  for (const [nom, d, z] of CAS) {
    it(`${nom} : concordance et gabarit`, () => {
      const c = classeur(d, z);
      expect(ecartsDeConcordance(c)).toEqual([]);
      expect(verifierGabaritXlsx(classeurDeCalcul(c))).toEqual([]);
      expect(c.verifications).toEqual([]);
      // aucune valeur figee : toutes les lignes de calcul sont des formules
      expect(lignes(c).filter((l) => l.formule === undefined)).toEqual([]);
    });
  }

  it('les formules n utilisent que les fonctions permises', () => {
    const permises = new Set(FONCTIONS_XLSX_PERMISES);
    for (const [, d, z] of CAS) {
      for (const l of lignes(classeur(d, z))) {
        for (const f of (l.formule ?? '').match(/[A-Z]+(?=\()/g) ?? []) expect(permises.has(f), `${l.nom} : ${f}`).toBe(true);
      }
    }
  });

  it('les pressions en cache sont celles du noyau', () => {
    for (const [, d, z] of CAS) {
      const r = calculer(d, P);
      const profondeur = z ?? d.silo.hc;
      const e = etatParoi(profondeur, d, r.classement, P);
      const c = classeurSilo(r, P, CARTOUCHE, z);
      expect(valeur(c, 'p_h_remp')).toBe(e.remplissage.p_h);
      expect(valeur(c, 'p_w_remp')).toBe(e.remplissage.p_w);
      expect(valeur(c, 'p_v_remp')).toBe(e.remplissage.p_v);
      expect(valeur(c, 'nz_remp')).toBe(e.remplissage.n_zSk);
      if (e.vidange === null) {
        expect(noms(c)).not.toContain('p_h_vid');
      } else {
        expect(valeur(c, 'p_h_vid')).toBe(e.vidange.p_h);
        expect(valeur(c, 'p_w_vid')).toBe(e.vidange.p_w);
        expect(valeur(c, 'p_v_vid')).toBe(e.vidange.p_v);
        expect(valeur(c, 'nz_vid')).toBe(e.vidange.n_zSk);
        expect(valeur(c, 'C_h')).toBe(r.vidange.C_h);
        expect(valeur(c, 'C_w')).toBe(r.vidange.C_w);
      }
      expect(valeur(c, 'z_o_C1')).toBe(r.janssen.C1.z_o);
      expect(valeur(c, 'p_ho_C3')).toBe(r.janssen.C3.p_ho);
    }
  });

  it('le fond plat est celui du noyau, en 6.2.1 et en 6.2.2', () => {
    for (const d of [v1(), v3(), v5()]) {
      const r = calculer(d, P);
      const fp = (r.cas.find((x) => x.id === 'FOND_REMP') as { fondPlat: { p_v: number } }).fondPlat;
      expect(valeur(classeur(d), 'p_v_fond')).toBe(fp.p_v);
    }
    expect(noms(classeur(v4()))).not.toContain('p_v_fond');
    expect(noms(classeur(v4()))).toContain('p_vft');
  });

  it('C_b majore : la donnee porte la valeur du profil et sa source', () => {
    const d = { ...v1(), parois: { ...v1().parois, faiblementCohesif: false } };
    const c = classeur(d);
    const cb = c.donnees.flatMap((g) => g.lignes).find((l) => l.nom === 'C_b');
    expect(cb?.valeur).toBe(P.valeurs.C_b_majore.valeur);
    expect(cb?.source).toBe(P.valeurs.C_b_majore.source);
  });

  it('les branches choisissent leurs lignes', () => {
    expect(noms(classeur(v1()))).toContain('Y_J_C1');
    expect(noms(classeur(v1()))).not.toContain('h_o');
    expect(noms(classeur(v5()))).toContain('Y_R_C1');
    expect(noms(classeur(v5(), 0.5))).not.toContain('Y_R_C1');
    expect(noms(classeur(v3()))).toContain('C_S');
    expect(noms(classeur(v1()))).not.toContain('C_S');
  });

  it('une profondeur hors de la paroi est refusee', () => {
    expect(() => classeur(v1(), -1)).toThrow(/profondeur/);
    expect(() => classeur(v1(), 25)).toThrow(/profondeur/);
  });

  it('noms uniques, sans doublon', () => {
    for (const [, d, z] of CAS) {
      const c = classeur(d, z);
      const tous = [...c.donnees.flatMap((g) => g.lignes.map((l) => l.nom ?? '')), ...noms(c)].filter((n) => n !== '');
      expect(new Set(tous.map((n) => n.toLowerCase())).size).toBe(tous.length);
    }
  });
});
