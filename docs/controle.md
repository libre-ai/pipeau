# Contrôle de citation

Ce que `pipeau verify` compte, et ce qu'il efface pour comparer.

## Ce que le contrôle répond

| Cas | Réponse | Compté comme |
| --- | --- | --- |
| Citation continue exacte, trois mots ou plus, une seule occurrence, rien à trancher | trouvée | **vérifiée** |
| Fragments séparés par « […] », dans l'ordre | trouvée, le texte omis est affiché | avec coupe, à lire |
| Coupe qui n'omet que de la mise en page (rien, ou cinq points de conduite ou plus) | trouvée | comme une citation sans coupe ; le rendu garde la mention « avec coupe » |
| Trait d'union de fin de ligne ambigu, lu d'une seule façon | trouvée, la raison est affichée | à trancher |
| Première lettre de casse différente, premier mot de trois lettres au plus ou avec un chiffre | trouvée, la raison est affichée | à trancher |
| Moins de trois mots, ou plusieurs occurrences | trouvée, le nombre d'occurrences est affiché | peu discriminante |
| Proche, avec `--tolerance` | non trouvée, « approchée » : passage le plus proche et écart | introuvable (erreur) |
| Fragment de mot, de mot composé ou de nombre | non trouvée | introuvable (erreur) |

Comptent comme citations vérifiées la première ligne et, quand elle en remplit les conditions, la coupe qui n'omet que de la mise en page. « Vérifiée » atteste que le texte cité est présent dans la source, pas que l'affirmation en découle. Les états d'une citation sont : vérifiée, avec coupe, à trancher, peu discriminante, introuvable ; quand plusieurs s'appliquent, elle est comptée dans le premier de cet ordre : avec coupe, à trancher, peu discriminante, et toutes les raisons sont affichées. Les états d'une affirmation sont : vérifiée, à lire, refusée ; ceux d'un rapport : accepté, à lire, rejeté. Une affirmation dont la citation n'est pas vérifiée, ou dont aucun passage de preuve ne l'est alors qu'elle en a, est **à lire**. Un rapport qui en contient une n'est pas « accepté » : son verdict est « À LIRE » (`verify` rend le code 3, ni 0 ni 1), et le rendu le dit sur chaque affirmation concernée. Conséquence : un passage exact de moins de trois mots, ou répété, ne suffit pas ; trois mots lus une seule fois suffisent.

**Seuil** : une citation de moins de trois mots est « peu discriminante », même lue une seule fois ; à partir de trois mots, elle ne l'est que répétée. Un mot composé ou élidé compte pour un, un signe isolé pour aucun. Trois mots est une convention : « guidelines shall », lu une fois, précédait « not apply », et une citation plus longue peut taire de même la suite.

Une coupe qui omet du texte n'est jamais vérifiée : ni borne de taille ni liste de négations ne garantirait le sens.

## Ce qu'une comparaison efface

Liste complète. Critère : aucune règle n'efface un caractère de contenu.

| Règle | Exemple |
| --- | --- |
| Accents en forme composée (NFC) | « é » écrit en deux caractères vaut « é » |
| Ligatures et formes pleine chasse | « ﬁche » vaut « fiche » |
| Trait d'union conditionnel, espace de largeur nulle, gluon de mots, marque d'ordre des octets | invisibles à la lecture |
| Espaces et retours à la ligne | deux lignes d'un PDF valent une phrase |
| Première lettre de la citation, et de chaque fragment après une coupe | « le service » retrouve « Le service » ; jamais si la lettre suivante est une capitale (« MW », « US ») ; « à trancher » si le premier mot a trois lettres au plus ou un chiffre (« mb », « Mb ») |
| Forme des apostrophes | « l’IA » vaut « l'IA » |
| Forme des guillemets, espace intérieure des « » | « “top 10” » vaut « "top 10" » ; « top 10 » sans guillemets ne vaut pas |
| Guillemets qui entourent toute la citation | ceux de qui cite, pas ceux de la source |
| Forme des tirets et du signe moins, points de suspension | « – » peut être saisi « - », « … » « ... » |
| Puce en tête de ligne | « ● Encourage » vaut « Encourage » |
| Deux glyphes illisibles de codes voisins en paire | parenthèses d'une police sans table : « (C2PA) » ou « C2PA » |
| Appel de note, reconnu à la composition du PDF (petit, surélevé, collé à un mot) | « euros¹⁸ » peut être cité « euros » |
| Trait d'union de fin de ligne, quand il coupe un mot | « confiden-/tialité » retrouve « confidentialité » : vérifié si le document écrit ce mot ailleurs, « à trancher » sinon |
| « ; » ajouté par la citation à la fin d'un élément de liste (ajout toléré, rien n'est effacé) | « Speed up; Accelerate » pour deux lignes d'une liste |

**Trait d'union de fin de ligne.** La graphie est certaine quand le document écrit ailleurs une seule des deux formes en cours de ligne, ou quand l'orthographe la fixe (chiffre, capitale après une minuscule, même voyelle des deux côtés d'un long premier élément, mot déjà composé de part et d'autre). Sinon les deux graphies sont retrouvées, « à trancher », sauf si la citation reproduit la coupure de ligne.

Deux règles reposent encore sur une inférence, et peuvent se tromper sur un document donné sans que rien ne le signale :

- **appel de note** : un exposant écrit petit et surélevé après un mot d'au moins trois lettres (« mètres² » composé ainsi) serait pris pour un appel ;
- **glyphes illisibles** : ils sont supposés être des parenthèses parce que leurs codes se suivent.

Ne s'effacent pas : la casse ailleurs qu'en première lettre (« mW » et « MW »), les guillemets (« le “meilleur” outil »), les exposants et fractions (« m² », « 10⁶ »), les chiffres collés à un mot (« Covid19 »), les liants de mots (U+200C, U+200D), une puce au milieu d'une ligne.

## Limites connues

- au-delà de trois lettres, la casse de la première lettre est tolérée sans signalement ;
- une graphie tenue pour certaine parce que le document l'écrit ailleurs (« recover ») peut ne pas être celle du mot coupé (« re-cover ») ;
- l'élision compte comme un mot : « L'outil » cité pour « l'outil » est « à trancher » ;
- des titres en capitales doivent être cités en capitales ; une citation recomposée en minuscules est refusée ;
- un document ingéré avant cette version ne porte pas ses appels de note : il faut le réingérer ;
- le contrôle ne regarde pas ce qui précède ou suit la citation : une citation vérifiée peut taire la phrase qui la nie.
