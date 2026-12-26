/** Places an open popover under its anchor, or above it when there is no room below. */
export function placeNear(anchor: HTMLElement, popover: HTMLElement) {
  const target = anchor.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = popover;
  const left = target.left + target.width / 2 - width / 2;
  const below = target.bottom + 6;
  const top = below + height > window.innerHeight ? target.top - height - 6 : below;
  popover.style.left = `${Math.max(8, Math.min(left, window.innerWidth - width - 8))}px`;
  popover.style.top = `${top}px`;
}
