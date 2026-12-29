import { elementOf } from './element';

/** Le moment où cette page a été construite, tel que `vite.config.ts` l'y écrit. */
function builtAt(page: Document): string | undefined {
  return page.querySelector<HTMLMetaElement>('meta[name="built-at"]')?.content;
}

/**
 * Dit dans le panneau de quand date la page, et propose de la recharger dès qu'une plus
 * récente est en ligne : le navigateur garde l'ancienne dix minutes, durée que GitHub
 * Pages ne laisse pas régler, et un onglet resté ouvert la garde sans fin.
 */
export function watchVersion(): void {
  const opened = builtAt(document);
  // La page de développement n'est pas construite, et se recharge d'elle-même.
  if (!opened) return;

  const date = new Date(opened).toLocaleString('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Paris',
  });
  elementOf('#version', HTMLElement).textContent = `Version du ${date}`;
  elementOf('#reload', HTMLButtonElement).addEventListener('click', () => {
    location.reload();
  });

  const check = async () => {
    try {
      const answer = await fetch(location.href, { cache: 'reload' });
      const online = builtAt(new DOMParser().parseFromString(await answer.text(), 'text/html'));
      if (online && online > opened) elementOf('#update', HTMLElement).hidden = false;
    } catch {
      // Hors ligne, la page marche encore : il n'y a rien à dire.
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void check();
  });
  void check();
}
