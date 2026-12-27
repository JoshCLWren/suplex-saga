// One line each on a narrow phone: text that would be cut off is set smaller until it fits.
export const SMALLEST_TEXT = 10;

export function fitText(root: ParentNode, selector: string): void {
  for (const el of root.querySelectorAll<HTMLElement>(selector)) {
    if (el.scrollWidth <= el.clientWidth) continue;
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (size > SMALLEST_TEXT && el.scrollWidth > el.clientWidth) {
      size -= 0.5;
      el.style.fontSize = `${size}px`;
    }
  }
}
