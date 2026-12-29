/** L'élément de la page à ce sélecteur ; s'il manque ou n'en est pas un, la page est fautive. */
export function elementOf<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`la page n’a pas de ${selector}`);
  return element;
}
