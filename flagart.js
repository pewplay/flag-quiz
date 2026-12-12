// ================================================================
//  FlagArt — PewPlay
//  Flags of the world drawn in code: every flag is built from simple
//  shapes (bands, crosses, circles, triangles, stars) and turned into an
//  SVG string. Flags whose emblems or writing cannot be drawn this way
//  are not in the list. Shared by Capitals Quiz and Flag Quiz.
//  Copyright (c) 2026 PewPlay · MIT License
//
//  FlagArt.countries  → [[name, region, code], ...] (only drawable flags)
//  FlagArt.has(code)  → true if the flag is drawn
//  FlagArt.svg(code)  → '<svg …>' that fills its box keeping the flag ratio
//  FlagArt.ratio(code)→ width / height
// ================================================================
(function () {
  'use strict';
  let uid = 0;
  const f2 = n => Math.round(n * 100) / 100;

  // ── builder: collects SVG pieces in the flag's own coordinates ──
  function Builder(W, H) {
    const out = [];
    const defs = [];
    const id = p => 'fa' + (++uid) + p;
    const B = {
      W, H, out, defs,
      r(x, y, w, h, c) { out.push(`<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" fill="${c}"/>`); return B; },
      h(cols, ws) { ws = ws || cols.map(() => 1); const t = ws.reduce((a, b) => a + b, 0); let y = 0; cols.forEach((c, i) => { const hh = H * ws[i] / t; B.r(0, y, W, hh + 0.5, c); y += hh; }); return B; },
      v(cols, ws) { ws = ws || cols.map(() => 1); const t = ws.reduce((a, b) => a + b, 0); let x = 0; cols.forEach((c, i) => { const ww = W * ws[i] / t; B.r(x, 0, ww + 0.5, H, c); x += ww; }); return B; },
      p(pts, c, extra) { out.push(`<polygon points="${pts.map(f2).join(' ')}" fill="${c}"${extra || ''}/>`); return B; },
      c(cx, cy, r, c, extra) { out.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(r)}" fill="${c}"${extra || ''}/>`); return B; },
      ring(cx, cy, r, w, c) { return B.c(cx, cy, r, 'none', ` stroke="${c}" stroke-width="${f2(w)}"`); },
      e(cx, cy, rx, ry, c, extra) { out.push(`<ellipse cx="${f2(cx)}" cy="${f2(cy)}" rx="${f2(rx)}" ry="${f2(ry)}" fill="${c}"${extra || ''}/>`); return B; },
      path(d, c, extra) { out.push(`<path d="${d}" fill="${c}"${extra || ''}/>`); return B; },
      line(x1, y1, x2, y2, w, c, cap) { out.push(`<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}" stroke="${c}" stroke-width="${f2(w)}"${cap ? ` stroke-linecap="${cap}"` : ''}/>`); return B; },
      // star: n points, rot in degrees (0 = one point straight up), ir = inner radius / outer radius
      starPts(cx, cy, R, rot, n, ir) {
        n = n || 5; ir = ir || (n === 5 ? 0.382 : 0.5); rot = rot || 0;
        const pts = [];
        for (let k = 0; k < n * 2; k++) {
          const a = (rot - 90 + k * 180 / n) * Math.PI / 180, rr = k % 2 ? R * ir : R;
          pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        return pts;
      },
      s(cx, cy, R, c, rot, n, ir, extra) { return B.p(B.starPts(cx, cy, R, rot, n, ir), c, extra); },
      // crescent: disc (cx, cy, R) minus disc (ox, oy, r)
      cr(cx, cy, R, ox, oy, r, c) {
        const m = id('m');
        defs.push(`<mask id="${m}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="${f2(ox)}" cy="${f2(oy)}" r="${f2(r)}" fill="#000"/></mask>`);
        return B.c(cx, cy, R, c, ` mask="url(#${m})"`);
      },
      // draw what fn adds inside a clip shape (SVG markup of the clip)
      clip(shape, fn) {
        const k = id('c');
        defs.push(`<clipPath id="${k}">${shape}</clipPath>`);
        out.push(`<g clip-path="url(#${k})">`); fn(); out.push('</g>');
        return B;
      },
      g(transform, fn) { out.push(`<g transform="${transform}">`); fn(); out.push('</g>'); return B; },
      // Union flag in the rectangle x, y, w, h (designed on a 60 × 30 grid)
      uj(x, y, w, h) {
        const k = id('u'), t = id('t');
        defs.push(`<clipPath id="${k}"><rect width="60" height="30"/></clipPath><clipPath id="${t}"><path d="M30 15h30v15zv15H0zH0V0zV0h30z"/></clipPath>`);
        out.push(`<g transform="translate(${f2(x)} ${f2(y)}) scale(${f2(w / 60)} ${f2(h / 30)})" clip-path="url(#${k})">` +
          '<rect width="60" height="30" fill="#012169"/>' +
          '<path d="M0 0L60 30M60 0L0 30" stroke="#fff" stroke-width="6"/>' +
          `<path d="M0 0L60 30M60 0L0 30" clip-path="url(#${t})" stroke="#C8102E" stroke-width="4"/>` +
          '<path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/>' +
          '<path d="M30 0v30M0 15h60" stroke="#C8102E" stroke-width="6"/></g>');
        return B;
      },
      // Nordic cross: vertical bar centred on x, horizontal bar centred on y, thickness t
      cross(x, y, t, c) { B.r(x - t / 2, 0, t, H, c); B.r(0, y - t / 2, W, t, c); return B; },
      // rays of a sun as a star polygon
      sun(cx, cy, R, ir, n, c, rot) { return B.s(cx, cy, R, c, rot || 0, n, ir); },
    };
    return B;
  }

  // ── colours used more than once ──
  const RED = '#CE1126', WHITE = '#FFFFFF', BLACK = '#000000', GREEN = '#009A44', YELLOW = '#FCD116', BLUE = '#0038A8';

  // code → [width, height, draw(builder)]
  const D = {};
  const F = (code, W, H, fn) => { D[code] = [W, H, fn]; };

  // ── Europe ──
  F('at', 900, 600, b => b.h(['#C8102E', WHITE, '#C8102E']));
  F('be', 1500, 1300, b => b.v([BLACK, '#FDDA24', '#EF3340']));
  F('bg', 1000, 600, b => b.h([WHITE, '#00966E', '#D62612']));
  F('by', 1800, 900, b => {
    b.h(['#C8313E', '#4AA657'], [2, 1]); b.r(0, 0, 200, 900, WHITE);
    for (let k = 0; k < 8; k++) {
      const cy = 56 + k * 112.5;
      b.p([100, cy - 52, 160, cy, 100, cy + 52, 40, cy], '#C8313E');
      b.p([100, cy - 22, 124, cy, 100, cy + 22, 76, cy], WHITE);
      b.r(94, cy - 56, 12, 112, '#C8313E');
    }
  });
  F('ba', 1600, 800, b => {
    b.r(0, 0, 1600, 800, '#002395');
    b.p([424, 0, 1224, 0, 1224, 800], '#FECB00');
    for (let k = 0; k < 9; k++) b.s(268 + k * 100, k * 100, 62, WHITE);
  });
  F('hr', 1200, 600, b => {
    b.h(['#FF0000', WHITE, '#171796']);
    const x0 = 515, y0 = 175, s = 34;
    b.clip(`<path d="M${x0} ${y0}h170v110a85 85 0 0 1 -170 0z"/>`, () => {
      b.r(x0, y0, 170, 200, WHITE);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2 === 0) b.r(x0 + i * s, y0 + j * s, s, s, '#FF0000');
    });
    b.path(`M${x0} ${y0}h170v110a85 85 0 0 1 -170 0z`, 'none', ' stroke="#FF0000" stroke-width="6"');
    const cols = ['#4C8FD6', '#171796', '#4C8FD6', '#171796', '#4C8FD6'];
    for (let i = 0; i < 5; i++) {
      const x = 512 + i * 35.2, yb = 170, top = i === 2 ? 118 : i === 1 || i === 3 ? 124 : 132;
      b.path(`M${x} ${yb}V${top + 8}Q${x + 17.6} ${top - 8} ${x + 35.2} ${top + 8}V${yb}z`, cols[i], ' stroke="#FF0000" stroke-width="3"');
    }
  });
  F('cz', 900, 600, b => { b.h([WHITE, '#D7141A']); b.p([0, 0, 450, 300, 0, 600], '#11457E'); });
  F('dk', 370, 280, b => { b.r(0, 0, 370, 280, '#C8102E'); b.r(120, 0, 40, 280, WHITE); b.r(0, 120, 370, 40, WHITE); });
  F('ee', 1100, 700, b => b.h(['#0072CE', BLACK, WHITE]));
  F('fi', 1800, 1100, b => { b.r(0, 0, 1800, 1100, WHITE); b.r(500, 0, 300, 1100, '#002F6C'); b.r(0, 400, 1800, 300, '#002F6C'); });
  F('fr', 900, 600, b => b.v(['#002395', WHITE, '#ED2939']));
  F('de', 1000, 600, b => b.h([BLACK, '#DD0000', '#FFCE00']));
  F('gr', 900, 600, b => {
    const s = 600 / 9;
    for (let i = 0; i < 9; i++) b.r(0, i * s, 900, s + 0.5, i % 2 ? WHITE : '#0D5EAF');
    b.r(0, 0, 5 * s, 5 * s, '#0D5EAF'); b.r(2 * s, 0, s, 5 * s, WHITE); b.r(0, 2 * s, 5 * s, s, WHITE);
  });
  F('hu', 1200, 600, b => b.h(['#CD2A3E', WHITE, '#436F4D']));
  F('is', 2500, 1800, b => {
    b.r(0, 0, 2500, 1800, '#02529C');
    b.r(700, 0, 400, 1800, WHITE); b.r(0, 700, 2500, 400, WHITE);
    b.r(800, 0, 200, 1800, '#DC1E35'); b.r(0, 800, 2500, 200, '#DC1E35');
  });
  F('ie', 1200, 600, b => b.v(['#169B62', WHITE, '#FF883E']));
  F('it', 900, 600, b => b.v(['#009246', WHITE, '#CE2B37']));
  F('lv', 1200, 600, b => b.h(['#9E3039', WHITE, '#9E3039'], [2, 1, 2]));
  F('li', 1000, 600, b => {
    b.h(['#002B7F', RED]);
    const gold = '#FFD83D', dk = '#7A5A00';
    const st = ` stroke="${dk}" stroke-width="4" stroke-linejoin="round"`;
    b.path('M150 210 L140 140 Q170 112 200 140 Q230 100 260 140 Q290 112 320 140 L310 210 Z', gold, st);
    b.r(150, 200, 160, 26, gold); b.out.push(`<rect x="150" y="200" width="160" height="26" fill="none"${st}/>`);
    b.c(230, 98, 14, gold, st); b.r(226, 66, 8, 22, gold); b.r(218, 72, 24, 8, gold);
    b.line(200, 140, 200, 200, 4, dk); b.line(260, 140, 260, 200, 4, dk);
  });
  F('lt', 1000, 600, b => b.h(['#FDB913', '#006A44', '#C1272D']));
  F('lu', 1000, 600, b => b.h(['#EF3340', WHITE, '#00A3E0']));
  F('mt', 900, 600, b => {
    b.v([WHITE, '#CF142B']);
    b.path('M70 40h40v30h30v40h-30v30h-40v-30h-30v-40h30z', '#C3C4C6', ' stroke="#CF142B" stroke-width="5"');
  });
  F('mc', 500, 400, b => b.h(['#CE1126', WHITE]));
  F('nl', 900, 600, b => b.h(['#AE1C28', WHITE, '#21468B']));
  F('mk', 1200, 600, b => {
    b.r(0, 0, 1200, 600, '#D20000');
    const Y = '#FFE600', cx = 600, cy = 300;
    const ray = (x1, y1, x2, y2) => b.p([cx, cy, x1, y1, x2, y2], Y);
    ray(0, 0, 160, 0); ray(0, 0, 0, 105); ray(1200, 0, 1040, 0); ray(1200, 0, 1200, 105);
    ray(0, 600, 160, 600); ray(0, 600, 0, 495); ray(1200, 600, 1040, 600); ray(1200, 600, 1200, 495);
    ray(530, 0, 670, 0); ray(530, 600, 670, 600); ray(0, 250, 0, 350); ray(1200, 250, 1200, 350);
    b.c(cx, cy, 118, '#D20000'); b.c(cx, cy, 100, Y);
  });
  F('no', 2200, 1600, b => {
    b.r(0, 0, 2200, 1600, '#BA0C2F');
    b.r(600, 0, 400, 1600, WHITE); b.r(0, 600, 2200, 400, WHITE);
    b.r(700, 0, 200, 1600, '#00205B'); b.r(0, 700, 2200, 200, '#00205B');
  });
  F('pl', 800, 500, b => b.h([WHITE, '#DC143C']));
  F('pt', 900, 600, b => {
    b.v(['#046A38', '#DA291C'], [2, 3]);
    const cx = 360, cy = 300, gold = '#FFE900', st = ' stroke="#8A6A00" stroke-width="3"';
    b.c(cx, cy, 120, gold, st); b.c(cx, cy, 98, '#DA291C');
    b.e(cx, cy, 98, 30, 'none', ` stroke="${gold}" stroke-width="12"`);
    b.line(cx - 98, cy, cx + 98, cy, 10, gold);
    b.path(`M${cx - 62} ${cy - 72}h124v80a62 62 0 0 1 -124 0z`, WHITE, ' stroke="#8A6A00" stroke-width="3"');
    b.path(`M${cx - 48} ${cy - 58}h96v66a48 48 0 0 1 -96 0z`, '#DA291C');
    b.path(`M${cx - 30} ${cy - 40}h60v48a30 30 0 0 1 -60 0z`, WHITE);
    [[0, -24], [-16, 0], [0, 0], [16, 0], [0, 24]].forEach(([dx, dy]) => b.r(cx + dx - 6, cy - 6 + dy - 4, 12, 16, '#0039A6'));
  });
  F('ro', 900, 600, b => b.v(['#002B7F', '#FCD116', '#CE1126']));
  F('ru', 900, 600, b => b.h([WHITE, '#0039A6', '#D52B1E']));
  F('sm', 800, 600, b => b.h([WHITE, '#5EB6E4']));
  F('rs', 900, 600, b => b.h(['#C6363C', '#0C4076', WHITE]));
  F('sk', 900, 600, b => {
    b.h([WHITE, '#0B4EA2', '#EE1C25']);
    const shape = 'M160 140h220v200q0 110 -110 140q-110 -30 -110 -140z';
    b.path(shape, WHITE);
    b.path('M172 152h196v188q0 98 -98 126q-98 -28 -98 -126z', '#EE1C25');
    b.clip('<path d="M172 152h196v188q0 98 -98 126q-98 -28 -98 -126z"/>', () => {
      b.c(205, 450, 60, '#0B4EA2'); b.c(335, 450, 60, '#0B4EA2'); b.c(270, 425, 62, '#0B4EA2');
    });
    b.r(256, 190, 28, 190, WHITE); b.r(210, 220, 120, 24, WHITE); b.r(192, 285, 156, 26, WHITE);
  });
  F('si', 1200, 600, b => {
    b.h([WHITE, '#005DA4', '#ED1C24']);
    const sh = 'M230 90h140v110q0 60 -70 90q-70 -30 -70 -90z';
    b.path(sh, '#005DA4', ' stroke="#ED1C24" stroke-width="10"');
    b.clip(`<path d="${sh}"/>`, () => {
      b.p([230, 240, 270, 175, 285, 195, 300, 150, 315, 195, 330, 175, 370, 240, 370, 300, 230, 300], WHITE);
      b.path('M240 230q15 -10 30 0t30 0t30 0t30 0', 'none', ' stroke="#005DA4" stroke-width="7"');
      b.path('M240 250q15 -10 30 0t30 0t30 0t30 0', 'none', ' stroke="#005DA4" stroke-width="7"');
    });
    b.s(270, 112, 11, '#FFDD00', 0, 6, 0.55); b.s(330, 112, 11, '#FFDD00', 0, 6, 0.55); b.s(300, 132, 11, '#FFDD00', 0, 6, 0.55);
  });
  F('es', 900, 600, b => b.h(['#AA151B', '#F1BF00', '#AA151B'], [1, 2, 1]));
  F('se', 1600, 1000, b => { b.r(0, 0, 1600, 1000, '#006AA7'); b.cross(600, 500, 200, '#FECC00'); });
  F('ch', 640, 640, b => { b.r(0, 0, 640, 640, '#DA291C'); b.r(260, 120, 120, 400, WHITE); b.r(120, 260, 400, 120, WHITE); });
  F('ua', 900, 600, b => b.h(['#0057B7', '#FFD700']));
  F('gb', 1200, 600, b => b.uj(0, 0, 1200, 600));

  // ── Asia ──
  F('am', 1200, 600, b => b.h(['#D90012', '#0033A0', '#F2A800']));
  F('az', 1200, 600, b => {
    b.h(['#00B5E2', '#EF3340', '#509E2F']);
    b.cr(570, 300, 90, 592, 300, 75, WHITE); b.s(680, 300, 48, WHITE, 0, 8, 0.5);
  });
  F('bh', 1000, 600, b => {
    b.r(0, 0, 1000, 600, '#CE1126');
    const pts = [0, 0, 250, 0];
    for (let k = 0; k < 5; k++) pts.push(400, k * 120 + 60, 250, k * 120 + 120);
    pts.push(0, 600); b.p(pts, WHITE);
  });
  F('bd', 1000, 600, b => { b.r(0, 0, 1000, 600, '#006A4E'); b.c(450, 300, 200, '#F42A41'); });
  F('cn', 900, 600, b => {
    b.r(0, 0, 900, 600, '#EE1C25');
    const Y = '#FFFF00';
    b.s(150, 150, 90, Y);
    [[300, 60], [360, 120], [360, 210], [300, 270]].forEach(([x, y]) => {
      const rot = Math.atan2(150 - y, 150 - x) * 180 / Math.PI + 90;
      b.s(x, y, 30, Y, rot);
    });
  });
  F('ge', 900, 600, b => {
    b.r(0, 0, 900, 600, WHITE); b.cross(450, 300, 120, '#FF0000');
    [[195, 120], [705, 120], [195, 480], [705, 480]].forEach(([x, y]) => {
      b.path(`M${x - 14} ${y - 62}h28l-6 48l48 -6v28l-48 -6l6 48h-28l6 -48l-48 6v-28l48 6z`, '#FF0000');
    });
  });
  F('in', 900, 600, b => {
    b.h(['#FF9933', WHITE, '#138808']);
    const N = '#000080';
    b.ring(450, 300, 80, 10, N); b.c(450, 300, 14, N);
    for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12; b.line(450, 300, 450 + Math.cos(a) * 78, 300 + Math.sin(a) * 78, 3, N); }
  });
  F('id', 900, 600, b => b.h(['#CE1126', WHITE]));
  F('il', 1100, 800, b => {
    b.r(0, 0, 1100, 800, WHITE); b.r(0, 75, 1100, 125, '#0038B8'); b.r(0, 600, 1100, 125, '#0038B8');
    const R = 150, st = ' stroke="#0038B8" stroke-width="24" stroke-linejoin="miter"';
    const tri = rot => { const p = []; for (let k = 0; k < 3; k++) { const a = (rot - 90 + k * 120) * Math.PI / 180; p.push(550 + Math.cos(a) * R, 400 + Math.sin(a) * R); } return p; };
    b.p(tri(0), 'none', st); b.p(tri(180), 'none', st);
  });
  F('jp', 900, 600, b => { b.r(0, 0, 900, 600, WHITE); b.c(450, 300, 180, '#BC002D'); });
  F('jo', 1200, 600, b => {
    b.h([BLACK, WHITE, '#007A3D']); b.p([0, 0, 600, 300, 0, 600], '#CE1126'); b.s(200, 300, 60, WHITE, 0, 7, 0.45);
  });
  F('kw', 1200, 600, b => { b.h(['#007A3D', WHITE, '#CE1126']); b.p([0, 0, 300, 200, 300, 400, 0, 600], BLACK); });
  F('kg', 1000, 600, b => {
    b.r(0, 0, 1000, 600, '#E8112D');
    const Y = '#FFEF00';
    b.sun(500, 300, 180, 0.72, 40, Y); b.c(500, 300, 108, Y);
    b.clip('<circle cx="500" cy="300" r="78"/>', () => {
      [-40, 0, 40].forEach(dx => { b.path(`M${450 + dx} 222Q${500 + dx} 300 ${450 + dx} 378`, 'none', ' stroke="#E8112D" stroke-width="12"'); b.path(`M${550 - dx} 222Q${500 - dx} 300 ${550 - dx} 378`, 'none', ' stroke="#E8112D" stroke-width="12"'); });
    });
    b.ring(500, 300, 82, 14, '#E8112D');
  });
  F('la', 900, 600, b => { b.h(['#CE1126', '#002868', '#CE1126'], [1, 2, 1]); b.c(450, 300, 120, WHITE); });
  F('lb', 900, 600, b => {
    b.h(['#ED1C24', WHITE, '#ED1C24'], [1, 2, 1]);
    const G = '#00A651';
    b.r(438, 360, 24, 70, G);
    b.p([450, 165, 520, 245, 485, 240, 560, 320, 510, 315, 600, 395, 300, 395, 390, 315, 340, 320, 415, 240, 380, 245], G);
  });
  F('my', 1400, 700, b => {
    for (let i = 0; i < 14; i++) b.r(0, i * 50, 1400, 50.5, i % 2 ? WHITE : '#CC0001');
    b.r(0, 0, 700, 400, '#010066');
    b.cr(250, 200, 150, 290, 200, 128, '#FFCC00'); b.s(450, 200, 115, '#FFCC00', 0, 14, 0.45);
  });
  F('mv', 900, 600, b => { b.r(0, 0, 900, 600, '#D21034'); b.r(150, 150, 600, 300, '#007E3A'); b.cr(470, 300, 100, 505, 300, 86, WHITE); });
  F('mn', 1200, 600, b => {
    b.v(['#DA2032', '#0066B3', '#DA2032']);
    const G = '#FFD900', x = 200;
    b.p([x, 70, x + 22, 112, x + 10, 118, x, 100, x - 10, 118, x - 22, 112], G);
    b.c(x, 160, 28, G);
    b.cr(x, 205, 40, x, 188, 38, G);
    b.p([x - 42, 248, x + 42, 248, x, 278], G);
    b.r(x - 42, 288, 84, 14, G);
    b.c(x, 370, 42, G);
    b.path(`M${x} 328a21 21 0 0 1 0 42a21 21 0 0 0 0 42a42 42 0 0 1 0 -84z`, '#DA2032');
    b.c(x, 349, 7, G); b.c(x, 391, 7, '#DA2032');
    b.r(x - 42, 438, 84, 14, G);
    b.p([x - 42, 462, x + 42, 462, x, 492], G);
    b.r(x - 42, 502, 84, 14, G);
    b.r(x - 76, 248, 22, 268, G); b.r(x + 54, 248, 22, 268, G);
  });
  F('mm', 900, 600, b => { b.h(['#FECB00', '#34B233', '#EA2839']); b.s(450, 330, 260, WHITE); });
  F('np', 820, 1000, b => {
    const shape = 'M0 0L790 440H300L790 1000H0Z';
    b.clip(`<path d="${shape}"/>`, () => {
      b.path(shape, '#DC143C'); b.path(shape, 'none', ' stroke="#003893" stroke-width="80" stroke-linejoin="miter"');
      b.cr(215, 300, 120, 215, 255, 118, WHITE);
      b.clip('<rect x="0" y="0" width="820" height="292"/>', () => { b.sun(215, 292, 92, 0.6, 16, WHITE); b.c(215, 292, 58, WHITE); });
      b.sun(215, 760, 120, 0.62, 12, WHITE); b.c(215, 760, 70, WHITE);
    });
    b.out.push(`<path d="${shape}" fill="none" stroke="#003893" stroke-width="2"/>`);
  });
  F('kp', 1200, 600, b => {
    b.h(['#024FA2', WHITE, '#ED1C27', WHITE, '#024FA2'], [6, 1, 22, 1, 6]);
    b.c(400, 300, 135, WHITE); b.s(400, 300, 130, '#ED1C27');
  });
  F('pk', 900, 600, b => {
    b.r(0, 0, 900, 600, '#01411C'); b.r(0, 0, 225, 600, WHITE);
    b.cr(560, 320, 170, 610, 285, 150, WHITE); b.s(640, 235, 60, WHITE, 30);
  });
  F('ph', 1200, 600, b => {
    b.h(['#0038A8', '#CE1126']); b.p([0, 0, 520, 300, 0, 600], WHITE);
    const Y = '#FCD116';
    b.sun(173, 300, 88, 0.36, 8, Y, 22.5); b.c(173, 300, 42, Y);
    b.s(52, 62, 28, Y, -60); b.s(52, 538, 28, Y, 0); b.s(450, 300, 28, Y, 90);
  });
  F('qa', 1400, 550, b => {
    b.r(0, 0, 1400, 550, '#8A1538');
    const h = 550 / 9, pts = [0, 0, 380, 0];
    for (let k = 0; k < 9; k++) pts.push(520, k * h + h / 2, 380, (k + 1) * h);
    pts.push(0, 550); b.p(pts, WHITE);
  });
  F('sg', 900, 600, b => {
    b.h(['#EF3340', WHITE]);
    b.cr(175, 150, 110, 215, 150, 104, WHITE);
    for (let k = 0; k < 5; k++) { const a = (-90 + k * 72) * Math.PI / 180; b.s(262 + Math.cos(a) * 58, 150 + Math.sin(a) * 58, 22, WHITE); }
  });
  F('kr', 900, 600, b => {
    b.r(0, 0, 900, 600, WHITE);
    const ang = Math.atan2(600, 900) * 180 / Math.PI, R = 150;
    b.g(`translate(450 300) rotate(${f2(ang)})`, () => {
      b.path(`M${-R} 0A${R} ${R} 0 0 1 ${R} 0Z`, '#CD2E3A');
      b.path(`M${-R} 0A${R} ${R} 0 0 0 ${R} 0Z`, '#0047A0');
      b.c(R / 2, 0, R / 2, '#CD2E3A'); b.c(-R / 2, 0, R / 2, '#0047A0');
    });
    // trigrams: bars across the diagonals (false = broken bar)
    const tri = (dir, bars) => b.g(`translate(450 300) rotate(${f2(dir)})`, () => {
      bars.forEach((solid, i) => {
        const x = 245 + i * 50;
        if (solid) b.r(x, -75, 34, 150, BLACK);
        else { b.r(x, -75, 34, 66, BLACK); b.r(x, 9, 34, 66, BLACK); }
      });
    });
    tri(180 + ang, [true, true, true]);      // top left
    tri(ang, [false, false, false]);         // bottom right
    tri(-ang, [false, true, false]);         // top right
    tri(180 - ang, [true, false, true]);     // bottom left
  });
  F('ps', 1200, 600, b => { b.h([BLACK, WHITE, '#007A3D']); b.p([0, 0, 400, 300, 0, 600], '#CE1126'); });
  F('sy', 900, 600, b => { b.h(['#CE1126', WHITE, BLACK]); b.s(300, 300, 70, '#007A3D'); b.s(600, 300, 70, '#007A3D'); });
  F('tw', 900, 600, b => {
    b.r(0, 0, 900, 600, '#FE0000'); b.r(0, 0, 450, 300, '#000095');
    b.sun(225, 150, 112, 0.56, 12, WHITE); b.c(225, 150, 64, '#000095'); b.c(225, 150, 56, WHITE);
  });
  F('tj', 1400, 700, b => {
    b.h(['#CC0000', WHITE, '#006600'], [2, 3, 2]);
    const G = '#F8C300';
    b.path('M610 400L595 330Q640 310 660 350Q700 280 740 350Q760 310 805 330L790 400Z', G);
    b.r(610, 405, 180, 22, G);
    for (let k = 0; k < 7; k++) { const a = (-165 + k * 25) * Math.PI / 180; b.s(700 + Math.cos(a) * 150, 400 + Math.sin(a) * 150, 26, G); }
  });
  F('th', 900, 600, b => b.h(['#A51931', WHITE, '#2D2A4A', WHITE, '#A51931'], [1, 1, 2, 1, 1]));
  F('tl', 1200, 600, b => {
    b.r(0, 0, 1200, 600, '#DC241F'); b.p([0, 0, 600, 300, 0, 600], '#FFC726'); b.p([0, 0, 400, 300, 0, 600], BLACK);
    b.s(135, 300, 80, WHITE, -35);
  });
  F('tr', 900, 600, b => { b.r(0, 0, 900, 600, '#E30A17'); b.cr(300, 300, 150, 337.5, 300, 120, WHITE); b.s(455, 300, 75, WHITE, -90); });
  F('ae', 1200, 600, b => { b.h(['#00732F', WHITE, BLACK]); b.r(0, 0, 300, 600, '#FF0000'); });
  F('uz', 1000, 500, b => {
    b.h(['#0099B5', '#CE1126', WHITE, '#CE1126', '#1EB53A'], [31, 1, 30, 1, 31]);
    b.cr(120, 83, 60, 142, 83, 54, WHITE);
    const rows = [[3, 30], [4, 83], [5, 136]];
    rows.forEach(([n, y]) => { for (let i = 0; i < n; i++) b.s(360 - i * 48, y, 15, WHITE); });
  });
  F('vn', 900, 600, b => { b.r(0, 0, 900, 600, '#DA251D'); b.s(450, 300, 180, '#FFFF00'); });
  F('ye', 900, 600, b => b.h(['#CE1126', WHITE, BLACK]));

  // ── Africa ──
  F('dz', 900, 600, b => { b.v(['#006233', WHITE]); b.cr(450, 300, 150, 487.5, 300, 120, '#D21034'); b.s(505, 300, 75, '#D21034', -90); });
  F('bj', 900, 600, b => { b.r(0, 0, 900, 600, '#E8112D'); b.r(0, 0, 900, 300, '#FCD116'); b.r(0, 0, 360, 600, '#008751'); });
  F('bw', 900, 600, b => b.h(['#75AADB', WHITE, BLACK, WHITE, '#75AADB'], [9, 1, 4, 1, 9]));
  F('bf', 900, 600, b => { b.h(['#EF2B2D', '#009E49']); b.s(450, 300, 100, '#FCD116'); });
  F('bi', 1000, 600, b => {
    b.r(0, 0, 1000, 600, '#CE1126');
    b.p([0, 0, 500, 300, 0, 600], '#1EB53A'); b.p([1000, 0, 500, 300, 1000, 600], '#1EB53A');
    b.clip('<rect width="1000" height="600"/>', () => { b.line(0, 0, 1000, 600, 90, WHITE); b.line(1000, 0, 0, 600, 90, WHITE); });
    b.c(500, 300, 170, WHITE);
    const st = ' stroke="#1EB53A" stroke-width="6" stroke-linejoin="round"';
    b.s(500, 235, 44, '#CE1126', 0, 6, 0.55, st); b.s(444, 335, 44, '#CE1126', 0, 6, 0.55, st); b.s(556, 335, 44, '#CE1126', 0, 6, 0.55, st);
  });
  F('cv', 1020, 600, b => {
    b.h(['#003893', WHITE, '#CF2027', WHITE, '#003893'], [6, 1, 1, 1, 3]);
    for (let k = 0; k < 10; k++) { const a = (k * 36 - 90) * Math.PI / 180; b.s(382 + Math.cos(a) * 150, 375 + Math.sin(a) * 150, 30, '#F7D116'); }
  });
  F('cm', 900, 600, b => { b.v(['#007A5E', '#CE1126', '#FCD116']); b.s(450, 300, 80, '#FCD116'); });
  F('cf', 900, 600, b => {
    b.h(['#003082', WHITE, '#289728', '#FFCE00']); b.r(375, 0, 150, 600, '#D21034'); b.s(150, 75, 55, '#FFCE00');
  });
  F('td', 900, 600, b => b.v(['#002664', '#FECB00', '#C60C30']));
  F('km', 1000, 600, b => {
    b.h(['#FFC61E', WHITE, '#CE1126', '#3A75C4']); b.p([0, 0, 520, 300, 0, 600], '#3D8E33');
    b.cr(150, 300, 120, 195, 300, 112, WHITE);
    for (let k = 0; k < 4; k++) b.s(200, 225 + k * 50, 18, WHITE);
  });
  F('cd', 800, 600, b => {
    b.r(0, 0, 800, 600, '#007FFF');
    b.clip('<rect width="800" height="600"/>', () => { b.line(-10, 607.5, 810, -7.5, 165, '#F7D618'); b.line(-10, 607.5, 810, -7.5, 115, '#CE1021'); });
    b.s(150, 130, 100, '#F7D618');
  });
  F('cg', 900, 600, b => {
    b.r(0, 0, 900, 600, '#DC241F'); b.p([0, 0, 600, 0, 0, 600], '#009543'); b.p([600, 0, 900, 0, 300, 600, 0, 600], '#FBDE4A');
  });
  F('ci', 900, 600, b => b.v(['#F77F00', WHITE, '#009E60']));
  F('dj', 900, 600, b => {
    b.h(['#6AB2E7', '#12AD2B']); b.p([0, 0, 520, 300, 0, 600], WHITE); b.s(155, 300, 62, '#D7141A');
  });
  F('er', 1200, 600, b => {
    b.r(0, 0, 1200, 300, '#12AD2B'); b.r(0, 300, 1200, 300, '#4189DD'); b.p([0, 0, 1200, 300, 0, 600], '#EA0437');
    const G = '#FFC726', cx = 290, cy = 300;
    b.ring(cx, cy, 150, 12, G);
    for (let k = 0; k < 30; k++) {
      const a = k * Math.PI * 2 / 30;
      b.e(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150, 22, 9, G, ` transform="rotate(${f2(a * 180 / Math.PI + 90)} ${f2(cx + Math.cos(a) * 150)} ${f2(cy + Math.sin(a) * 150)})"`);
    }
    b.line(cx, cy + 125, cx, cy - 110, 12, G);
    for (let k = 0; k < 6; k++) {
      const y = cy + 80 - k * 34;
      b.e(cx - 22, y, 22, 8, G, ` transform="rotate(-30 ${cx - 22} ${y})"`);
      b.e(cx + 22, y, 22, 8, G, ` transform="rotate(30 ${cx + 22} ${y})"`);
    }
  });
  F('et', 1200, 600, b => {
    b.h(['#078930', '#FCDD09', '#DA121A']); b.c(600, 300, 170, '#0F47AF');
    const Y = '#FCDD09', R = 120, pts = [];
    for (let k = 0; k < 5; k++) { const a = (-90 + k * 144) * Math.PI / 180; pts.push(600 + Math.cos(a) * R, 300 + Math.sin(a) * R); }
    b.p(pts, 'none', ` stroke="${Y}" stroke-width="12" stroke-linejoin="miter"`);
    for (let k = 0; k < 5; k++) { const a = (-90 + 36 + k * 72) * Math.PI / 180; b.line(600 + Math.cos(a) * 52, 300 + Math.sin(a) * 52, 600 + Math.cos(a) * 140, 300 + Math.sin(a) * 140, 10, Y); }
  });
  F('ga', 800, 600, b => b.h(['#009E60', '#FCD116', '#3A75C4']));
  F('gm', 900, 600, b => b.h(['#CE1126', WHITE, '#0C1C8C', WHITE, '#3A7728'], [6, 1, 4, 1, 6]));
  F('gh', 900, 600, b => { b.h(['#CE1126', '#FCD116', '#006B3F']); b.s(450, 300, 100, BLACK); });
  F('gn', 900, 600, b => b.v(['#CE1126', '#FCD116', '#009460']));
  F('gw', 1200, 600, b => { b.h(['#FCD116', '#009E49']); b.r(0, 0, 400, 600, '#CE1126'); b.s(200, 300, 100, BLACK); });
  F('ke', 900, 600, b => {
    b.h([BLACK, WHITE, '#BB0000', WHITE, '#006600'], [6, 1, 4, 1, 6]);
    const sp = (x1, y1, x2, y2) => { b.line(x1, y1, x2, y2, 9, WHITE, 'round'); };
    sp(330, 520, 570, 80); sp(570, 520, 330, 80);
    b.e(450, 300, 80, 210, BLACK);
    b.clip('<ellipse cx="450" cy="300" rx="80" ry="210"/>', () => { b.r(410, 80, 80, 440, '#BB0000'); });
    b.e(450, 300, 80, 210, 'none', ` stroke="${BLACK}" stroke-width="6"`);
    b.e(450, 300, 12, 34, WHITE); b.e(450, 180, 9, 26, WHITE); b.e(450, 420, 9, 26, WHITE);
    b.path('M410 130Q440 300 410 470', 'none', ' stroke="#fff" stroke-width="6"'); b.path('M490 130Q460 300 490 470', 'none', ' stroke="#fff" stroke-width="6"');
  });
  F('ls', 900, 600, b => {
    b.h(['#00209F', WHITE, '#009543'], [3, 4, 3]);
    b.path('M450 175L470 200L462 214L530 320Q450 340 370 320L438 214L430 200Z', BLACK);
    b.r(395, 300, 110, 10, BLACK); b.path('M380 325Q450 350 520 325L530 340Q450 365 370 340Z', BLACK);
  });
  F('lr', 1900, 1000, b => {
    for (let i = 0; i < 11; i++) b.r(0, i * 1000 / 11, 1900, 1000 / 11 + 0.5, i % 2 ? WHITE : '#BF0A30');
    b.r(0, 0, 5000 / 11, 5000 / 11, '#002868'); b.s(2500 / 11, 2500 / 11, 150, WHITE);
  });
  F('ly', 1200, 600, b => {
    b.h(['#E70013', BLACK, '#239E46'], [1, 2, 1]); b.cr(570, 300, 75, 595, 300, 62, WHITE); b.s(640, 300, 40, WHITE, -90);
  });
  F('mg', 900, 600, b => { b.h(['#FC3D32', '#007E3A']); b.r(0, 0, 300, 600, WHITE); });
  F('mw', 900, 600, b => {
    b.h([BLACK, '#CE1126', '#339E35']);
    b.clip('<rect width="900" height="200"/>', () => { b.sun(450, 205, 140, 0.68, 62, '#CE1126'); b.c(450, 205, 85, '#CE1126'); });
  });
  F('ml', 900, 600, b => b.v(['#14B53A', '#FCD116', '#CE1126']));
  F('mr', 900, 600, b => {
    b.h(['#D01C1F', '#00A95C', '#D01C1F'], [1, 3, 1]);
    b.cr(450, 260, 165, 450, 190, 155, '#FFD700'); b.s(450, 215, 62, '#FFD700');
  });
  F('mu', 900, 600, b => b.h(['#EA2839', '#1A206D', '#FFD500', '#00A551']));
  F('ma', 900, 600, b => {
    b.r(0, 0, 900, 600, '#C1272D');
    const R = 160, pts = [];
    for (let k = 0; k < 5; k++) { const a = (-90 + k * 144) * Math.PI / 180; pts.push(450 + Math.cos(a) * R, 315 + Math.sin(a) * R); }
    b.p(pts, 'none', ' stroke="#006233" stroke-width="20" stroke-linejoin="miter"');
  });
  F('na', 900, 600, b => {
    b.p([0, 0, 900, 0, 0, 600], '#003580'); b.p([900, 0, 900, 600, 0, 600], '#009543');
    b.clip('<rect width="900" height="600"/>', () => { b.line(-30, 620, 930, -20, 200, WHITE); b.line(-30, 620, 930, -20, 140, '#D21034'); });
    const G = '#FFCE00';
    b.sun(175, 160, 95, 0.6, 12, G); b.c(175, 160, 52, '#003580'); b.c(175, 160, 44, G);
  });
  F('ne', 700, 600, b => { b.h(['#E05206', WHITE, '#0DB02B']); b.c(350, 300, 85, '#E05206'); });
  F('ng', 1200, 600, b => b.v(['#008751', WHITE, '#008751']));
  F('rw', 900, 600, b => {
    b.h(['#00A1DE', '#FAD201', '#20603D'], [2, 1, 1]);
    b.sun(765, 150, 88, 0.62, 24, '#E5BE01'); b.c(765, 150, 42, '#00A1DE'); b.c(765, 150, 35, '#E5BE01');
  });
  F('st', 1200, 600, b => {
    b.h(['#12AD2B', '#FFCE00', '#12AD2B'], [1, 2, 1]); b.p([0, 0, 360, 300, 0, 600], '#D21034');
    b.s(580, 300, 70, BLACK); b.s(880, 300, 70, BLACK);
  });
  F('sn', 900, 600, b => { b.v(['#00853F', '#FDEF42', '#E31B23']); b.s(450, 300, 90, '#00853F'); });
  F('sc', 1200, 600, b => {
    b.p([0, 600, 0, 0, 400, 0], '#003F87'); b.p([0, 600, 400, 0, 800, 0], '#FCD856');
    b.p([0, 600, 800, 0, 1200, 0, 1200, 200], '#D62828'); b.p([0, 600, 1200, 200, 1200, 400], WHITE);
    b.p([0, 600, 1200, 400, 1200, 600], '#007A3D');
  });
  F('sl', 900, 600, b => b.h(['#1EB53A', WHITE, '#0072C6']));
  F('so', 900, 600, b => { b.r(0, 0, 900, 600, '#4189DD'); b.s(450, 300, 140, WHITE); });
  F('za', 900, 600, b => {
    b.h(['#E03C31', '#001489']);
    b.clip('<rect width="900" height="600"/>', () => {
      const Y = 'M-40 -27L360 300L-40 627M360 300H940';
      b.path(Y, 'none', ' stroke="#fff" stroke-width="200" stroke-linejoin="miter"');
      b.path(Y, 'none', ' stroke="#007749" stroke-width="120" stroke-linejoin="miter"');
    });
    b.p([0, 75, 270, 300, 0, 525], '#FFB81C'); b.p([0, 125, 210, 300, 0, 475], BLACK);
  });
  F('ss', 1200, 600, b => {
    b.h([BLACK, WHITE, '#DA121A', WHITE, '#078930'], [6, 1, 6, 1, 6]); b.p([0, 0, 430, 300, 0, 600], '#0F47AF');
    b.s(145, 300, 72, '#FCDD09', 32);
  });
  F('sd', 1200, 600, b => { b.h(['#D21034', WHITE, BLACK]); b.p([0, 0, 400, 300, 0, 600], '#007229'); });
  F('tz', 900, 600, b => {
    b.p([0, 0, 900, 0, 0, 600], '#1EB53A'); b.p([900, 0, 900, 600, 0, 600], '#00A3DD');
    b.clip('<rect width="900" height="600"/>', () => { b.line(-30, 620, 930, -20, 190, '#FCD116'); b.line(-30, 620, 930, -20, 130, BLACK); });
  });
  F('tg', 1000, 618, b => {
    const s = 618 / 5;
    for (let i = 0; i < 5; i++) b.r(0, i * s, 1000, s + 0.5, i % 2 ? '#FFCE00' : '#006A4E');
    b.r(0, 0, 3 * s, 3 * s, '#D21034'); b.s(1.5 * s, 1.5 * s, 110, WHITE);
  });
  F('tn', 900, 600, b => {
    b.r(0, 0, 900, 600, '#E70013'); b.c(450, 300, 150, WHITE);
    b.cr(450, 300, 112, 478, 300, 90, '#E70013'); b.s(478, 300, 64, '#E70013', -90);
  });

  // ── Americas ──
  F('ag', 900, 600, b => {
    b.r(0, 0, 900, 600, '#CE1126');
    b.clip('<polygon points="0,0 900,0 450,600"/>', () => {
      b.r(0, 0, 900, 600, WHITE); b.r(0, 0, 900, 330, '#0072C6'); b.r(0, 0, 900, 230, BLACK);
      b.clip('<rect width="900" height="230"/>', () => { b.sun(450, 230, 150, 0.55, 16, YELLOW); b.c(450, 230, 72, YELLOW); });
    });
  });
  F('ar', 800, 500, b => {
    b.h(['#74ACDF', WHITE, '#74ACDF']);
    b.sun(400, 250, 62, 0.55, 32, '#F6B40E', 0, ' stroke="#85340A" stroke-width="1.5"'); b.c(400, 250, 34, '#F6B40E', ' stroke="#85340A" stroke-width="2"');
  });
  F('bs', 1200, 600, b => { b.h(['#00778B', '#FFC72C', '#00778B']); b.p([0, 0, 520, 300, 0, 600], BLACK); });
  F('bb', 900, 600, b => {
    b.v(['#00267F', '#FFC726', '#00267F']);
    b.path('M362 180Q370 330 450 340Q530 330 538 180', 'none', ' stroke="#000" stroke-width="24"');
    b.p([340, 190, 362, 140, 384, 190], BLACK); b.p([516, 190, 538, 140, 560, 190], BLACK);
    b.r(438, 170, 24, 300, BLACK); b.p([425, 180, 450, 130, 475, 180], BLACK);
    b.r(415, 370, 70, 18, BLACK);
  });
  F('bo', 1100, 750, b => b.h(['#D52B1E', '#F9E300', '#007934']));
  F('br', 1000, 700, b => {
    b.r(0, 0, 1000, 700, '#009C3B'); b.p([85, 350, 500, 85, 915, 350, 500, 615], '#FFDF00');
    b.c(500, 350, 175, '#002776');
    b.clip('<circle cx="500" cy="350" r="175"/>', () => {
      b.c(700, 1100, 785, 'none', ' stroke="#fff" stroke-width="32"');
      [[420, 430, 9], [470, 470, 7], [520, 445, 8], [560, 480, 7], [600, 420, 9], [455, 520, 7], [510, 505, 6], [400, 480, 6], [540, 395, 6], [610, 470, 6], [500, 560, 8], [570, 530, 6]].forEach(([x, y, r]) => b.s(x, y, r, WHITE));
      b.s(560, 300, 9, WHITE);
    });
  });
  F('ca', 1200, 600, b => {
    b.v(['#D80621', WHITE, '#D80621']);
    const L = [0, -1, 0.14, -0.72, 0.28, -0.8, 0.22, -0.3, 0.52, -0.62, 0.58, -0.48, 0.88, -0.56, 0.78, -0.22, 0.92, -0.14, 0.48, 0.24, 0.54, 0.4, 0.05, 0.34, 0.05, 0.9];
    const pts = [];
    for (let i = 0; i < L.length; i += 2) pts.push(600 + L[i] * 200, 310 + L[i + 1] * 220);
    for (let i = L.length - 2; i >= 0; i -= 2) if (L[i] !== 0) pts.push(600 - L[i] * 200, 310 + L[i + 1] * 220);
    b.p(pts, '#D80621');
  });
  F('cl', 900, 600, b => { b.h([WHITE, '#D52B1E']); b.r(0, 0, 300, 300, '#0039A6'); b.s(150, 150, 75, WHITE); });
  F('co', 900, 600, b => b.h(['#FCD116', '#003893', '#CE1126'], [2, 1, 1]));
  F('cr', 1000, 600, b => b.h(['#002B7F', WHITE, '#CE1126', WHITE, '#002B7F'], [1, 1, 2, 1, 1]));
  F('cu', 1200, 600, b => {
    for (let i = 0; i < 5; i++) b.r(0, i * 120, 1200, 120.5, i % 2 ? WHITE : '#002A8F');
    b.p([0, 0, 520, 300, 0, 600], '#CF142B'); b.s(173, 300, 95, WHITE);
  });
  F('do', 900, 600, b => {
    b.r(0, 0, 900, 600, WHITE);
    b.r(0, 0, 400, 250, '#002D62'); b.r(500, 0, 400, 250, '#CE1126'); b.r(0, 350, 400, 250, '#CE1126'); b.r(500, 350, 400, 250, '#002D62');
  });
  F('gd', 1000, 600, b => {
    b.r(0, 0, 1000, 600, '#CE1126');
    const x0 = 85, y0 = 85, x1 = 915, y1 = 515, cx = 500, cy = 300;
    b.p([x0, y0, x1, y0, cx, cy], '#FCD116'); b.p([x0, y1, x1, y1, cx, cy], '#FCD116');
    b.p([x0, y0, x0, y1, cx, cy], '#007A5E'); b.p([x1, y0, x1, y1, cx, cy], '#007A5E');
    b.c(cx, cy, 80, '#CE1126'); b.s(cx, cy, 60, '#FCD116');
    [300, 500, 700].forEach(x => { b.s(x, 42, 34, '#FCD116'); b.s(x, 558, 34, '#FCD116'); });
    b.e(185, 300, 30, 42, '#FCD116', ' transform="rotate(-25 185 300)"'); b.e(178, 300, 16, 30, '#CE1126', ' transform="rotate(-25 178 300)"');
  });
  F('gt', 800, 500, b => b.v(['#4997D0', WHITE, '#4997D0']));
  F('gy', 1000, 600, b => {
    b.r(0, 0, 1000, 600, '#009E49'); b.p([0, 0, 1000, 300, 0, 600], WHITE); b.p([0, 24, 930, 300, 0, 576], '#FCD116');
    b.p([0, 0, 520, 300, 0, 600], BLACK); b.p([0, 32, 466, 300, 0, 568], '#CE1126');
  });
  F('ht', 1000, 600, b => b.h(['#00209F', '#D21034']));
  F('hn', 1200, 600, b => {
    b.h(['#00BCE4', WHITE, '#00BCE4']);
    [[600, 300], [480, 255], [720, 255], [480, 345], [720, 345]].forEach(([x, y]) => b.s(x, y, 32, '#00BCE4'));
  });
  F('jm', 1200, 600, b => {
    b.r(0, 0, 1200, 600, BLACK); b.p([0, 0, 1200, 0, 600, 300], '#009B3A'); b.p([0, 600, 1200, 600, 600, 300], '#009B3A');
    b.clip('<rect width="1200" height="600"/>', () => { b.line(0, 0, 1200, 600, 90, '#FED100'); b.line(1200, 0, 0, 600, 90, '#FED100'); });
  });
  F('pa', 900, 600, b => {
    b.r(0, 0, 900, 600, WHITE); b.r(450, 0, 450, 300, '#DA121A'); b.r(0, 300, 450, 300, '#072357');
    b.s(225, 150, 62, '#072357'); b.s(675, 450, 62, '#DA121A');
  });
  F('pe', 900, 600, b => b.v(['#D91023', WHITE, '#D91023']));
  F('kn', 900, 600, b => {
    b.p([0, 0, 900, 0, 0, 600], '#009E49'); b.p([900, 0, 900, 600, 0, 600], '#CE1126');
    b.clip('<rect width="900" height="600"/>', () => { b.line(-20, 640, 920, -40, 210, '#FCD116'); b.line(-20, 640, 920, -40, 150, BLACK); });
    b.s(345, 360, 52, WHITE, -36); b.s(555, 240, 52, WHITE, -36);
  });
  F('lc', 1200, 600, b => {
    b.r(0, 0, 1200, 600, '#65CFFF');
    b.p([600, 75, 790, 525, 410, 525], WHITE); b.p([600, 140, 760, 525, 440, 525], BLACK); b.p([600, 300, 790, 525, 410, 525], '#FCD116');
  });
  F('vc', 900, 600, b => {
    b.v(['#002674', '#FCD116', '#009E60'], [1, 2, 1]);
    const d = (x, y) => b.p([x, y - 52, x + 32, y, x, y + 52, x - 32, y], '#009E60');
    d(395, 230); d(505, 230); d(450, 330);
  });
  F('sr', 900, 600, b => { b.h(['#377E3F', WHITE, '#B40A2D', WHITE, '#377E3F'], [2, 1, 4, 1, 2]); b.s(450, 300, 115, '#ECC81D'); });
  F('tt', 1000, 600, b => {
    b.r(0, 0, 1000, 600, '#CE1126');
    b.clip('<rect width="1000" height="600"/>', () => { b.line(-60, -36, 1060, 636, 210, WHITE); b.line(-60, -36, 1060, 636, 160, BLACK); });
  });
  F('us', 1900, 1000, b => {
    for (let i = 0; i < 13; i++) b.r(0, i * 1000 / 13, 1900, 1000 / 13 + 0.5, i % 2 ? WHITE : '#B22234');
    b.r(0, 0, 760, 7000 / 13, '#3C3B6E');
    for (let row = 0; row < 9; row++) {
      const n = row % 2 ? 5 : 6;
      for (let i = 0; i < n; i++) b.s(63.3 + (row % 2 ? 63.3 : 0) + i * 126.6, 53.8 + row * 53.8, 30.8, WHITE);
    }
  });
  F('uy', 900, 600, b => {
    for (let i = 0; i < 9; i++) b.r(0, i * 600 / 9, 900, 600 / 9 + 0.5, i % 2 ? '#0038A8' : WHITE);
    b.r(0, 0, 3000 / 9, 3000 / 9, WHITE);
    b.sun(166.7, 166.7, 120, 0.62, 16, '#FCD116', 0, ' stroke="#7B3F00" stroke-width="2"'); b.c(166.7, 166.7, 55, '#FCD116', ' stroke="#7B3F00" stroke-width="2"');
  });
  F('ve', 900, 600, b => {
    b.h(['#FFCC00', '#00247D', '#CF142B']);
    for (let k = 0; k < 8; k++) { const a = (-160 + k * 20) * Math.PI / 180; b.s(450 + Math.cos(a) * 125, 390 + Math.sin(a) * 125, 20, WHITE, (-160 + k * 20) + 90); }
  });

  // ── Oceania ──
  F('au', 1200, 600, b => {
    b.r(0, 0, 1200, 600, '#012169'); b.uj(0, 0, 600, 300);
    b.s(300, 450, 128, WHITE, 0, 7, 0.444);
    b.s(900, 500, 86, WHITE, 0, 7, 0.444); b.s(750, 262, 86, WHITE, 0, 7, 0.444); b.s(900, 100, 86, WHITE, 0, 7, 0.444);
    b.s(1033, 222, 86, WHITE, 0, 7, 0.444); b.s(960, 325, 50, WHITE, 0, 5, 0.4);
  });
  F('fm', 1900, 1000, b => {
    b.r(0, 0, 1900, 1000, '#75B2DD');
    [[950, 230], [950, 770], [680, 500], [1220, 500]].forEach(([x, y]) => b.s(x, y, 110, WHITE));
  });
  F('mh', 1900, 1000, b => {
    b.r(0, 0, 1900, 1000, '#003893');
    b.p([0, 760, 1900, 0, 1900, 170, 0, 840], '#DD7500'); b.p([0, 840, 1900, 170, 1900, 340, 0, 920], WHITE);
    b.sun(400, 330, 230, 0.35, 24, WHITE);
    b.s(400, 330, 320, WHITE, 0, 4, 0.12);
  });
  F('nr', 1200, 600, b => { b.r(0, 0, 1200, 600, '#002B7F'); b.r(0, 275, 1200, 50, '#FFC61E'); b.s(300, 450, 90, WHITE, 0, 12, 0.55); });
  F('nz', 1200, 600, b => {
    b.r(0, 0, 1200, 600, '#012169'); b.uj(0, 0, 600, 300);
    [[900, 135, 40], [790, 278, 36], [1005, 240, 34], [900, 470, 44]].forEach(([x, y, r]) => { b.s(x, y, r + 9, WHITE); b.s(x, y, r, '#C8102E'); });
  });
  F('pw', 800, 500, b => { b.r(0, 0, 800, 500, '#4AADD6'); b.c(350, 250, 150, '#FFDE00'); });
  F('ws', 1200, 600, b => {
    b.r(0, 0, 1200, 600, '#CE1126'); b.r(0, 0, 600, 300, '#002B7F');
    b.s(300, 58, 38, WHITE); b.s(205, 140, 38, WHITE); b.s(380, 120, 34, WHITE); b.s(300, 240, 42, WHITE); b.s(335, 172, 20, WHITE);
  });
  F('sb', 1200, 600, b => {
    b.p([0, 0, 1200, 0, 0, 600], '#0051BA'); b.p([1200, 0, 1200, 600, 0, 600], '#215B33');
    b.clip('<rect width="1200" height="600"/>', () => b.line(0, 600, 1200, 0, 50, '#FCD116'));
    [[110, 70], [290, 70], [200, 150], [110, 230], [290, 230]].forEach(([x, y]) => b.s(x, y, 42, WHITE));
  });
  F('to', 1200, 600, b => {
    b.r(0, 0, 1200, 600, '#C10000'); b.r(0, 0, 500, 300, WHITE);
    b.r(220, 60, 60, 180, '#C10000'); b.r(160, 120, 180, 60, '#C10000');
  });
  F('tv', 1200, 600, b => {
    b.r(0, 0, 1200, 600, '#009CDE'); b.uj(0, 0, 600, 300);
    [[680, 500], [760, 560], [800, 420], [880, 520], [950, 430], [1010, 330], [1060, 230], [1110, 130], [960, 70]].forEach(([x, y]) => b.s(x, y, 36, '#FFCE00'));
  });

  // ── country list (name, region, code): only flags drawn above ──
  const COUNTRIES = [
    ['Algeria', 'Africa', 'dz'], ['Antigua and Barbuda', 'Americas', 'ag'], ['Argentina', 'Americas', 'ar'], ['Armenia', 'Asia', 'am'],
    ['Australia', 'Oceania', 'au'], ['Austria', 'Europe', 'at'], ['Azerbaijan', 'Asia', 'az'], ['Bahamas', 'Americas', 'bs'],
    ['Bahrain', 'Asia', 'bh'], ['Bangladesh', 'Asia', 'bd'], ['Barbados', 'Americas', 'bb'], ['Belarus', 'Europe', 'by'],
    ['Belgium', 'Europe', 'be'], ['Benin', 'Africa', 'bj'], ['Bolivia', 'Americas', 'bo'], ['Bosnia and Herzegovina', 'Europe', 'ba'],
    ['Botswana', 'Africa', 'bw'], ['Brazil', 'Americas', 'br'], ['Bulgaria', 'Europe', 'bg'], ['Burkina Faso', 'Africa', 'bf'],
    ['Burundi', 'Africa', 'bi'], ['Cabo Verde', 'Africa', 'cv'], ['Cameroon', 'Africa', 'cm'], ['Canada', 'Americas', 'ca'],
    ['Central African Republic', 'Africa', 'cf'], ['Chad', 'Africa', 'td'], ['Chile', 'Americas', 'cl'], ['China', 'Asia', 'cn'],
    ['Colombia', 'Americas', 'co'], ['Comoros', 'Africa', 'km'], ['Costa Rica', 'Americas', 'cr'], ['Croatia', 'Europe', 'hr'],
    ['Cuba', 'Americas', 'cu'], ['Czech Republic', 'Europe', 'cz'], ["Côte d'Ivoire", 'Africa', 'ci'], ['DR Congo', 'Africa', 'cd'],
    ['Denmark', 'Europe', 'dk'], ['Djibouti', 'Africa', 'dj'], ['Dominican Republic', 'Americas', 'do'], ['Eritrea', 'Africa', 'er'],
    ['Estonia', 'Europe', 'ee'], ['Ethiopia', 'Africa', 'et'], ['Micronesia', 'Oceania', 'fm'], ['Finland', 'Europe', 'fi'],
    ['France', 'Europe', 'fr'], ['Gabon', 'Africa', 'ga'], ['Gambia', 'Africa', 'gm'], ['Georgia', 'Asia', 'ge'],
    ['Germany', 'Europe', 'de'], ['Ghana', 'Africa', 'gh'], ['Greece', 'Europe', 'gr'], ['Grenada', 'Americas', 'gd'],
    ['Guatemala', 'Americas', 'gt'], ['Guinea', 'Africa', 'gn'], ['Guinea-Bissau', 'Africa', 'gw'], ['Guyana', 'Americas', 'gy'],
    ['Haiti', 'Americas', 'ht'], ['Honduras', 'Americas', 'hn'], ['Hungary', 'Europe', 'hu'], ['Iceland', 'Europe', 'is'],
    ['India', 'Asia', 'in'], ['Indonesia', 'Asia', 'id'], ['Ireland', 'Europe', 'ie'], ['Israel', 'Asia', 'il'],
    ['Italy', 'Europe', 'it'], ['Jamaica', 'Americas', 'jm'], ['Japan', 'Asia', 'jp'], ['Jordan', 'Asia', 'jo'],
    ['Kenya', 'Africa', 'ke'], ['Kuwait', 'Asia', 'kw'], ['Kyrgyzstan', 'Asia', 'kg'], ['Laos', 'Asia', 'la'],
    ['Latvia', 'Europe', 'lv'], ['Lebanon', 'Asia', 'lb'], ['Lesotho', 'Africa', 'ls'], ['Liberia', 'Africa', 'lr'],
    ['Libya', 'Africa', 'ly'], ['Liechtenstein', 'Europe', 'li'], ['Lithuania', 'Europe', 'lt'], ['Luxembourg', 'Europe', 'lu'],
    ['Madagascar', 'Africa', 'mg'], ['Malawi', 'Africa', 'mw'], ['Malaysia', 'Asia', 'my'], ['Maldives', 'Asia', 'mv'],
    ['Mali', 'Africa', 'ml'], ['Malta', 'Europe', 'mt'], ['Marshall Islands', 'Oceania', 'mh'], ['Mauritania', 'Africa', 'mr'],
    ['Mauritius', 'Africa', 'mu'], ['Monaco', 'Europe', 'mc'], ['Mongolia', 'Asia', 'mn'], ['Morocco', 'Africa', 'ma'],
    ['Myanmar', 'Asia', 'mm'], ['Namibia', 'Africa', 'na'], ['Nauru', 'Oceania', 'nr'], ['Nepal', 'Asia', 'np'],
    ['Netherlands', 'Europe', 'nl'], ['New Zealand', 'Oceania', 'nz'], ['Niger', 'Africa', 'ne'], ['Nigeria', 'Africa', 'ng'],
    ['North Korea', 'Asia', 'kp'], ['North Macedonia', 'Europe', 'mk'], ['Norway', 'Europe', 'no'], ['Pakistan', 'Asia', 'pk'],
    ['Palau', 'Oceania', 'pw'], ['Panama', 'Americas', 'pa'], ['Peru', 'Americas', 'pe'], ['Philippines', 'Asia', 'ph'],
    ['Poland', 'Europe', 'pl'], ['Portugal', 'Europe', 'pt'], ['Qatar', 'Asia', 'qa'], ['Republic of the Congo', 'Africa', 'cg'],
    ['Romania', 'Europe', 'ro'], ['Russia', 'Europe', 'ru'], ['Rwanda', 'Africa', 'rw'], ['Saint Kitts and Nevis', 'Americas', 'kn'],
    ['Saint Lucia', 'Americas', 'lc'], ['Saint Vincent and the Grenadines', 'Americas', 'vc'], ['Samoa', 'Oceania', 'ws'], ['San Marino', 'Europe', 'sm'],
    ['Sao Tome and Principe', 'Africa', 'st'], ['Senegal', 'Africa', 'sn'], ['Serbia', 'Europe', 'rs'], ['Seychelles', 'Africa', 'sc'],
    ['Sierra Leone', 'Africa', 'sl'], ['Singapore', 'Asia', 'sg'], ['Slovakia', 'Europe', 'sk'], ['Slovenia', 'Europe', 'si'],
    ['Solomon Islands', 'Oceania', 'sb'], ['Somalia', 'Africa', 'so'], ['South Africa', 'Africa', 'za'], ['South Korea', 'Asia', 'kr'],
    ['South Sudan', 'Africa', 'ss'], ['Spain', 'Europe', 'es'], ['Palestine', 'Asia', 'ps'], ['Sudan', 'Africa', 'sd'],
    ['Suriname', 'Americas', 'sr'], ['Sweden', 'Europe', 'se'], ['Switzerland', 'Europe', 'ch'], ['Syria', 'Asia', 'sy'],
    ['Taiwan', 'Asia', 'tw'], ['Tajikistan', 'Asia', 'tj'], ['Tanzania', 'Africa', 'tz'], ['Thailand', 'Asia', 'th'],
    ['Timor-Leste', 'Asia', 'tl'], ['Togo', 'Africa', 'tg'], ['Tonga', 'Oceania', 'to'], ['Trinidad and Tobago', 'Americas', 'tt'],
    ['Tunisia', 'Africa', 'tn'], ['Tuvalu', 'Oceania', 'tv'], ['Türkiye', 'Asia', 'tr'], ['Ukraine', 'Europe', 'ua'],
    ['United Arab Emirates', 'Asia', 'ae'], ['United Kingdom', 'Europe', 'gb'], ['United States', 'Americas', 'us'], ['Uruguay', 'Americas', 'uy'],
    ['Uzbekistan', 'Asia', 'uz'], ['Venezuela', 'Americas', 've'], ['Vietnam', 'Asia', 'vn'], ['Yemen', 'Asia', 'ye'],
  ].filter(c => D[c[2]]);

  // a new string at every call: clip and mask ids stay unique on the page
  function svg(code) {
    const d = D[code];
    if (!d) return '';
    const [W, H, fn] = d;
    const b = Builder(W, H);
    fn(b);
    const outline = code === 'np' ? '' : `<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
    return (`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" overflow="hidden" aria-hidden="true" focusable="false">` +
      (b.defs.length ? `<defs>${b.defs.join('')}</defs>` : '') + b.out.join('') + outline + '</svg>');
  }
  window.FlagArt = {
    countries: COUNTRIES,
    has: code => !!D[code],
    svg,
    ratio: code => (D[code] ? D[code][0] / D[code][1] : 1.5),
    codes: () => Object.keys(D),
    // flags that look the same: never offered together as answers
    twins: { td: 'ro', ro: 'td', id: 'mc', mc: 'id' },
  };
})();
