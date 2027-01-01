/** A refused geometry action is an actionable player notice, not a normal turn log. */
const notices = new WeakMap<object, string>();
export const actionNotice = (bout: object) => notices.get(bout);
export const clearActionNotice = (bout: object) => notices.delete(bout);
export function showActionNotice(bout: object, message: string): void {
  notices.set(bout, message);
}
