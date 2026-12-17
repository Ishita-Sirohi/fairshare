/*
 * FairShare – animated trip background
 * ------------------------------------
 * One hand-drawn SVG: sunset sky, plane on a dotted trip route, mountains,
 * monuments (Delhi, Agra, Paris, Berlin, London), a café, a beach, and a road
 * with a scooty, an auto and a car full of friends.
 *
 * Interactions:
 *   • move the mouse  -> layers shift at different speeds (parallax depth)
 *   • click a vehicle -> it honks and zooms ahead
 *   • the road sign   -> shows the current group as the "next stop"
 *
 * Animations use CSS transforms (cheap for the GPU) and pause for users who
 * prefer reduced motion.
 */
(function () {
  'use strict';

  const host = document.getElementById('scene');
  if (!host) return;

  const INK = '#0d0a1a';

  // Seeded random numbers so the stars land in the same place every visit
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---------- Small drawing helpers (return SVG strings) ----------
  const stars = Array.from({ length: 110 }, () => {
    const x = Math.round(-100 + rand() * 1800);
    const y = Math.round(-40 + rand() * 420);
    const r = (0.7 + rand() * 1.9).toFixed(1);
    const delay = (rand() * 4).toFixed(2);
    return `<circle class="star" cx="${x}" cy="${y}" r="${r}" style="animation-delay:-${delay}s"/>`;
  }).join('') + [[180, 60], [520, 30], [940, 90], [1240, 40], [1480, 130], [700, 160], [60, 250]].map(([x, y], i) =>
    `<path class="sparkle" style="animation-delay:-${i * 0.7}s" d="M${x} ${y - 9} L${x + 2} ${y - 2} L${x + 9} ${y} L${x + 2} ${y + 2} L${x} ${y + 9} L${x - 2} ${y + 2} L${x - 9} ${y} L${x - 2} ${y - 2} Z"/>`
  ).join('');

  // Sun rays for the sunrise
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const w = 0.07;
    const p = (ang, rad) => `${(800 + Math.cos(ang) * rad).toFixed(1)},${(585 + Math.sin(ang) * rad).toFixed(1)}`;
    const len = i % 2 ? 150 : 185;
    return `<polygon points="${p(a - w, 96)} ${p(a, len)} ${p(a + w, 96)}"/>`;
  }).join('');

  const snowCap = (x, y) =>
    `<polygon points="${x},${y} ${x - 30},${y + 28} ${x - 14},${y + 21} ${x - 4},${y + 31} ${x + 8},${y + 20} ${x + 30},${y + 28}" fill="#f3ecff" opacity="0.85"/>`;

  const pine = (x, y, s, delay) => `
    <g class="tree" style="animation-delay:-${delay}s">
      <rect x="${x - 3 * s}" y="${y - 12 * s}" width="${6 * s}" height="${12 * s}" fill="#5b3a29"/>
      <polygon points="${x},${y - 58 * s} ${x - 22 * s},${y - 10 * s} ${x + 22 * s},${y - 10 * s}" fill="#2a9d6f" stroke="${INK}" stroke-width="2"/>
      <polygon points="${x},${y - 76 * s} ${x - 16 * s},${y - 36 * s} ${x + 16 * s},${y - 36 * s}" fill="#38b884" stroke="${INK}" stroke-width="2"/>
    </g>`;

  const roundTree = (x, y, s, delay) => `
    <g class="tree" style="animation-delay:-${delay}s">
      <rect x="${x - 4 * s}" y="${y - 30 * s}" width="${8 * s}" height="${30 * s}" fill="#6b4226" stroke="${INK}" stroke-width="2"/>
      <circle cx="${x}" cy="${y - 48 * s}" r="${24 * s}" fill="#2fbf71" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="${x - 14 * s}" cy="${y - 38 * s}" r="${14 * s}" fill="#38d07f"/>
      <circle cx="${x + 9 * s}" cy="${y - 58 * s}" r="${8 * s}" fill="#5fe39a" opacity="0.8"/>
    </g>`;

  const palm = (x, y, delay) => `
    <g class="palm" style="animation-delay:-${delay}s">
      <path d="M${x} ${y} C${x - 4} ${y - 40} ${x + 2} ${y - 70} ${x + 16} ${y - 102}" stroke="#8b5a2b" stroke-width="11" fill="none" stroke-linecap="round"/>
      <path d="M${x} ${y} C${x - 4} ${y - 40} ${x + 2} ${y - 70} ${x + 16} ${y - 102}" stroke="${INK}" stroke-width="2" fill="none" stroke-dasharray="3 9"/>
      <g fill="#2fbf71" stroke="${INK}" stroke-width="2">
        <path d="M${x + 16} ${y - 102} C${x - 10} ${y - 120} ${x - 35} ${y - 115} ${x - 50} ${y - 98} C${x - 25} ${y - 110} ${x - 5} ${y - 108} ${x + 16} ${y - 102}Z"/>
        <path d="M${x + 16} ${y - 102} C${x + 40} ${y - 122} ${x + 68} ${y - 118} ${x + 82} ${y - 100} C${x + 58} ${y - 110} ${x + 38} ${y - 108} ${x + 16} ${y - 102}Z"/>
        <path d="M${x + 16} ${y - 102} C${x} ${y - 130} ${x + 5} ${y - 146} ${x + 18} ${y - 155} C${x + 16} ${y - 135} ${x + 18} ${y - 120} ${x + 16} ${y - 102}Z"/>
        <path d="M${x + 16} ${y - 102} C${x + 30} ${y - 128} ${x + 50} ${y - 138} ${x + 66} ${y - 136} C${x + 48} ${y - 125} ${x + 34} ${y - 114} ${x + 16} ${y - 102}Z"/>
        <path d="M${x + 16} ${y - 102} C${x - 2} ${y - 120} ${x - 22} ${y - 130} ${x - 38} ${y - 128} C${x - 20} ${y - 118} ${x - 2} ${y - 110} ${x + 16} ${y - 102}Z"/>
      </g>
      <circle cx="${x + 12}" cy="${y - 98}" r="5" fill="#6b4226"/><circle cx="${x + 21}" cy="${y - 97}" r="5" fill="#7a4d2b"/>
    </g>`;

  const pin = (x, y, color, label, delay) => `
    <g class="pin" style="animation-delay:-${delay}s">
      <path d="M${x} ${y + 26} C${x - 15} ${y + 8} ${x - 13} ${y - 10} ${x} ${y - 10} C${x + 13} ${y - 10} ${x + 15} ${y + 8} ${x} ${y + 26}Z" fill="${color}" stroke="${INK}" stroke-width="3"/>
      <circle cx="${x}" cy="${y + 3}" r="5" fill="${INK}"/>
      <text x="${x}" y="${y - 17}" class="pin-label">${label}</text>
    </g>`;

  const wheel = (cx, cy, r) => `
    <g class="wheel">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="#1b1530" stroke="#d9d4ea" stroke-width="3"/>
      <line x1="${cx - r + 4}" y1="${cy}" x2="${cx + r - 4}" y2="${cy}" stroke="#d9d4ea" stroke-width="2"/>
      <line x1="${cx}" y1="${cy - r + 4}" x2="${cx}" y2="${cy + r - 4}" stroke="#d9d4ea" stroke-width="2"/>
      <circle cx="${cx}" cy="${cy}" r="3" fill="#ffd166"/>
    </g>`;

  const bubble = (y) => `
    <g class="bubble">
      <rect class="bubble-box" x="-60" y="${y}" width="120" height="34" rx="12" fill="#fff" stroke="${INK}" stroke-width="3"/>
      <path d="M-9 ${y + 33} L0 ${y + 46} L9 ${y + 33}" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <rect x="-8" y="${y + 29}" width="16" height="5" fill="#fff"/>
      <text class="bubble-text" x="0" y="${y + 23}"></text>
    </g>`;

  // Awning stripes + scallops for the café
  let awning = '';
  for (let i = 0; i < 8; i++) {
    const x = 60 + i * 28.75;
    const color = i % 2 ? '#fff4e6' : '#ef476f';
    awning += `<rect x="${x}" y="666" width="28.75" height="24" fill="${color}"/>`;
    awning += `<path d="M${x} 689 a14.375 14.375 0 0 0 28.75 0 Z" fill="${color}" stroke="${INK}" stroke-width="2"/>`;
  }

  let gateColumns = '';
  for (let i = 0; i < 6; i++) gateColumns += `<rect x="${1199 + i * 19.6}" y="602" width="8" height="50"/>`;

  const clouds = [
    { y: 120, s: 1.2, dur: 95, delay: 10 },
    { y: 200, s: 0.8, dur: 120, delay: 70 },
    { y: 70, s: 0.9, dur: 110, delay: 45 },
    { y: 260, s: 1.4, dur: 140, delay: 100 },
  ].map((c) => `
    <g class="cloud" style="animation-duration:${c.dur}s;animation-delay:-${c.delay}s">
      <g transform="translate(0 ${c.y}) scale(${c.s})">
        <ellipse cx="0" cy="0" rx="55" ry="18"/><ellipse cx="-24" cy="-10" rx="28" ry="20"/>
        <ellipse cx="14" cy="-18" rx="30" ry="25"/><ellipse cx="42" cy="-4" rx="24" ry="15"/>
      </g>
    </g>`).join('');

  // ---------- The scene ----------
  host.innerHTML = `
<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#010103"/>
      <stop offset="0.25" stop-color="#05040f"/>
      <stop offset="0.45" stop-color="#140f33"/>
      <stop offset="0.65" stop-color="#2a1f5c"/>
      <stop offset="0.85" stop-color="#3b2a6e"/>
    </linearGradient>
    <linearGradient id="dawnGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.35" stop-color="#3a2a74" stop-opacity="0"/>
      <stop offset="0.55" stop-color="#7a3f8f" stop-opacity="0.55"/>
      <stop offset="0.68" stop-color="#d0568a"/>
      <stop offset="0.8" stop-color="#ff8a6b"/>
      <stop offset="0.9" stop-color="#ffc387"/>
    </linearGradient>
    <radialGradient id="sunGlow">
      <stop offset="0" stop-color="#ffe29a" stop-opacity="0.9"/>
      <stop offset="0.35" stop-color="#ffb37a" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#ff8a6b" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="seaGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4cc9f0"/>
      <stop offset="1" stop-color="#2a7fc4"/>
    </linearGradient>
    <clipPath id="seaClip"><path d="M1140 712 C1300 700 1450 704 1720 698 L1720 790 L1140 790 Z"/></clipPath>
    <linearGradient id="shootGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <path id="flightPath" d="M-160 250 C200 130 430 330 720 210 S1210 100 1780 240"/>
  </defs>

  <rect x="-200" y="-50" width="2000" height="1000" fill="url(#skyGrad)"/>
  <!-- Dawn colours fade in as the sun rises -->
  <rect class="dawn" x="-200" y="-50" width="2000" height="1000" fill="url(#dawnGrad)"/>

  <g class="layer" data-depth="2">
    ${stars}
    <g class="shooting-star"><line x1="0" y1="0" x2="-120" y2="-40" stroke="url(#shootGrad)" stroke-width="3" stroke-linecap="round"/><circle r="3" fill="#fff"/></g>
    <g transform="translate(620 -10)"><g class="shooting-star second"><line x1="0" y1="0" x2="-90" y2="-30" stroke="url(#shootGrad)" stroke-width="2.5" stroke-linecap="round"/><circle r="2.5" fill="#fff"/></g></g>
  </g>

  <g class="layer" data-depth="3">
    <!-- Sunrise: the whole group slides up from behind the mountains on page load -->
    <g class="sun-rise">
      <circle class="sun-glow" cx="800" cy="585" r="290" fill="url(#sunGlow)"/>
      <g class="sun-rays" fill="#ffd166" opacity="0.55">${rays}</g>
      <circle cx="800" cy="585" r="82" fill="#ffd166" stroke="${INK}" stroke-width="4"/>
      <circle cx="775" cy="560" r="18" fill="#fff3c4" opacity="0.6"/>
    </g>
  </g>

  <g class="layer" data-depth="5">
    <g class="clouds" fill="#ffd9ec" opacity="0.38">${clouds}</g>
    <g class="birds" fill="none" stroke="#2b2050" stroke-width="3" stroke-linecap="round">
      <path class="bird" d="M0 140 q8 -8 16 0 q8 -8 16 0"/>
      <path class="bird" style="animation-delay:-0.3s" d="M40 120 q6 -6 12 0 q6 -6 12 0"/>
      <path class="bird" style="animation-delay:-0.6s" d="M-30 110 q6 -6 12 0 q6 -6 12 0"/>
    </g>
  </g>

  <g class="layer" data-depth="7">
    <use href="#flightPath" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="3" stroke-dasharray="2 14" stroke-linecap="round"/>
    <g class="plane">
      <animateMotion dur="28s" repeatCount="indefinite" rotate="auto"><mpath href="#flightPath"/></animateMotion>
      <line x1="-32" y1="0" x2="-62" y2="0" stroke="#fff" stroke-width="2"/>
      <rect x="-178" y="-14" width="116" height="28" rx="6" fill="#ffd166" stroke="${INK}" stroke-width="2.5"/>
      <text x="-120" y="6" class="banner-text">FairShare ✈</text>
      <path d="M-32 -7 L22 -7 C34 -7 42 0 42 0 C42 0 34 7 22 7 L-32 7 Z" fill="#fff" stroke="${INK}" stroke-width="2.5"/>
      <path d="M-4 -2 L-18 -26 L-8 -26 L12 -2 Z" fill="#ef476f" stroke="${INK}" stroke-width="2.5"/>
      <path d="M-32 -6 L-42 -22 L-33 -22 L-22 -6 Z" fill="#ef476f" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="4" cy="0" r="2.2" fill="#4cc9f0"/><circle cx="12" cy="0" r="2.2" fill="#4cc9f0"/><circle cx="20" cy="0" r="2.2" fill="#4cc9f0"/>
    </g>
  </g>

  <g class="layer" data-depth="9">
    <path d="M-150 680 L-150 500 L0 520 L110 430 L190 480 L300 370 L420 470 L520 420 L620 500 L720 560 L800 572 L880 560 L980 490 L1090 400 L1180 460 L1290 380 L1400 470 L1500 420 L1600 470 L1750 450 L1750 680 Z"
      fill="#4a3a8c" stroke="${INK}" stroke-width="3"/>
    ${snowCap(110, 430)}${snowCap(300, 370)}${snowCap(1090, 400)}${snowCap(1290, 380)}${snowCap(1500, 420)}
    <path d="M-150 680 L-150 590 L60 560 L180 600 L260 560 L380 610 L470 580 L620 620 L760 640 L900 630 L1000 600 L1120 620 L1220 580 L1340 610 L1450 575 L1580 600 L1750 580 L1750 680 Z"
      fill="#3a2d73" stroke="${INK}" stroke-width="3"/>
  </g>

  <g class="layer" data-depth="12">
    <g class="monuments" fill="#2a1f5c" stroke="${INK}" stroke-width="2.5">
      <!-- India Gate, Delhi -->
      <path d="M290 668 V585 H370 V668 H350 V627 A20 20 0 0 0 310 627 V668 Z"/>
      <rect x="284" y="575" width="92" height="12" rx="2"/>
      <rect x="300" y="560" width="60" height="16"/>
      <path d="M314 560 Q330 538 346 560 Z"/>
      <!-- Taj Mahal, Agra -->
      <rect x="470" y="652" width="180" height="16"/>
      <rect x="515" y="600" width="90" height="52"/>
      <path d="M540 652 V624 A20 20 0 0 1 580 624 V652 Z" fill="#ffd166" fill-opacity="0.45"/>
      <path d="M522 600 C522 548 545 532 560 526 C575 532 598 548 598 600 Z"/>
      <rect x="558" y="506" width="4" height="22"/><circle cx="560" cy="504" r="4"/>
      <path d="M510 600 C510 584 528 584 528 600Z"/><path d="M592 600 C592 584 610 584 610 600Z"/>
      <rect x="478" y="572" width="9" height="80"/><path d="M474 574 Q482.5 556 491 574Z"/>
      <rect x="633" y="572" width="9" height="80"/><path d="M629 574 Q637.5 556 646 574Z"/>
      <!-- Eiffel Tower, Paris -->
      <path d="M1018 668 L1044 575 L1052 515 L1057 450 L1063 450 L1068 515 L1076 575 L1102 668 L1084 668 C1078 630 1042 630 1036 668 Z"/>
      <rect x="1036" y="570" width="48" height="8" rx="2"/>
      <rect x="1047" y="510" width="26" height="6" rx="2"/>
      <rect x="1058.5" y="425" width="3" height="27"/>
      <!-- Brandenburg Gate, Berlin -->
      <rect x="1192" y="652" width="116" height="16"/>
      ${gateColumns}
      <rect x="1188" y="590" width="124" height="14"/>
      <rect x="1220" y="574" width="60" height="17"/>
      <path d="M1236 574 L1240 558 L1250 552 L1262 556 L1266 574 Z"/>
      <!-- Big Ben, London -->
      <rect x="1426" y="530" width="28" height="138"/>
      <rect x="1422" y="524" width="36" height="8"/>
      <path d="M1424 524 L1440 468 L1456 524 Z"/>
      <circle class="clock" cx="1440" cy="552" r="10" fill="#ffe9a8"/>
      <path d="M1440 552 V545 M1440 552 H1446" stroke="${INK}" stroke-width="2"/>
    </g>
    ${pin(330, 512, '#ef476f', 'Delhi', 0)}
    ${pin(560, 468, '#ffd166', 'Agra', 0.6)}
    ${pin(1060, 392, '#4cc9f0', 'Paris', 1.2)}
    ${pin(1250, 518, '#06d6a0', 'Berlin', 0.3)}
    ${pin(1440, 430, '#9b7bff', 'London', 0.9)}
  </g>

  <g class="layer" data-depth="15">
    <path d="M-150 705 C0 668 150 660 300 680 C450 700 560 712 700 690 C840 668 980 680 1120 700 C1260 718 1420 676 1750 684 L1750 900 L-150 900 Z"
      fill="#23634f" stroke="${INK}" stroke-width="3"/>
    ${pine(40, 690, 0.8, 0)}${pine(120, 684, 1, 1)}${pine(190, 676, 0.7, 2)}${pine(430, 696, 0.75, 0.5)}
    ${pine(660, 698, 0.8, 1.5)}${pine(710, 690, 0.65, 2.5)}${pine(930, 684, 0.85, 0.7)}${pine(985, 688, 0.6, 1.8)}
    ${pine(1140, 706, 0.7, 1.1)}${pine(1590, 690, 0.8, 0.4)}
  </g>

  <g class="layer" data-depth="22">
    <!-- front hill (left) -->
    <path d="M-150 790 C-20 730 140 722 300 742 C460 762 620 735 760 742 C900 750 1030 770 1160 790 Z"
      fill="#1b5244" stroke="${INK}" stroke-width="3"/>

    <!-- Beach: sea, waves, boat, sand, palms, umbrella -->
    <path d="M1140 712 C1300 700 1450 704 1720 698 L1720 790 L1140 790 Z" fill="url(#seaGrad)" stroke="${INK}" stroke-width="3"/>
    <g clip-path="url(#seaClip)">
      <g class="waves" fill="none" stroke="#e9fbff" stroke-width="3" stroke-linecap="round" opacity="0.7">
        <path d="M1100 728 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0"/>
        <path d="M1085 748 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0"/>
      </g>
      <g class="boat">
        <path d="M1350 728 L1410 728 L1398 742 L1362 742 Z" fill="#ef476f" stroke="${INK}" stroke-width="2.5"/>
        <line x1="1380" y1="728" x2="1380" y2="682" stroke="${INK}" stroke-width="3"/>
        <path d="M1382 684 L1382 724 L1408 724 Z" fill="#fff" stroke="${INK}" stroke-width="2"/>
        <path d="M1378 690 L1378 724 L1358 724 Z" fill="#ffd166" stroke="${INK}" stroke-width="2"/>
      </g>
    </g>
    <path d="M1120 790 C1220 756 1340 744 1720 748 L1720 790 Z" fill="#f4c58a" stroke="${INK}" stroke-width="3"/>
    ${palm(1270, 778, 0)}${palm(1555, 770, 1.3)}
    <g class="umbrella">
      <line x1="1430" y1="705" x2="1430" y2="772" stroke="${INK}" stroke-width="4"/>
      <path d="M1385 712 Q1430 668 1475 712 Z" fill="#ffd166" stroke="${INK}" stroke-width="3"/>
      <path d="M1415 712 Q1430 676 1445 712 Z" fill="#ef476f" stroke="${INK}" stroke-width="2"/>
      <rect x="1440" y="764" width="46" height="9" rx="3" fill="#4cc9f0" stroke="${INK}" stroke-width="2"/>
      <circle class="ball" cx="1370" cy="768" r="10" fill="#fff" stroke="${INK}" stroke-width="2.5"/>
    </g>

    <!-- Café -->
    <g class="cafe">
      <g class="smoke" fill="#fff" opacity="0.5">
        <circle cx="252" cy="590" r="8"/><circle cx="252" cy="590" r="8"/><circle cx="252" cy="590" r="8"/>
      </g>
      <rect x="240" y="596" width="24" height="36" fill="#7a4d2b" stroke="${INK}" stroke-width="3"/>
      <rect x="60" y="648" width="230" height="140" rx="6" fill="#f28f6b" stroke="${INK}" stroke-width="4"/>
      <path d="M44 654 L80 614 H270 L306 654 Z" fill="#7b4fd6" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <line x1="135" y1="626" x2="135" y2="616" stroke="${INK}" stroke-width="3"/>
      <line x1="215" y1="626" x2="215" y2="616" stroke="${INK}" stroke-width="3"/>
      <rect x="103" y="588" width="144" height="38" rx="10" fill="#2b2450" stroke="${INK}" stroke-width="3"/>
      <text x="175" y="614" class="cafe-text">CAFÉ ☕</text>
      ${awning}
      <rect class="window-glow" x="78" y="704" width="70" height="52" rx="6" fill="#ffe8a3" stroke="${INK}" stroke-width="3"/>
      <circle cx="100" cy="738" r="9" fill="#2b2450"/><circle cx="127" cy="736" r="9" fill="#2b2450"/>
      <rect x="95" y="747" width="38" height="9" fill="#2b2450"/>
      <rect class="window-glow" x="202" y="704" width="70" height="52" rx="6" fill="#ffe8a3" stroke="${INK}" stroke-width="3" style="animation-delay:-1.5s"/>
      <rect x="159" y="712" width="34" height="76" rx="4" fill="#5b3a29" stroke="${INK}" stroke-width="3"/>
      <circle cx="186" cy="752" r="3" fill="#ffd166"/>
    </g>
    <g class="cafe-table">
      <line x1="345" y1="712" x2="345" y2="786" stroke="${INK}" stroke-width="4"/>
      <path d="M303 716 Q345 676 387 716 Z" fill="#06d6a0" stroke="${INK}" stroke-width="3"/>
      <rect x="318" y="756" width="54" height="7" rx="3" fill="#ffd166" stroke="${INK}" stroke-width="2"/>
      <rect x="328" y="745" width="10" height="11" rx="2" fill="#fff" stroke="${INK}" stroke-width="2"/>
      <rect x="352" y="745" width="10" height="11" rx="2" fill="#fff" stroke="${INK}" stroke-width="2"/>
      <path class="steam" d="M333 740 q-5 -7 0 -14 q5 -7 0 -14" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path class="steam" style="animation-delay:-1s" d="M357 740 q-5 -7 0 -14 q5 -7 0 -14" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    </g>
    ${roundTree(20, 790, 1.1, 0.4)}${roundTree(430, 786, 0.9, 1.6)}${roundTree(1085, 788, 0.85, 0.9)}

    <!-- Road sign: shows the current group as the next stop -->
    <g class="signpost">
      <rect x="795" y="700" width="10" height="88" fill="#6b4226" stroke="${INK}" stroke-width="3"/>
      <rect x="690" y="652" width="220" height="62" rx="12" fill="#ffd166" stroke="${INK}" stroke-width="4"/>
      <path d="M910 672 L930 683 L910 694 Z" fill="#ffd166" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <text id="signTitle" x="800" y="676" class="sign-small">Next stop:</text>
      <text id="signName" x="800" y="702" class="sign-big">FairShare</text>
    </g>
  </g>

  <g class="layer" data-depth="28">
    <rect x="-200" y="786" width="2000" height="92" fill="#2a2342" stroke="${INK}" stroke-width="3"/>
    <rect x="-200" y="789" width="2000" height="5" fill="#ffd166" opacity="0.8"/>
    <line x1="-200" y1="830" x2="1800" y2="830" stroke="#fff" stroke-width="4" stroke-dasharray="44 30" opacity="0.65"/>
    <rect x="-200" y="876" width="2000" height="40" fill="#1b5244"/>

    <!-- Car (drives left) -->
    <g class="vehicle" data-honk="scene.honkCar">
      <g class="drive-left" style="animation-duration:22s;animation-delay:-4s">
        <g transform="translate(0 824)">
          <g class="bounce">
            <g transform="scale(-1 1)">
              <path d="M92 -38 L190 -60 L190 -14 Z" fill="#ffe066" opacity="0.28"/>
              <g class="wave-arm"><path d="M-12 -62 L-30 -96" stroke="#f1c27d" stroke-width="7" stroke-linecap="round"/><circle cx="-31" cy="-98" r="6" fill="#f1c27d" stroke="${INK}" stroke-width="2"/></g>
              <rect x="-16" y="-96" width="56" height="16" rx="4" fill="#ff9f68" stroke="${INK}" stroke-width="3"/>
              <rect x="-4" y="-108" width="30" height="13" rx="4" fill="#9b7bff" stroke="${INK}" stroke-width="3"/>
              <line x1="12" y1="-96" x2="12" y2="-80" stroke="${INK}" stroke-width="2"/>
              <path d="M-80 -14 L-80 -36 C-80 -44 -72 -48 -62 -48 L-40 -48 L-22 -74 C-18 -79 -12 -80 -6 -80 L38 -80 C46 -80 52 -76 56 -70 L70 -48 L80 -46 C88 -44 92 -38 92 -30 L92 -14 Z" fill="#4cc9f0" stroke="${INK}" stroke-width="3"/>
              <path d="M-14 -73 H6 V-51 H-30 Z" fill="#cdeffd" stroke="${INK}" stroke-width="2.5"/>
              <path d="M14 -73 H38 C42 -73 46 -71 48 -67 L58 -51 H14 Z" fill="#cdeffd" stroke="${INK}" stroke-width="2.5"/>
              <circle cx="-4" cy="-58" r="8" fill="#c68642"/><path d="M-12 -60 a8 8 0 0 1 16 -2 Z" fill="#2b1b12"/>
              <circle cx="28" cy="-58" r="8" fill="#f1c27d"/><path d="M20 -60 a8 8 0 0 1 16 0 Z" fill="#7a3e1d"/>
              <circle cx="88" cy="-32" r="5" fill="#fff6a5" stroke="${INK}" stroke-width="2"/>
              <rect x="-82" y="-36" width="6" height="9" fill="#ef476f"/>
              ${wheel(-50, -14, 16)}${wheel(58, -14, 16)}
            </g>
            ${bubble(-150)}
          </g>
        </g>
      </g>
    </g>


    <!-- Tourist bus (drives left, half a lap behind the car) -->
    <g class="vehicle" data-honk="scene.honkCar">
      <g class="drive-left" style="animation-duration:22s;animation-delay:-15s">
        <g transform="translate(0 824)">
          <g class="bounce" style="animation-delay:-0.25s">
            <g transform="scale(-1 1)">
              <path d="M118 -40 L220 -62 L220 -16 Z" fill="#ffe066" opacity="0.28"/>
              <rect x="-110" y="-96" width="228" height="82" rx="16" fill="#ef476f" stroke="${INK}" stroke-width="3"/>
              <rect x="-110" y="-40" width="228" height="10" fill="#ffd166"/>
              <rect x="-96" y="-84" width="34" height="28" rx="5" fill="#cdeffd" stroke="${INK}" stroke-width="2.5"/>
              <rect x="-54" y="-84" width="34" height="28" rx="5" fill="#cdeffd" stroke="${INK}" stroke-width="2.5"/>
              <rect x="-12" y="-84" width="34" height="28" rx="5" fill="#cdeffd" stroke="${INK}" stroke-width="2.5"/>
              <rect x="30" y="-84" width="34" height="28" rx="5" fill="#cdeffd" stroke="${INK}" stroke-width="2.5"/>
              <path d="M74 -84 H100 C108 -84 114 -76 114 -66 V-56 H74 Z" fill="#cdeffd" stroke="${INK}" stroke-width="2.5"/>
              <circle cx="-79" cy="-64" r="7" fill="#f1c27d"/><circle cx="-37" cy="-64" r="7" fill="#c68642"/>
              <circle cx="5" cy="-64" r="7" fill="#a8693e"/><circle cx="47" cy="-64" r="7" fill="#f1c27d"/>
              <circle cx="92" cy="-66" r="7" fill="#c68642"/>
              <circle cx="114" cy="-26" r="5" fill="#fff6a5" stroke="${INK}" stroke-width="2"/>
              ${wheel(-70, -14, 16)}${wheel(76, -14, 16)}
            </g>
            <text x="-4" y="-104" class="bus-text">TRIP ✨</text>
            ${bubble(-160)}
          </g>
        </g>
      </g>
    </g>

    <!-- Scooty with two friends (drives right) -->
    <g class="vehicle" data-honk="scene.honk">
      <g class="drive-right" style="animation-duration:16s;animation-delay:-3s">
        <g transform="translate(0 870)">
          <g class="bounce" style="animation-delay:-0.2s">
            <path d="M64 -50 L180 -72 L180 -22 Z" fill="#ffe066" opacity="0.28"/>
            <path class="flutter" d="M-24 -86 C-42 -90 -54 -80 -68 -86 C-58 -74 -42 -78 -26 -78 Z" fill="#ef476f" stroke="${INK}" stroke-width="2"/>
            <path d="M-30 -48 L-12 -48 L-10 -84 L-26 -86 Z" fill="#4cc9f0" stroke="${INK}" stroke-width="2"/>
            <circle cx="-18" cy="-96" r="11" fill="#c68642" stroke="${INK}" stroke-width="2"/>
            <path d="M-29 -98 a11 11 0 0 1 22 -2 Z" fill="#2b1b12"/>
            <path d="M0 -48 L18 -48 L22 -88 L4 -90 Z" fill="#ff9f68" stroke="${INK}" stroke-width="2"/>
            <path d="M16 -80 L50 -70" stroke="#ff9f68" stroke-width="7" stroke-linecap="round"/>
            <circle cx="12" cy="-100" r="12" fill="#f1c27d" stroke="${INK}" stroke-width="2"/>
            <path d="M-1 -100 a13 13 0 0 1 26 0 Z" fill="#ef476f" stroke="${INK}" stroke-width="2"/>
            <path d="M-48 -18 C-50 -38 -30 -46 -6 -46 L30 -46 L36 -18 Z" fill="#ffd166" stroke="${INK}" stroke-width="3"/>
            <rect x="-36" y="-52" width="44" height="8" rx="4" fill="#2b2450"/>
            <path d="M30 -18 L46 -72 L56 -72 L44 -18 Z" fill="#ffd166" stroke="${INK}" stroke-width="3"/>
            <line x1="44" y1="-74" x2="62" y2="-78" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
            <circle cx="58" cy="-60" r="5" fill="#fff6a5" stroke="${INK}" stroke-width="2"/>
            ${wheel(-30, -13, 13)}${wheel(40, -13, 13)}
            ${bubble(-160)}
          </g>
        </g>
      </g>
    </g>

    <!-- Auto-rickshaw (drives right) -->
    <g class="vehicle" data-honk="scene.honk">
      <g class="drive-right" style="animation-duration:16s;animation-delay:-11s">
        <g transform="translate(0 870)">
          <g class="bounce" style="animation-delay:-0.1s">
            <path d="M-54 -64 C-54 -82 -40 -88 -28 -88 L30 -88 C44 -88 52 -80 56 -70 L-54 -70 Z" fill="#2b2450" stroke="${INK}" stroke-width="3"/>
            <path d="M-50 -16 L-50 -66 L52 -66 C58 -54 62 -40 64 -16 Z" fill="#ffd166" stroke="${INK}" stroke-width="3"/>
            <path d="M-38 -62 H22 C34 -62 42 -54 44 -42 H-38 Z" fill="#2b2450"/>
            <circle cx="-22" cy="-50" r="9" fill="#f1c27d"/><path d="M-31 -52 a9 9 0 0 1 18 -2 Z" fill="#2b1b12"/>
            <circle cx="-2" cy="-52" r="9" fill="#c68642"/><path d="M-11 -54 a9 9 0 0 1 18 0 Z" fill="#5a2d0c"/>
            <circle cx="30" cy="-50" r="9" fill="#a8693e"/><rect x="21" y="-62" width="18" height="6" rx="2" fill="#06d6a0"/>
            <rect x="-50" y="-36" width="114" height="20" fill="#06d6a0" stroke="${INK}" stroke-width="3"/>
            <circle cx="61" cy="-28" r="4" fill="#fff6a5" stroke="${INK}" stroke-width="2"/>
            ${wheel(-32, -12, 12)}${wheel(46, -12, 12)}
            ${bubble(-150)}
          </g>
        </g>
      </g>
    </g>
  </g>
</svg>`;

  const svg = host.querySelector('svg');
  const layers = [...svg.querySelectorAll('.layer')];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let honkTexts = { 'scene.honk': 'Beep beep! 🎉', 'scene.honkCar': 'Road trip! 🚗' };

  // ---------- Parallax: deeper layers move more ----------
  if (reduceMotion) {
    svg.pauseAnimations(); // pause the plane; road traffic keeps moving gently (see CSS)
  } else {
    let targetX = 0, targetY = 0, x = 0, y = 0, running = false;
    const step = () => {
      x += (targetX - x) * 0.08;
      y += (targetY - y) * 0.08;
      layers.forEach((layer) => {
        const depth = Number(layer.dataset.depth);
        layer.style.transform = `translate(${(-x * depth * 1.3).toFixed(2)}px, ${(-y * depth * 0.5).toFixed(2)}px)`;
      });
      if (Math.abs(targetX - x) > 0.001 || Math.abs(targetY - y) > 0.001) requestAnimationFrame(step);
      else running = false;
    };
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      targetX = e.clientX / window.innerWidth - 0.5;
      targetY = e.clientY / window.innerHeight - 0.5;
      if (!running) { running = true; requestAnimationFrame(step); }
    });
  }

  // ---------- Click a vehicle: honk + zoom ahead ----------
  svg.querySelectorAll('.vehicle').forEach((vehicle) => {
    vehicle.addEventListener('click', () => {
      const text = vehicle.querySelector('.bubble-text');
      text.textContent = honkTexts[vehicle.dataset.honk] || '';
      fitBubble(vehicle);
      vehicle.classList.remove('honking');
      void vehicle.getBBox(); // restart the pop-in animation
      vehicle.classList.add('honking');
      clearTimeout(vehicle._honkTimer);
      vehicle._honkTimer = setTimeout(() => vehicle.classList.remove('honking'), 1800);

      if (!reduceMotion && vehicle.getAnimations) {
        const drive = vehicle.querySelector('.drive-left, .drive-right');
        drive.getAnimations().forEach((anim) => {
          anim.playbackRate = 4;
          setTimeout(() => { anim.playbackRate = 1; }, 700);
        });
      }
    });
  });

  function fitBubble(vehicle) {
    const text = vehicle.querySelector('.bubble-text');
    const box = vehicle.querySelector('.bubble-box');
    try {
      const width = Math.max(90, text.getComputedTextLength() + 28);
      box.setAttribute('x', String(-width / 2));
      box.setAttribute('width', String(width));
    } catch (err) { /* not rendered yet – keep default size */ }
  }

  // ---------- Public API used by app.js ----------
  window.FairShareScene = {
    /** Update the road sign, e.g. ("Next stop:", "Goa Trip 🏖️") */
    setSign(title, name) {
      const clean = Array.from(String(name));
      svg.getElementById('signTitle').textContent = title;
      svg.getElementById('signName').textContent = clean.length > 17 ? clean.slice(0, 16).join('') + '…' : clean.join('');
    },
    /** Translated honk messages */
    setHonkTexts(texts) { honkTexts = Object.assign({}, honkTexts, texts); },
  };
})();
