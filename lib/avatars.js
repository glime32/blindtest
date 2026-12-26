// Douze instruments avec une tête, un par joueur.
const Avatars = (() => {
  const oeil = (x, y, r = 10, dx = 2, dy = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + dx}" cy="${y + dy}" r="${r * 0.52}" fill="#111"/>`;
  const yeux = (x1, x2, y, r, dx, dy) => oeil(x1, y, r, dx, dy) + oeil(x2, y, r, dx, dy);
  const trait = (d, l = 5) => `<path d="${d}" fill="none" stroke="#111" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ombre = 'fill="#000" fill-opacity=".22"';
  const l = [
    ["#ff5a3c", c => `<circle cx="50" cy="50" r="45" fill="${c}"/><g fill="none" stroke="#000" stroke-opacity=".2" stroke-width="2.5"><circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="31"/></g>${yeux(35, 65, 43, 11)}${trait("M34 64q16 15 32 0")}`],
    ["#ffc531", c => `<rect x="4" y="18" width="92" height="64" rx="10" fill="${c}"/><rect x="14" y="28" width="72" height="30" rx="15" ${ombre}/>${yeux(30, 70, 43, 11, 0, 2)}<path d="M24 82l6-14h40l6 14z" ${ombre}/>${trait("M42 73h16", 4.5)}`],
    ["#4cc3ff", c => `<path d="M35 56h30l-6 40H41z" fill="${c}"/><path d="M35 56h30l-6 40H41z" ${ombre}/><circle cx="50" cy="35" r="32" fill="${c}"/><rect x="24" y="57" width="52" height="9" rx="4.5" fill="${c}"/>${yeux(38, 62, 30, 10, -2, 1)}<ellipse cx="50" cy="49" rx="7" ry="6" fill="#111"/>`],
    ["#a6e34a", c => `<rect x="16" y="4" width="68" height="92" rx="12" fill="${c}"/>${oeil(50, 30, 16, 3, 2)}<circle cx="50" cy="70" r="20" ${ombre}/><circle cx="50" cy="70" r="13" fill="#111"/><path d="M41 76q9-6 18 0a11 11 0 0 1-18 0z" fill="#ff5a6e"/>`],
    ["#ff8cc6", c => `<path d="M50 96C28 80 5 46 11 25 16 4 84 4 89 25 95 46 72 80 50 96z" fill="${c}"/>${yeux(35, 65, 36, 11, 1, -2)}${trait("M40 58q10 8 20 0")}`],
    ["#2ed3b7", c => `<path d="M8 32v42c0 10 19 18 42 18s42-8 42-18V32z" fill="${c}"/><path d="M8 68c0 10 19 18 42 18s42-8 42-18v7c0 10-19 18-42 18S8 85 8 75z" ${ombre}/><ellipse cx="50" cy="31" rx="42" ry="15" fill="#fff"/><ellipse cx="50" cy="31" rx="42" ry="15" fill="${c}" fill-opacity=".3"/><path d="M20 6l22 24M80 6L58 30" stroke="#fff" stroke-width="5" stroke-linecap="round"/>${yeux(35, 65, 56, 9)}${trait("M40 73h20")}`],
    ["#ff9838", c => `<circle cx="50" cy="55" r="34" fill="${c}"/><path d="M14 56C10 2 90 2 86 56" fill="none" stroke="#fff" stroke-width="8"/><rect x="3" y="44" width="20" height="32" rx="9" fill="#fff"/><rect x="77" y="44" width="20" height="32" rx="9" fill="#fff"/>${trait("M31 51q6-7 12 0M57 51q6-7 12 0")}${trait("M37 67q13 13 26 0")}`],
    ["#5b8cff", c => `<path d="M60 8h9c3 12 23 14 23 34-6-11-15-12-23-13v40h-9z" fill="${c}"/><ellipse cx="38" cy="66" rx="33" ry="27" fill="${c}"/>${yeux(27, 50, 60, 9, 1, 1)}${trait("M27 76q11 9 22 0")}`],
    ["#f4e6c8", c => `<path d="M24 28L70 5" stroke="${c}" stroke-width="5" stroke-linecap="round"/><circle cx="71" cy="6" r="5" fill="${c}"/><rect x="4" y="27" width="92" height="62" rx="13" fill="${c}"/><circle cx="29" cy="54" r="18" ${ombre}/><circle cx="71" cy="54" r="18" ${ombre}/>${yeux(29, 71, 54, 12, 0, -2)}${trait("M38 79h24", 5)}`],
    ["#c9d1d9", c => `<circle cx="50" cy="86" r="10" fill="#ff5a6e"/><path d="M50 6c24 0 28 22 29 42 1 14 7 22 15 30 2 4 0 7-4 7H10c-4 0-6-3-4-7 8-8 14-16 15-30C22 28 26 6 50 6z" fill="${c}"/>${yeux(39, 61, 42, 9, 0, 2)}${trait("M38 63q12 8 24 0")}`],
    ["#ef3e5b", c => `<rect x="7" y="10" width="86" height="80" rx="16" fill="${c}"/>${yeux(34, 66, 36, 12, 2, 2)}<path d="M15 58h70v14a10 10 0 0 1-10 10H25a10 10 0 0 1-10-10z" fill="#fff"/><path d="M32.5 58v24M50 58v24M67.5 58v24" stroke="#111" stroke-width="2.5"/><path d="M28 58h9v13h-9zM45.5 58h9v13h-9zM63 58h9v13h-9z" fill="#111"/>`],
    ["#b8f2d0", c => `<path d="M38 6h24l24 86a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill="${c}"/><path d="M19 78h62l5 14a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" ${ombre}/><path d="M50 80L74 8" stroke="#ff5a3c" stroke-width="4" stroke-linecap="round"/><circle cx="69" cy="23" r="7" fill="#ff5a3c"/>${yeux(38, 60, 48, 9, -2, 1)}${trait("M38 65q9 6 18 0")}`],
  ];
  return {
    nombre: l.length,
    couleur: n => (l[n] || l[0])[0],
    dessin: n => { const [c, f] = l[n] || l[0]; return `<svg class="avatar" viewBox="0 0 100 100" aria-hidden="true">${f(c)}</svg>`; },
  };
})();
