/**
 * Textes des infobulles d'aide des champs (aedificium-ui, `brancherAides`). PUR.
 *
 * Cle : le `data-champ` d'un champ de la page. Texte [francais, anglais],
 * lu au rendu dans la langue courante. Une clause n'est citee que si elle figure
 * deja dans la page.
 */

import { langueCourante } from 'aedificium-ui';

const AIDES: Record<string, [string, string]> = {
  // --- Geometrie ---
  forme: ['Forme de la section du silo : circulaire ou rectangulaire. Elle fixe les dimensions à saisir.', 'Cross-section shape of the silo: circular or rectangular. It sets the dimensions to enter.'],
  d: ['Diamètre intérieur du silo circulaire, mesuré entre les faces intérieures de la paroi.', 'Inside diameter of the circular silo, measured between the inner faces of the wall.'],
  t: ['Épaisseur de la paroi du silo circulaire, utilisée pour le critère de paroi mince.', 'Wall thickness of the circular silo, used for the thin-wall criterion.'],
  a: ['Grand côté intérieur du silo rectangulaire.', 'Inside long side of the rectangular silo.'],
  b: ['Petit côté intérieur du silo rectangulaire.', 'Inside short side of the rectangular silo.'],
  hc: ['Hauteur de la paroi verticale du silo, au-dessus de la trémie ou du fond plat, en mètres.', 'Height of the vertical wall of the silo, above the hopper or the flat base, in metres.'],
  Z_transition: ['Cote, en mètres, de la transition entre la paroi verticale et la trémie.', 'Level, in metres, of the transition between the vertical wall and the hopper.'],

  // --- Fond ---
  fond: ['Forme du fond : plat, ou trémie (conique, pyramidale carrée ou rectangulaire, en biseau). Une trémie ajoute des actions sur la partie inclinée.', 'Shape of the base: flat, or hopper (conical, square pyramidal, rectangular pyramidal, or wedge). A hopper adds actions on the sloping part.'],
  beta: ['Demi-angle d’ouverture de la trémie, mesuré depuis la verticale, en degrés. Un angle plus petit rend la trémie plus raide.', 'Half opening angle of the hopper, measured from the vertical, in degrees. A smaller angle gives a steeper hopper.'],

  // --- Materiau ---
  materiau: ['Matériau stocké : une valeur du tableau E.1 (sable ou matériau par défaut), ou un matériau dont vous saisissez les grandeurs.', 'Stored material: a value from table E.1 (sand or default material), or a material whose properties you enter.'],
  gamma_l: ['Poids volumique inférieur du matériau, en kN/m³ : la plus petite valeur du poids volumique.', 'Lower bulk weight of the material, in kN/m³: the smallest value of the bulk weight.'],
  gamma_u: ['Poids volumique supérieur du matériau, en kN/m³ : la plus grande valeur du poids volumique.', 'Upper bulk weight of the material, in kN/m³: the largest value of the bulk weight.'],
  phi_r: ['Angle de talus naturel du matériau, en degrés : pente que prend le tas libre.', 'Angle of repose of the material, in degrees: slope taken by the free heap.'],
  phi_im: ['Angle de frottement interne moyen du matériau, en degrés. Sert au calcul du rapport de pression.', 'Mean angle of internal friction of the material, in degrees. Used to compute the pressure ratio.'],
  a_phi: ['Facteur de conversion a<sub>phi</sub>, sans dimension, qui relie l’angle de frottement interne aux valeurs de la bibliothèque.', 'Conversion factor a<sub>phi</sub>, dimensionless, linking the internal friction angle to the library values.'],
  K_m: ['Rapport de pression latéral moyen K<sub>m</sub>, sans dimension : rapport entre la pression horizontale et la pression verticale.', 'Mean lateral pressure ratio K<sub>m</sub>, dimensionless: ratio of horizontal to vertical pressure.'],
  a_K: ['Facteur de conversion a<sub>K</sub> du rapport de pression latéral, sans dimension.', 'Conversion factor a<sub>K</sub> of the lateral pressure ratio, dimensionless.'],
  mu_D1: ['Frottement moyen mu<sub>m</sub> entre le matériau et une paroi de catégorie D1, sans dimension.', 'Mean friction mu<sub>m</sub> between the material and a category D1 wall, dimensionless.'],
  mu_D2: ['Frottement moyen mu<sub>m</sub> entre le matériau et une paroi de catégorie D2, sans dimension.', 'Mean friction mu<sub>m</sub> between the material and a category D2 wall, dimensionless.'],
  mu_D3: ['Frottement moyen mu<sub>m</sub> entre le matériau et une paroi de catégorie D3, sans dimension.', 'Mean friction mu<sub>m</sub> between the material and a category D3 wall, dimensionless.'],
  a_mu: ['Facteur de conversion a<sub>mu</sub> du frottement, sans dimension.', 'Conversion factor a<sub>mu</sub> of the friction, dimensionless.'],
  C_op: ['Coefficient de référence C<sub>op</sub> de l’action localisée, sans dimension.', 'Reference coefficient C<sub>op</sub> of the localised action, dimensionless.'],

  // --- Parois ---
  paroi_verticale: ['Catégorie de la paroi verticale (D1, D2 ou D3), qui détermine le frottement à utiliser.', 'Category of the vertical wall (D1, D2 or D3), which sets the friction to use.'],
  paroi_tremie: ['Catégorie de la paroi de trémie (D1, D2 ou D3), qui détermine le frottement à utiliser.', 'Category of the hopper wall (D1, D2 or D3), which sets the friction to use.'],
  faiblement_cohesif: ['Cocher si le matériau est faiblement cohésif, comme un sable sec.', 'Tick if the material is weakly cohesive, such as dry sand.'],
  engrainement: ['Cocher si le matériau s’engrène mécaniquement, par exemple des grains anguleux.', 'Tick if the material interlocks mechanically, for example angular grains.'],
  assemblage: ['Mode d’assemblage des tôles d’une paroi mince : soudé ou boulonné.', 'Assembly of the sheets of a thin wall: welded or bolted.'],

  // --- Exploitation ---
  e_f: ['Excentrement de la charge au remplissage, en mètres : décalage entre l’axe du silo et le centre du tas.', 'Eccentricity of the load during filling, in metres: offset between the silo axis and the centre of the heap.'],
  e_t: ['Excentrement du silo plein, en mètres. Laisser vide : la valeur de e<sub>f</sub> est reprise.', 'Eccentricity of the full silo, in metres. Leave empty: the value of e<sub>f</sub> is used.'],
  e_o: ['Excentrement de l’orifice de vidange, en mètres, par rapport à l’axe du silo.', 'Eccentricity of the outlet opening, in metres, relative to the silo axis.'],
  vidange_haut: ['Cocher si la vidange se fait par le haut du silo.', 'Tick if the silo is emptied from the top.'],
  cheminee: ['Cocher si un écoulement en cheminée interne est garanti pendant la vidange.', 'Tick if an internal funnel flow is guaranteed during discharge.'],
  forme_maintenue: ['Cocher si la forme de l’écoulement est maintenue en tête et en pied du silo.', 'Tick if the shape of the flow is maintained at the top and at the bottom of the silo.'],
  classe_imposee: ['Classe imposée par le projet, ou vide pour une classe calculée. Les classes 1 à 3 suivent le tableau 2.1.', 'Class imposed by the project, or empty for a calculated class. Classes 1 to 3 follow table 2.1.'],
  methode_localisee: ['Méthode de l’action localisée pour un silo circulaire de classe 2 : action localisée ou majoration uniforme.', 'Method for the localised action of a circular silo of class 2: localised action or uniform increase.'],

  // --- Annexe nationale et coefficients ---
  annexe: ['Annexe nationale : valeurs recommandées des coefficients, ou valeurs du Luxembourg. Les coefficients ci-dessous sont alors préremplis.', 'National annex: recommended values of the coefficients, or Luxembourg values. The coefficients below are then pre-filled.'],
  coef_capaciteClasse1: ['C<sub>1</sub>, capacité de la classe 1, en tonnes (tableau 2.1).', 'C<sub>1</sub>, capacity of class 1, in tonnes (table 2.1).'],
  coef_capaciteClasse3: ['C<sub>3</sub>, capacité au-delà de laquelle la classe 3 s’applique, en tonnes (tableau 2.1).', 'C<sub>3</sub>, capacity above which class 3 applies, in tonnes (table 2.1).'],
  coef_capaciteExcentrement: ['C<sub>e</sub>, capacité au-delà de laquelle un excentrement mène à la classe 3, en tonnes (tableau 2.1).', 'C<sub>e</sub>, capacity above which an eccentricity leads to class 3, in tonnes (table 2.1).'],
  coef_excentrementClasse3: ['Rapport e/d<sub>c</sub> au-delà duquel l’excentrement mène à la classe 3, sans dimension (tableau 2.1).', 'Ratio e/d<sub>c</sub> above which the eccentricity leads to class 3, dimensionless (table 2.1).'],
  coef_C_h_elance: ['Coefficient C<sub>h</sub> du silo élancé, éq. 5.21, sans dimension.', 'Coefficient C<sub>h</sub> of the slender silo, eq. 5.21, dimensionless.'],
  coef_C_w_elance: ['Coefficient C<sub>w</sub> du silo élancé, éq. 5.22, sans dimension.', 'Coefficient C<sub>w</sub> of the slender silo, eq. 5.22, dimensionless.'],
  coef_C_h_pente: ['Coefficient C<sub>h</sub> du silo intermédiaire à pente, éq. 5.85, sans dimension.', 'Coefficient C<sub>h</sub> of the intermediate silo with slope, eq. 5.85, dimensionless.'],
  coef_C_w_pente: ['Coefficient C<sub>w</sub> du silo intermédiaire à pente, éq. 5.86, sans dimension.', 'Coefficient C<sub>w</sub> of the intermediate silo with slope, eq. 5.86, dimensionless.'],
  coef_b_tremie: ['Coefficient b de la trémie, éq. 6.17, sans dimension.', 'Coefficient b of the hopper, eq. 6.17, dimensionless.'],
  coef_C_b: ['Coefficient C<sub>b</sub> pour la classe 2 ou 3, sans dimension (clause 6.1.2(4)).', 'Coefficient C<sub>b</sub> for class 2 or 3, dimensionless (clause 6.1.2(4)).'],
  coef_C_b_majore: ['Coefficient C<sub>b</sub> majoré, pour un matériau cohésif ou à engrènement, sans dimension (clauses 6.1.2(5) et (6)).', 'Increased coefficient C<sub>b</sub>, for a cohesive or interlocking material, dimensionless (clauses 6.1.2(5) and (6)).'],
  coef_theta_c: ['Angle θ<sub>c</sub> de la zone d’écoulement, en degrés (clause 5.2.4.2).', 'Angle theta<sub>c</sub> of the flow zone, in degrees (clause 5.2.4.2).'],
  coef_excentrementGrand: ['Rapport e/d<sub>c</sub> pour la vidange à grand excentrement, sans dimension (clause 5.2.4.1(2)).', 'Ratio e/d<sub>c</sub> for discharge with large eccentricity, dimensionless (clause 5.2.4.1(2)).'],
  coef_elancementExcentrementRemplissage: ['Élancement h<sub>c</sub>/d<sub>c</sub> au-delà duquel l’excentrement de remplissage e<sub>f</sub> s’applique, sans dimension (clause 5.2.4.1(2)).', 'Slenderness h<sub>c</sub>/d<sub>c</sub> above which the filling eccentricity e<sub>f</sub> applies, dimensionless (clause 5.2.4.1(2)).'],
  coef_minceurParoi: ['Rapport d<sub>c</sub>/t au-delà duquel la paroi est considérée comme mince, sans dimension (clause 5.2.1.4(1)).', 'Ratio d<sub>c</sub>/t above which the wall is considered thin, dimensionless (clause 5.2.1.4(1)).'],
  coef_excentrementPeuElance: ['Rapport e<sub>o</sub>/d<sub>c</sub> pour un silo peu élancé, sans dimension (clause 5.3.2.2(4)).', 'Ratio e<sub>o</sub>/d<sub>c</sub> for a low-slenderness silo, dimensionless (clause 5.3.2.2(4)).'],
  coef_k1_canal: ['Rayon relatif k<sub>1</sub> du canal d’écoulement, sans dimension (voir 5.52).', 'Relative radius k<sub>1</sub> of the flow channel, dimensionless (see 5.52).'],
  coef_k2_canal: ['Rayon relatif k<sub>2</sub> du canal d’écoulement, sans dimension (voir 5.53).', 'Relative radius k<sub>2</sub> of the flow channel, dimensionless (see 5.53).'],
  coef_k3_canal: ['Rayon relatif k<sub>3</sub> du canal d’écoulement, sans dimension (voir 5.54).', 'Relative radius k<sub>3</sub> of the flow channel, dimensionless (see 5.54).'],

  // --- Discretisation ---
  dz: ['Hauteur des bandes Δz, en mètres, qui découpent la paroi par niveaux. Plus elle est petite, plus le calcul est fin.', 'Height of the strips Δz, in metres, which split the wall into levels. A smaller value gives a finer calculation.'],
  points: ['Nombre de points des profils continus, au moins 101. Plus il est grand, plus les courbes sont précises.', 'Number of points of the continuous profiles, at least 101. A larger number gives smoother curves.'],
};

/** Texte de l'aide d'une cle, dans la langue courante ; `undefined` si la cle n'a pas d'aide. */
export function aide(cle: string): string | undefined {
  const a = AIDES[cle];
  return a ? a[langueCourante() === 'en' ? 1 : 0] : undefined;
}

/** Toutes les cles qui ont une aide. */
export const CLES_AIDE: readonly string[] = Object.keys(AIDES);
