/** Balises autorisées pour l'affichage d'un texte enrichi (même liste blanche que le serveur). */
const ALLOWED_TAGS = new Set(['P', 'BR', 'STRONG', 'EM', 'B', 'I', 'H2', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A']);
/** Balises retirées avec tout leur contenu. */
const DROPPED_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'NOSCRIPT']);
const SAFE_HREF = /^(https?:\/\/|mailto:)/i;

/**
 * Second filtre côté client avant tout rendu HTML : ne garde que la liste blanche, les liens
 * http(s)/mailto, et retire le reste. Le serveur nettoie déjà à l'enregistrement (défense en profondeur).
 */
export function sanitizeRichText(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;

  const clean = (parent: Element) => {
    for (const node of Array.from(parent.childNodes)) {
      if (node.nodeType === Node.TEXT_NODE) continue;
      if (node.nodeType !== Node.ELEMENT_NODE) {
        node.remove();
        continue;
      }
      const element = node as Element;
      if (DROPPED_TAGS.has(element.tagName)) {
        element.remove();
        continue;
      }
      clean(element);
      if (!ALLOWED_TAGS.has(element.tagName)) {
        element.replaceWith(...Array.from(element.childNodes));
        continue;
      }
      const href = (element.getAttribute('href') ?? '').trim();
      for (const attribute of Array.from(element.attributes)) {
        element.removeAttribute(attribute.name);
      }
      if (element.tagName === 'A' && SAFE_HREF.test(href)) {
        element.setAttribute('href', href);
        element.setAttribute('rel', 'noopener noreferrer');
        element.setAttribute('target', '_blank');
      }
    }
  };

  clean(template.content as unknown as Element);
  const container = document.createElement('div');
  container.appendChild(template.content.cloneNode(true));
  return container.innerHTML;
}
