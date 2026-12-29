<!-- socle: couche=backlog zone=publique -->
# T-0017 — La tour du roque contourne le roi au ras de l'échiquier, au lieu de passer par-dessus

> statut : fait · origine : J-2026-12-29-AQ · besoin : B-0002 · lu : backlog@1ce035ed · ref : ce commit

Théo : « la trajectoire de la tour pendant le roque est bizarre ». Le roi se pose, puis la tour passe
par-dessus lui, à plus de dix centimètres. ADR-0006@cfb4d352 avait écarté le contournement, parce que
la ligne droite suffisait ; le jugement de Théo rouvre ce choix, pour le roque seulement.

Piste : la tour glisse au ras de l'échiquier et contourne le roi par derrière, entre lui et le bord. La
place semble tout juste suffire ; à mesurer. Autre piste, les deux pièces en un seul mouvement, comme
une prise (ADR-0008@eefb40cc). Regarder les deux en planches avant de choisir, et l'écrire en ADR.

Aucun test n'exige plus que la tour du roque survole le roi : celui de L-0007 qui le disait mesure
maintenant une tour qui survole un roi hors du roque.

## Fait quand

- [x] un test montre qu'aux quatre roques, la tour reste au ras de l'échiquier, ne touche rien et n'en sort pas, aux réglages d'aujourd'hui comme à leurs bornes
- [x] l'agent a regardé des planches à pas fixe d'un petit et d'un grand roque, avant et après
