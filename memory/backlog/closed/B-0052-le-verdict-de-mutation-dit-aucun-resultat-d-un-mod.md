<!-- socle: couche=backlog zone=publique -->
# B-0052 — Le verdict de mutation dit « aucun résultat » d'un module sans aucun mutant, et reste rouge pour toujours

> statut : fait · origine : J-2027-01-01-R · pour : socle · lu : backlog@422dbbc6 · ref : ce commit

Un module TypeScript qui n'a que des types et un import n'a rien à muter :

```ts
import values from './settings.json';
export interface Settings { speed: number }
export const SETTINGS: Settings = values;
```

Stryker ne crée aucun mutant, et n'écrit pas le fichier dans `mutation.json`. Son plafond, `"src/settings.ts" = { max = 0 }`, avait été écrit à la main le jour où le fichier est né, sans balayage. `socle mutation-run` rend alors : « src/settings.ts : aucun résultat — le balayage n'a pas tourné sur ce module », et le balayage entier est rouge.

Attendu : que le verdict distingue un module que le balayage n'a pas lu d'un module lu où il n'y a rien à muter, et le dise en avertissement ; ou que le cliquet laisse retirer un plafond nul dont le module n'a aucun mutant. Aujourd'hui, retirer la ligne est un assouplissement, qui demande une décision humaine.

Ce que ça coûte : un balayage de quatre heures reste rouge chaque semaine, et ouvre une issue, quoi que fassent les essais.

Vu avec le socle 0.7.0.

## Satisfait quand

- [x] l'humain a envoyé l'issue
