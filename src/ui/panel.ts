import { elementOf } from './element';

/** Un volet de la page, `#…-panel`, que `#…-open` ouvre et referme, et que `#…-close` ferme. */
export class Panel {
  private readonly opener: HTMLButtonElement;
  private readonly element: HTMLElement;

  /** `first` reçoit le clavier à l'ouverture. */
  constructor(
    name: 'pgn' | 'live',
    private readonly first: HTMLElement,
    private readonly onToggle: () => void,
  ) {
    this.opener = elementOf(`#${name}-open`, HTMLButtonElement);
    this.element = elementOf(`#${name}-panel`, HTMLElement);
    this.opener.addEventListener('click', () => {
      this.toggle(this.element.hasAttribute('hidden'));
    });
    elementOf(`#${name}-close`, HTMLButtonElement).addEventListener('click', () => {
      this.toggle(false);
    });
  }

  toggle(open: boolean): void {
    // Un seul volet à la fois : deux ne laisseraient rien voir de la scène sur un téléphone.
    if (open) document.querySelector<HTMLButtonElement>('[aria-controls][aria-expanded="true"]')?.click();
    this.element.hidden = !open;
    this.opener.setAttribute('aria-expanded', String(open));
    this.opener.focus();
    // Au doigt, viser un texte ouvrirait le clavier, par-dessus le reste du volet.
    if (open && !window.matchMedia('(pointer: coarse)').matches) this.first.focus();
    this.onToggle();
  }
}
