export const NAVIGATION_CHANGED_EVENT = "weestoater:navigation-changed";

export function notifyNavigationChanged() {
  window.dispatchEvent(new Event(NAVIGATION_CHANGED_EVENT));
}
