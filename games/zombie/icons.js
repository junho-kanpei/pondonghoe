// 직접 그린 아이템 그림
const s = body => `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#16120f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const ICONS = {
  dmg: s('<circle cx="32" cy="34" r="19" fill="#ff5a1f"/><path d="M24 28c2-5 7-7 11-6" stroke="#fff1d6"/><path d="M32 4v7M8 12l6 6M56 12l-6 6"/>'),
  mag: s('<rect x="18" y="12" width="28" height="42" rx="9" fill="#bfeaff"/><path d="M22 12h20" stroke-width="8"/><g fill="#ffc21a"><circle cx="27" cy="46" r="5"/><circle cx="38" cy="44" r="5"/><circle cx="28" cy="34" r="5"/><circle cx="38" cy="32" r="5"/></g>'),
  hand: s('<path d="M20 58V30l-7-7c-3-4 2-8 6-5l7 7V10c0-5 7-5 7 0v14-17c0-5 7-5 7 0v18-13c0-5 7-5 7 0v26c0 12-6 20-14 20z" fill="#ffc21a"/><path d="M4 38h7M2 47h10M5 56h8"/>'),
  auto: s('<g fill="#ffc21a"><circle cx="13" cy="46" r="8"/><circle cx="31" cy="33" r="8"/><circle cx="50" cy="19" r="9"/></g><path d="M3 32l10-7M20 19l10-7M27 53l10-7M45 40l10-7"/>'),
  pierce: s('<rect x="14" y="10" width="10" height="44" rx="4" fill="#8ccf57"/><rect x="36" y="10" width="10" height="44" rx="4" fill="#8ccf57"/><path d="M3 32h50" stroke="#ff5a1f" stroke-width="7"/><path d="M48 22l12 10-12 10z" fill="#ff5a1f"/>'),
  boom: s('<path d="M32 3l6 13 13-7-5 14 15 4-13 8 9 13-15-3-1 16-10-12-11 11 0-15-15 2 9-12L2 27l15-4-6-14 14 7z" fill="#ffc21a"/><circle cx="32" cy="31" r="9" fill="#ff5a1f"/>'),
  ice: s('<path d="M32 5v54M9 18l46 28M55 18L9 46" stroke="#16120f" stroke-width="10"/><path d="M32 5v54M9 18l46 28M55 18L9 46M25 9l7 7 7-7M25 55l7-7 7 7" stroke="#5cc8ff" stroke-width="5"/>'),
  zap: s('<path d="M37 3L11 37h17l-6 24 30-37H34z" fill="#ffe14a"/>'),
  snack: s('<path d="M14 24h36l-4 35H18z" fill="#ff5a1f"/><path d="M22 24c0-18 20-18 20 0"/><path d="M32 34v14M25 41h14" stroke="#fff1d6" stroke-width="6"/>'),
  body: s('<path d="M32 5c9 6 16 8 24 8 1 24-6 38-24 47C14 51 7 37 8 13c8 0 15-2 24-8z" fill="#5cc8ff"/><path d="M22 32l8 8 14-16" stroke="#fff" stroke-width="7"/>'),
  heal: s('<rect x="7" y="16" width="50" height="38" rx="7" fill="#fff1d6"/><path d="M23 16v-7h18v7"/><path d="M32 25v20M22 35h20" stroke="#ff2d2d" stroke-width="8"/>'),
  bomb: s('<circle cx="28" cy="38" r="20" fill="#2b2622"/><path d="M41 23l7-8c4-4 8-2 9 2"/><path d="M57 9v-5M61 20l2 2M50 8l-3-3" stroke="#ff5a1f"/><path d="M17 34c2-6 6-8 10-8" stroke="#fff1d6"/>'),
  life: s('<path d="M32 58C6 40 2 26 8 16c6-10 19-8 24 3 5-11 18-13 24-3 6 10 2 24-24 42z" fill="#ff4d6d"/><path d="M12 33h10l5-9 8 17 5-8h12" stroke="#fff"/>'),
};
