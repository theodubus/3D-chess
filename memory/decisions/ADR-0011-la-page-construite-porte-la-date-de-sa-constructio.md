<!-- socle: couche=decisions zone=publique -->
# ADR-0011 — La page construite porte la date de sa construction, et la compare à celle qui est en ligne

> statut : acceptée · date : 2026-12-29 · lu : decisions@349a3bc6

## Contexte

Théo a jugé deux fois l'ancienne page en croyant voir la nouvelle (T-0018@5f6f6442). GitHub Pages dit au
navigateur de garder la page dix minutes, et ne laisse pas régler cette durée ; un onglet laissé ouvert
garde la sienne sans fin.

## Décision

- La construction écrit dans `index.html` le moment où elle a lieu (`vite.config.ts`). Le panneau le
  montre, à l'heure de Paris, au-dessus de « Code source ». Une date plutôt que le numéro d'un commit :
  Théo peut la comparer à ce que l'agent lui annonce.
- À l'ouverture, et chaque fois qu'on revient à l'onglet, la page relit sa propre adresse en ligne, sans
  passer par ce que le navigateur garde. Si la date lue est plus récente que la sienne, elle propose de
  recharger. Elle ne recharge jamais d'elle-même : une partie est peut-être en cours.
- Une lecture qui échoue, une page sans date ou une date plus ancienne ne disent rien.
- La page de développement n'a pas de date, et ne vérifie rien.

## Conséquences

Chaque publication est une version nouvelle, même si rien n'y change à l'œil. La vérification relit trois
kilo-octets. Pour revenir en arrière, il suffit que la construction n'écrive plus la date.
