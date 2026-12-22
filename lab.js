/* =========================================================================
   ИНТЕРАКТИВНАЯ ЛАБОРАТОРИЯ
   ========================================================================= */
(function() {
  'use strict';

  // ---------- Безопасный escapeHtml (на случай если script.js ещё не загружен) ----------
  const esc = (typeof escapeHtml === 'function')
    ? escapeHtml
    : function(s) {
        return String(s ?? '').replace(/[&<>"']/g, c => (
          { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]
        ));
      };

  // ---------- Вспомогательные ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function fmtNum(v, dec = 2) {
    const n = Number(v);
    if (!isFinite(n)) return '—';
    return Math.abs(n - Math.round(n)) < 0.001 ? String(Math.round(n)) : n.toFixed(dec);
  }

  // ---------- Анимации (CSS keyframes) ----------
  const style = document.createElement('style');
  style.textContent = `
    @keyframes lab-fadeIn { from { opacity:0; transform:scale(0.6); } to { opacity:1; transform:scale(1); } }
    @keyframes lab-pulse { 0%,100% { opacity:0.55; } 50% { opacity:1; } }
    @keyframes lab-flow  { to { stroke-dashoffset: -20; } }
    @keyframes lab-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
    @keyframes lab-bubble { 0% { transform: translateY(0); opacity:0; } 20% { opacity:1; } 100% { transform: translateY(-40px); opacity:0; } }
    .lab-fadeIn { animation: lab-fadeIn .35s ease-out both; }
    .lab-pulse  { animation: lab-pulse 1.6s ease-in-out infinite; }
    .lab-flow-line { stroke-dasharray: 4 4; animation: lab-flow 0.9s linear infinite; }
    .lab-float  { animation: lab-float 2.4s ease-in-out infinite; }
    .lab-bubble { animation: lab-bubble 2.2s ease-out infinite; }
  `;
  document.head.appendChild(style);

  // ---------- Состояние ----------
  const LAB_STATE = {
    initialized: false,
    currentId: null,
    params: {},
    log: [],
    renderScheduled: false
  };

  try {
    const saved = localStorage.getItem('vu_lab_log');
    if (saved) LAB_STATE.log = JSON.parse(saved);
  } catch (e) { LAB_STATE.log = []; }

  // ---------- Конфигурация: контролы + визуализация + метрики ----------
  const LAB_CONFIG = {
    // 1. ПЛОЩАДЬ И ПЕРИМЕТР
    area: {
      initialParams: { w: 5, h: 4, shape: 'rect' },
      controls: [
        { key: 'shape', label: 'Фигура', type: 'select', options: [
          { value: 'rect', label: 'Прямоугольник' },
          { value: 'triangle', label: 'Прямоугольный треугольник' }
        ]},
        { key: 'w', label: 'Ширина', type: 'range', min: 2, max: 20, step: 0.5, unit: 'см' },
        { key: 'h', label: 'Высота', type: 'range', min: 2, max: 20, step: 0.5, unit: 'см' }
      ],
     stage: (p) => {
  const w = +p.w, h = +p.h, shape = p.shape;
  const isRect = shape === 'rect';
  const area = isRect ? w * h : 0.5 * w * h;
  const perim = isRect ? 2*(w+h) : w + h + Math.sqrt(w*w + h*h);
  const sc = Math.min(180 / w, 120 / h);
  const sw = w * sc, sh = h * sc;
  const ox = 40, oy = 30;
  let units = '';
  if (isRect) {
    for (let i = 0; i < Math.round(w); i++)
      for (let j = 0; j < Math.round(h); j++)
        units += `<rect x="${ox + i*sc}" y="${oy + j*sc}" width="${sc}" height="${sc}" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="0.5"/>`;
  }
  const shapeEl = isRect
    ? `<rect x="${ox}" y="${oy}" width="${sw}" height="${sh}" fill="url(#areaGrad)" stroke="#38bdf8" stroke-width="2.5"/>`
    : `<polygon points="${ox},${oy+sh} ${ox+sw},${oy+sh} ${ox},${oy}" fill="url(#areaGrad)" stroke="#38bdf8" stroke-width="2.5"/>`;
  const formula = isRect
    ? `S = a · b = ${fmtNum(w)} · ${fmtNum(h)} = ${fmtNum(area)} см²`
    : `S = ½ · a · b = ½ · ${fmtNum(w)} · ${fmtNum(h)} = ${fmtNum(area)} см²`;
  return `<svg viewBox="0 0 420 260" style="width:100%;max-width:420px;height:auto;">
    <defs><linearGradient id="areaGrad" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#38bdf8" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#a78bfa" stop-opacity="0.28"/>
    </linearGradient></defs>
    ${shapeEl}${units}
    <line x1="${ox}" y1="${oy+sh+22}" x2="${ox+sw}" y2="${oy+sh+22}" stroke="#22d3ee" stroke-width="1.5"/>
    <line x1="${ox}" y1="${oy+sh+16}" x2="${ox}" y2="${oy+sh+28}" stroke="#22d3ee" stroke-width="1.5"/>
    <line x1="${ox+sw}" y1="${oy+sh+16}" x2="${ox+sw}" y2="${oy+sh+28}" stroke="#22d3ee" stroke-width="1.5"/>
    <text x="${ox+sw/2}" y="${oy+sh+44}" text-anchor="middle" fill="#22d3ee" font-size="13" font-weight="700">${fmtNum(w)} см</text>
    <line x1="${ox-14}" y1="${oy}" x2="${ox-14}" y2="${oy+sh}" stroke="#22d3ee" stroke-width="1.5"/>
    <text x="${ox-22}" y="${oy+sh/2}" text-anchor="end" fill="#22d3ee" font-size="13" font-weight="700">${fmtNum(h)} см</text>
    <g>
      <rect x="250" y="20" width="160" height="105" rx="12" fill="rgba(15,23,42,0.85)" stroke="rgba(56,189,248,0.4)" stroke-width="1.5"/>
      <text x="330" y="42" text-anchor="middle" fill="#94a3b8" font-size="10" font-weight="800" letter-spacing="0.08em">ПЛОЩАДЬ</text>
      <text x="330" y="70" text-anchor="middle" fill="#38bdf8" font-size="22" font-weight="900">${fmtNum(area)} см²</text>
      <line x1="270" y1="80" x2="390" y2="80" stroke="rgba(255,255,255,0.1)"/>
      <text x="330" y="96" text-anchor="middle" fill="#94a3b8" font-size="9" font-weight="800" letter-spacing="0.08em">ПЕРИМЕТР</text>
      <text x="330" y="115" text-anchor="middle" fill="#a78bfa" font-size="14" font-weight="800">${fmtNum(perim)} см</text>
    </g>
    <text x="210" y="240" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="800">${formula}</text>
  </svg>`;
},
      metrics: (p) => {
        const w = +p.w, h = +p.h;
        const area = p.shape === 'rect' ? w*h : 0.5*w*h;
        const perim = p.shape === 'rect' ? 2*(w+h) : w + h + Math.sqrt(w*w + h*h);
        return [
          { label: 'Площадь', value: fmtNum(area) + ' см²' },
          { label: 'Периметр', value: fmtNum(perim) + ' см' }
        ];
      }
    },

    // 2. ДРОБИ
    fraction: {
      initialParams: { num: 1, den: 2 },
      controls: [
        { key: 'num', label: 'Числитель', type: 'range', min: 0, max: 12, step: 1 },
        { key: 'den', label: 'Знаменатель', type: 'range', min: 1, max: 12, step: 1 }
      ],
            stage: (p) => {
        const num = +p.num, den = Math.max(1, +p.den);
        const frac = num / den;
        const cx = 110, cy = 130, r = 80;
        let pieSlices = '';
        for (let i = 0; i < den; i++) {
          const start = -Math.PI/2 + (i/den) * 2*Math.PI;
          const end = start + (1/den) * 2*Math.PI;
          const x1 = cx + r*Math.cos(start), y1 = cy + r*Math.sin(start);
          const x2 = cx + r*Math.cos(end), y2 = cy + r*Math.sin(end);
          const large = (1/den) > 0.5 ? 1 : 0;
          const filled = i < num;
          pieSlices += `<path d="M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z"
            fill="${filled ? '#38bdf8' : 'rgba(56,189,248,0.08)'}"
            stroke="${filled ? '#0ea5e9' : '#334155'}" stroke-width="1.5"/>`;
        }
        const barX = 220, barY = 90, barW = 170, barH = 26;
        const filledW = barW * Math.min(frac, 1);
        const refCx = 300, refCy = 175, refR = 30;
        return `<svg viewBox="0 0 420 260" style="width:100%;max-width:420px;height:auto;">
          <defs><linearGradient id="fracGrad" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#a78bfa"/>
          </linearGradient></defs>
          ${pieSlices}
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>
          <text x="${cx}" y="${cy + 8}" text-anchor="middle" fill="#f1f5f9" font-size="22" font-weight="900">${num}/${den}</text>
          <text x="${barX}" y="${barY - 10}" fill="#94a3b8" font-size="10" font-weight="800" letter-spacing="0.08em">ДОЛЯ ЦЕЛОГО</text>
          <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="6" fill="rgba(56,189,248,0.1)" stroke="rgba(56,189,248,0.3)"/>
          <rect x="${barX}" y="${barY}" width="${filledW}" height="${barH}" rx="6" fill="url(#fracGrad)"/>
          <text x="${barX + barW/2}" y="${barY + 18}" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="800">${(frac*100).toFixed(1)}%</text>
          <text x="${barX + barW + 8}" y="${barY + 18}" fill="#22d3ee" font-size="13" font-weight="800">${frac.toFixed(3)}</text>
          <text x="${refCx}" y="140" text-anchor="middle" fill="#94a3b8" font-size="10" font-weight="800">для сравнения</text>
          <circle cx="${refCx}" cy="${refCy}" r="${refR}" fill="rgba(167,139,250,0.15)" stroke="#a78bfa" stroke-width="2"/>
          <path d="M ${refCx} ${refCy} L ${refCx} ${refCy-refR} A ${refR} ${refR} 0 0 1 ${refCx} ${refCy+refR} Z" fill="#a78bfa" opacity="0.7"/>
          <text x="${refCx}" y="${refCy + 5}" text-anchor="middle" fill="#fff" font-size="13" font-weight="900">½</text>
          <text x="${refCx}" y="${refCy + 50}" text-anchor="middle" fill="#a78bfa" font-size="14" font-weight="800">
            ${frac > 0.5 ? '>' : frac < 0.5 ? '<' : '='} ½
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const frac = (+p.num) / Math.max(1, +p.den);
        return [
          { label: 'Дробь', value: `${p.num}/${p.den}` },
          { label: 'Десятичная', value: frac.toFixed(3) },
          { label: 'Проценты', value: (frac*100).toFixed(1) + '%' }
        ];
      }
    },

    // 3. ВЕРОЯТНОСТЬ
    probability: {
      initialParams: { tosses: 10, bias: 50 },
      controls: [
        { key: 'tosses', label: 'Число бросков', type: 'range', min: 5, max: 100, step: 5 },
        { key: 'bias', label: 'Вероятность орла', type: 'range', min: 0, max: 100, step: 5, unit: '%' }
      ],
            stage: (p) => {
        const tosses = Math.round(+p.tosses), bias = +p.bias;
        let seedVal = tosses * 1000 + bias;
        const results = [];
        let heads = 0;
        for (let i = 0; i < tosses; i++) {
          seedVal = (seedVal * 9301 + 49297) % 233280;
          const isH = (seedVal / 233280) < (bias / 100);
          if (isH) heads++;
          results.push(isH ? 1 : 0);
        }
        const tails = tosses - heads;
        const cumul = [];
        let h = 0;
        for (let i = 0; i < tosses; i++) {
          h += results[i];
          cumul.push(h / (i + 1) * 100);
        }
        const cols = Math.min(tosses, 10);
        const dotSize = 20;
        const gridW = cols * (dotSize + 4);
        const startX = (420 - gridW) / 2;
        const startY = 50;
        let dots = '';
        results.forEach((isH, i) => {
          const c = i % cols, r = Math.floor(i / cols);
          const cx = startX + c*(dotSize+4) + dotSize/2;
          const cy = startY + r*(dotSize+4) + dotSize/2;
          dots += `<g>
            <circle cx="${cx}" cy="${cy}" r="${dotSize/2}" fill="${isH ? '#fbbf24' : '#94a3b8'}"/>
            <text x="${cx}" y="${cy+4}" text-anchor="middle" font-size="10" font-weight="800" fill="#0f172a">${isH ? 'О' : 'Р'}</text>
          </g>`;
        });
        const gridH = Math.ceil(tosses / cols) * (dotSize + 4);
        const gx = 40, gy = startY + gridH + 20, gw = 340, gh = 60;
        const points = cumul.map((v, i) => {
          const x = gx + (tosses > 1 ? i / (tosses - 1) : 0) * gw;
          const y = gy + gh - (v / 100) * gh;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
        const expectedY = gy + gh - (bias/100) * gh;
        const svgH = gy + gh + 55;
        return `<svg viewBox="0 0 420 ${svgH}" style="width:100%;max-width:420px;height:auto;">
          <text x="210" y="28" text-anchor="middle" fill="#f1f5f9" font-size="13" font-weight="800">
            Брошено ${tosses} монет · орёл: ${heads} (${(heads/tosses*100).toFixed(1)}%)
          </text>
          ${dots}
          <rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" rx="6" fill="rgba(15,23,42,0.5)" stroke="rgba(255,255,255,0.1)"/>
          <line x1="${gx}" y1="${expectedY}" x2="${gx+gw}" y2="${expectedY}" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="4 4"/>
          <text x="${gx+gw+4}" y="${expectedY+4}" fill="#fbbf24" font-size="9" font-weight="700">${bias}%</text>
          <polyline points="${points}" fill="none" stroke="#38bdf8" stroke-width="2"/>
          <text x="${gx-6}" y="${gy+gh/2}" text-anchor="end" fill="#94a3b8" font-size="9">%</text>
          <text x="${gx+gw/2}" y="${gy+gh+14}" text-anchor="middle" fill="#94a3b8" font-size="10">броски →</text>
          <text x="${gx}" y="${gy+gh+35}" fill="#38bdf8" font-size="10" font-weight="700">— доля орла</text>
          <text x="${gx+150}" y="${gy+gh+35}" fill="#fbbf24" font-size="10" font-weight="700">-- ожидание (${bias}%)</text>
        </svg>`;
      },
      metrics: (p) => {
        const tosses = +p.tosses, bias = +p.bias;
        let seedVal = tosses * 1000 + bias, heads = 0;
        for (let i = 0; i < tosses; i++) {
          seedVal = (seedVal * 9301 + 49297) % 233280;
          if ((seedVal / 233280) < (bias / 100)) heads++;
        }
        return [
          { label: 'Орёл', value: `${heads} (${(heads/tosses*100).toFixed(1)}%)` },
          { label: 'Решка', value: `${tosses-heads} (${((tosses-heads)/tosses*100).toFixed(1)}%)` }
        ];
      }
    },

    // 4. КЛАССИФИКАЦИЯ ВЕЩЕСТВ
    classify: {
      initialParams: { sample: 'fe', temp: 20 },
      controls: [
        { key: 'sample', label: 'Образец', type: 'select', options: [
          { value: 'cu', label: 'Медь (Cu)' },
          { value: 'fe', label: 'Железо (Fe)' },
          { value: 'al', label: 'Алюминий (Al)' },
          { value: 'zn', label: 'Цинк (Zn)' },
          { value: 'au', label: 'Золото (Au)' },
          { value: 'h2o', label: 'Вода (H₂O)' },
          { value: 'nacl', label: 'Соль (NaCl)' }
        ]},
        { key: 'temp', label: 'Температура', type: 'range', min: 0, max: 1600, step: 10, unit: '°C' }
      ],
      stage: (p) => {
        const info = {
          cu:   { name: 'Медь',       melt: 1085, color: '#d97706' },
          fe:   { name: 'Железо',     melt: 1538, color: '#64748b' },
          al:   { name: 'Алюминий',   melt: 660,  color: '#cbd5e1' },
          zn:   { name: 'Цинк',       melt: 420,  color: '#94a3b8' },
          au:   { name: 'Золото',     melt: 1064, color: '#facc15' },
          h2o:  { name: 'Вода',       melt: 0,    color: '#38bdf8', boil: 100 },
          nacl: { name: 'Соль',       melt: 801,  color: '#f8fafc' }
        }[p.sample] || { name: p.sample, melt: 500, color: '#94a3b8' };
        const t = +p.temp;
        let state = 'твёрдое';
        if (info.boil && t >= info.boil) state = 'газообразное';
        else if (t >= info.melt) state = 'жидкое';
        const tFrac = Math.min(1, t / 1600);
        return `<svg viewBox="0 0 420 280" style="width:100%;max-width:420px;height:auto;">
          <text x="210" y="30" text-anchor="middle" fill="#f1f5f9" font-size="16" font-weight="800">${info.name}</text>
          <rect x="150" y="80" width="120" height="120" rx="14" fill="${info.color}" stroke="#0f172a" stroke-width="2"/>
          <text x="210" y="150" text-anchor="middle" fill="#0f172a" font-size="14" font-weight="800">${state.toUpperCase()}</text>
          <rect x="80" y="220" width="260" height="20" rx="10" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)"/>
          <rect x="80" y="220" width="${260*tFrac}" height="20" rx="10" fill="url(#g)"/>
          <defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#f87171"/>
          </linearGradient></defs>
          <text x="210" y="258" text-anchor="middle" fill="#38bdf8" font-size="14" font-weight="800">${t}°C</text>
          <line x1="${80 + 260*(info.melt/1600)}" y1="220" x2="${80 + 260*(info.melt/1600)}" y2="240" stroke="#fbbf24" stroke-width="2"/>
          <text x="${80 + 260*(info.melt/1600)}" y="215" text-anchor="middle" fill="#fbbf24" font-size="10" font-weight="700">tпл=${info.melt}°C</text>
        </svg>`;
      },
      metrics: (p) => {
        const info = {
          cu:   { name: 'Медь',       melt: 1085 },
          fe:   { name: 'Железо',     melt: 1538 },
          al:   { name: 'Алюминий',   melt: 660 },
          zn:   { name: 'Цинк',       melt: 420 },
          au:   { name: 'Золото',     melt: 1064 },
          h2o:  { name: 'Вода',       melt: 0, boil: 100 },
          nacl: { name: 'Соль',       melt: 801 }
        }[p.sample] || { name: p.sample, melt: 500 };
        const t = +p.temp;
        let state = 'твёрдое';
        if (info.boil && t >= info.boil) state = 'газ';
        else if (t >= info.melt) state = 'жидкость';
        return [
          { label: 'Вещество', value: info.name },
          { label: 'Температура', value: t + '°C' },
          { label: 'Состояние', value: state }
        ];
      }
    },

    // 5. ТЕНЬ И ПОЛУТЕНЬ
    shadow: {
      initialParams: { dist: 30, objH: 10 },
      controls: [
        { key: 'dist', label: 'Расстояние от источника', type: 'range', min: 10, max: 100, step: 5, unit: 'см' },
        { key: 'objH', label: 'Высота предмета', type: 'range', min: 4, max: 30, step: 1, unit: 'см' }
      ],
      stage: (p) => {
        const dist = +p.dist, objH = +p.objH;
        const screenDist = 150;
        const shadowH = objH * screenDist / dist;
        const sx = 60, sy = 80;
        const objX = sx + dist * 2;
        const objHpx = objH * 3;
        const screenX = sx + screenDist * 2;
        const shHpx = Math.min(shadowH * 3, 200);
        return `<svg viewBox="0 0 420 300" style="width:100%;max-width:420px;height:auto;">
          <circle cx="${sx}" cy="${sy+30}" r="12" fill="#fbbf24"/>
          <circle cx="${sx}" cy="${sy+30}" r="20" fill="#fbbf24" opacity="0.25" class="lab-pulse"/>
          <line x1="${sx}" y1="${sy+30}" x2="${objX}" y2="${sy+30 - objHpx/2}" stroke="#fbbf24" stroke-width="1" opacity="0.4"/>
          <line x1="${sx}" y1="${sy+30}" x2="${objX}" y2="${sy+30 + objHpx/2}" stroke="#fbbf24" stroke-width="1" opacity="0.4"/>
          <rect x="${objX-6}" y="${sy+30-objHpx/2}" width="12" height="${objHpx}" fill="#38bdf8" stroke="#0ea5e9" stroke-width="1.5"/>
          <line x1="${screenX}" y1="40" x2="${screenX}" y2="260" stroke="#94a3b8" stroke-width="3"/>
          <line x1="${sx}" y1="${sy+30}" x2="${screenX}" y2="${sy+30 - shHpx/2}" stroke="#fbbf24" stroke-width="1" stroke-dasharray="4 3" opacity="0.7"/>
          <line x1="${sx}" y1="${sy+30}" x2="${screenX}" y2="${sy+30 + shHpx/2}" stroke="#fbbf24" stroke-width="1" stroke-dasharray="4 3" opacity="0.7"/>
          <rect x="${screenX}" y="${sy+30-shHpx/2}" width="14" height="${shHpx}" fill="rgba(15,23,42,0.85)" stroke="#fbbf24"/>
          <text x="${(sx+objX)/2}" y="${sy+80}" text-anchor="middle" fill="#38bdf8" font-size="12" font-weight="700">d = ${dist} см</text>
          <text x="${objX}" y="${sy+30+objHpx/2+20}" text-anchor="middle" fill="#38bdf8" font-size="11" font-weight="700">h = ${objH} см</text>
          <text x="${screenX}" y="${sy+30+shHpx/2+20}" text-anchor="middle" fill="#fbbf24" font-size="11" font-weight="700">тень: ${fmtNum(shadowH,1)} см</text>
        </svg>`;
      },
      metrics: (p) => {
        const shadowH = (+p.objH) * 150 / (+p.dist);
        return [
          { label: 'Расстояние d', value: p.dist + ' см' },
          { label: 'Высота h', value: p.objH + ' см' },
          { label: 'Высота тени', value: fmtNum(shadowH,1) + ' см' }
        ];
      }
    },

    // 6. КРУГОВОРОТ ВОДЫ
    cycle: {
      initialParams: { sun: 40, wind: 30 },
      controls: [
        { key: 'sun', label: 'Нагрев (солнце)', type: 'range', min: 0, max: 100, step: 5, unit: '%' },
        { key: 'wind', label: 'Ветер', type: 'range', min: 0, max: 100, step: 5, unit: '%' }
      ],
      stage: (p) => {
        const sun = +p.sun, wind = +p.wind;
        const evap = Math.min(100, sun * 0.7 + wind * 0.3);
        const rain = Math.min(100, evap * 0.9);
        return `<svg viewBox="0 0 420 320" style="width:100%;max-width:420px;height:auto;">
          <circle cx="70" cy="50" r="26" fill="#fbbf24" opacity="${0.4 + sun/200}"/>
          <circle cx="70" cy="50" r="34" fill="#fbbf24" opacity="0.15" class="lab-pulse"/>
          <text x="70" y="55" text-anchor="middle" font-size="14" font-weight="800" fill="#78350f">☀</text>
          <path d="M 40 240 Q 210 260 380 240 L 380 280 Q 210 300 40 280 Z" fill="#0ea5e9" opacity="0.7"/>
          <text x="210" y="278" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">МОРЕ</text>
          ${Array.from({length: 5}).map((_,i) =>
            `<circle cx="${120 + i*45}" cy="220" r="4" fill="#38bdf8" class="lab-bubble" style="animation-delay: ${i*0.4}s;"/>`
          ).join('')}
          <path d="M 130 100 Q 210 60 290 100 Q 260 140 210 130 Q 160 140 130 100 Z" fill="#e2e8f0" opacity="${0.4 + evap/200}"/>
          <text x="210" y="105" text-anchor="middle" font-size="10" font-weight="800" fill="#0f172a">☁ облако</text>
          ${Array.from({length: Math.round(rain/15)}).map((_,i) =>
            `<line x1="${180 + i*18}" y1="140" x2="${178 + i*18}" y2="170" stroke="#38bdf8" stroke-width="2" opacity="0.85"/>`
          ).join('')}
          <text x="210" y="200" text-anchor="middle" font-size="12" font-weight="700" fill="#e2e8f0">
            Испарение: ${evap.toFixed(0)}% · Осадки: ${rain.toFixed(0)}%
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const evap = Math.min(100, (+p.sun) * 0.7 + (+p.wind) * 0.3);
        return [
          { label: 'Испарение', value: evap.toFixed(0) + '%' },
          { label: 'Осадки', value: (evap * 0.9).toFixed(0) + '%' }
        ];
      }
    },

    // 7. ФОТОСИНТЕЗ
    photo: {
      initialParams: { light: 40, co2: 40 },
      controls: [
        { key: 'light', label: 'Освещённость', type: 'range', min: 0, max: 100, step: 5, unit: '%' },
        { key: 'co2', label: 'CO₂', type: 'range', min: 0, max: 100, step: 5, unit: '%' }
      ],
      stage: (p) => {
        const light = +p.light, co2 = +p.co2;
        const o2 = Math.min(light, co2);
        const bubbles = Math.round(o2 / 15);
        return `<svg viewBox="0 0 420 320" style="width:100%;max-width:420px;height:auto;">
          <rect x="0" y="0" width="420" height="320" fill="rgba(56,189,248,0.04)"/>
          <circle cx="60" cy="50" r="26" fill="#fbbf24" opacity="${0.4 + light/200}"/>
          <circle cx="60" cy="50" r="36" fill="#fbbf24" opacity="0.18" class="lab-pulse"/>
          <line x1="210" y1="280" x2="210" y2="140" stroke="#22c55e" stroke-width="6" stroke-linecap="round"/>
          <ellipse cx="180" cy="130" rx="30" ry="18" fill="#22c55e" transform="rotate(-30 180 130)"/>
          <ellipse cx="240" cy="130" rx="30" ry="18" fill="#22c55e" transform="rotate(30 240 130)"/>
          <ellipse cx="210" cy="110" rx="26" ry="18" fill="#4ade80"/>
          <text x="210" y="114" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">🌿</text>
          ${Array.from({length: bubbles}).map((_,i) =>
            `<circle cx="${300 + (i%3)*25}" cy="220" r="6" fill="none" stroke="#38bdf8" stroke-width="2" class="lab-bubble" style="animation-delay:${i*0.35}s;"/>`
          ).join('')}
          <text x="350" y="115" text-anchor="middle" font-size="13" font-weight="800" fill="#38bdf8">O₂</text>
          <text x="60" y="105" text-anchor="middle" font-size="11" font-weight="700" fill="#fbbf24">☀ свет</text>
          <text x="60" y="130" text-anchor="middle" font-size="12" font-weight="700" fill="#e2e8f0">CO₂: ${co2}%</text>
          <rect x="80" y="290" width="260" height="16" rx="8" fill="rgba(255,255,255,0.08)"/>
          <rect x="80" y="290" width="${260*o2/100}" height="16" rx="8" fill="#22c55e"/>
          <text x="210" y="316" text-anchor="middle" font-size="11" font-weight="700" fill="#22c55e">Скорость фотосинтеза: ${o2}%</text>
        </svg>`;
      },
      metrics: (p) => {
        const o2 = Math.min(+p.light, +p.co2);
        return [
          { label: 'Свет', value: p.light + '%' },
          { label: 'CO₂', value: p.co2 + '%' },
          { label: 'Скорость O₂', value: o2 + '%' }
        ];
      }
    },

    // 8. СТРОЕНИЕ КЛЕТКИ
    cell: {
      initialParams: { organelle: 'nucleus', zoom: 200 },
      controls: [
        { key: 'organelle', label: 'Органоид', type: 'select', options: [
          { value: 'nucleus', label: 'Ядро' },
          { value: 'mitochondria', label: 'Митохондрия' },
          { value: 'ribosome', label: 'Рибосома' },
          { value: 'membrane', label: 'Мембрана' },
          { value: 'chloroplast', label: 'Хлоропласт' },
          { value: 'vacuole', label: 'Вакуоль' }
        ]},
        { key: 'zoom', label: 'Увеличение', type: 'range', min: 100, max: 1000, step: 50, unit: '×' }
      ],
      stage: (p) => {
        const organelle = p.organelle, zoom = +p.zoom;
        const names = {
          nucleus: 'Ядро', mitochondria: 'Митохондрия', ribosome: 'Рибосома',
          membrane: 'Мембрана', chloroplast: 'Хлоропласт', vacuole: 'Вакуоль'
        };
        const scale = 1 + (zoom - 100) / 1000;
        return `<svg viewBox="0 0 420 320" style="width:100%;max-width:420px;height:auto;">
          <ellipse cx="210" cy="160" rx="${140*scale}" ry="${100*scale}" fill="rgba(34,197,94,0.1)" stroke="#22c55e" stroke-width="3"/>
          <ellipse cx="210" cy="160" rx="${130*scale}" ry="${92*scale}" fill="none" stroke="#16a34a" stroke-width="1" stroke-dasharray="4 4"/>
          <circle cx="210" cy="160" r="${22*scale}" fill="${organelle==='nucleus'?'#8b5cf6':'rgba(139,92,246,0.4)'}" stroke="#a78bfa" stroke-width="2"/>
          <text x="210" y="${160+4}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">ядро</text>
          ${[0,1,2,3,4].map(i => {
            const ang = i * 1.25;
            const x = 210 + Math.cos(ang) * 80 * scale;
            const y = 160 + Math.sin(ang) * 55 * scale;
            return `<ellipse cx="${x}" cy="${y}" rx="${14*scale}" ry="${7*scale}" fill="${organelle==='mitochondria'?'#ef4444':'rgba(239,68,68,0.5)'}" stroke="#f87171" stroke-width="1"/>`;
          }).join('')}
          <ellipse cx="${150}" cy="${220}" rx="${25*scale}" ry="${12*scale}" fill="${organelle==='chloroplast'?'#22c55e':'rgba(34,197,94,0.45)'}" stroke="#16a34a" stroke-width="1"/>
          <ellipse cx="${280}" cy="${110}" rx="${30*scale}" ry="${20*scale}" fill="${organelle==='vacuole'?'rgba(56,189,248,0.8)':'rgba(56,189,248,0.3)'}" stroke="#38bdf8" stroke-width="1"/>
          <text x="210" y="30" text-anchor="middle" font-size="14" font-weight="800" fill="#f1f5f9">${names[organelle] || organelle} · ${zoom}×</text>
          <text x="210" y="308" text-anchor="middle" font-size="11" font-weight="700" fill="#94a3b8">Увеличение ${zoom}× · масштаб ×${scale.toFixed(2)}</text>
        </svg>`;
      },
      metrics: (p) => [
        { label: 'Органоид', value: p.organelle },
        { label: 'Увеличение', value: p.zoom + '×' }
      ]
    },

    // 9. ЭКОЛОГИЧЕСКАЯ ПИРАМИДА
    food: {
      initialParams: { biomass: 500, efficiency: 10 },
      controls: [
        { key: 'biomass', label: 'Биомасса продуцентов', type: 'range', min: 100, max: 5000, step: 100, unit: 'кДж' },
        { key: 'efficiency', label: 'КПД перехода', type: 'range', min: 5, max: 20, step: 1, unit: '%' }
      ],
      stage: (p) => {
        const b = +p.biomass, eff = +p.efficiency / 100;
        const l1 = b, l2 = b*eff, l3 = b*eff*eff, l4 = b*eff*eff*eff;
        const max = l1;
        const w1 = 300, w2 = w1*(l2/max), w3 = w1*(l3/max), w4 = w1*(l4/max);
        return `<svg viewBox="0 0 420 320" style="width:100%;max-width:420px;height:auto;">
          <rect x="${210-w1/2}" y="60" width="${w1}" height="55" fill="#22c55e" stroke="#16a34a"/>
          <text x="210" y="90" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">Продуценты · ${fmtNum(l1,0)} кДж</text>
          <rect x="${210-w2/2}" y="120" width="${w2}" height="55" fill="#84cc16" stroke="#65a30d"/>
          <text x="210" y="150" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">Консументы I · ${fmtNum(l2,1)} кДж</text>
          <rect x="${210-w3/2}" y="180" width="${w3}" height="55" fill="#fbbf24" stroke="#d97706"/>
          <text x="210" y="210" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">Консументы II · ${fmtNum(l3,2)} кДж</text>
          <rect x="${210-w4/2}" y="240" width="${w4}" height="55" fill="#f87171" stroke="#dc2626"/>
          <text x="210" y="270" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">Консументы III · ${fmtNum(l4,3)} кДж</text>
        </svg>`;
      },
      metrics: (p) => {
        const b = +p.biomass, eff = +p.efficiency/100;
        return [
          { label: 'Продуценты', value: b + ' кДж' },
          { label: 'Уровень 2', value: fmtNum(b*eff,1) + ' кДж' },
          { label: 'Уровень 3', value: fmtNum(b*eff*eff,2) + ' кДж' },
          { label: 'Уровень 4', value: fmtNum(b*eff*eff*eff,3) + ' кДж' }
        ];
      }
    },

    // 10. ВТОРОЙ ЗАКОН НЬЮТОНА
    force: {
      initialParams: { leftF: 10, rightF: 20, mass: 5 },
      controls: [
        { key: 'leftF', label: 'Сила влево', type: 'range', min: 0, max: 50, step: 5, unit: 'Н' },
        { key: 'rightF', label: 'Сила вправо', type: 'range', min: 0, max: 50, step: 5, unit: 'Н' },
        { key: 'mass', label: 'Масса', type: 'range', min: 1, max: 10, step: 0.5, unit: 'кг' }
      ],
      stage: (p) => {
        const lf = +p.leftF, rf = +p.rightF, m = +p.mass;
        const F = rf - lf;
        const a = F / m;
        const arrows = Math.max(1, Math.abs(F) / 10);
        const dir = F > 0 ? 1 : (F < 0 ? -1 : 0);
        return `<svg viewBox="0 0 420 300" style="width:100%;max-width:420px;height:auto;">
          <rect x="140" y="120" width="140" height="60" rx="8" fill="#38bdf8" stroke="#0ea5e9" stroke-width="2"/>
          <text x="210" y="155" text-anchor="middle" font-size="16" font-weight="800" fill="#0f172a">m = ${m} кг</text>
          <line x1="140" y1="150" x2="140-${Math.min(120,lf*2.4)}" y2="150" stroke="#f87171" stroke-width="4" marker-end="url(#arrL)"/>
          <text x="${140-Math.min(120,lf*2.4)/2}" y="140" text-anchor="middle" font-size="12" font-weight="800" fill="#f87171">F₁=${lf} Н</text>
          <line x1="280" y1="150" x2="280+${Math.min(120,rf*2.4)}" y2="150" stroke="#4ade80" stroke-width="4" marker-end="url(#arrR)"/>
          <text x="${280+Math.min(120,rf*2.4)/2}" y="140" text-anchor="middle" font-size="12" font-weight="800" fill="#4ade80">F₂=${rf} Н</text>
          <defs>
            <marker id="arrL" markerWidth="10" markerHeight="10" refX="1" refY="5" orient="auto"><path d="M 10 0 L 0 5 L 10 10 Z" fill="#f87171"/></marker>
            <marker id="arrR" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto"><path d="M 0 0 L 10 5 L 0 10 Z" fill="#4ade80"/></marker>
          </defs>
          <text x="210" y="230" text-anchor="middle" font-size="14" font-weight="800" fill="#38bdf8">
            F = ${fmtNum(F)} Н · a = ${fmtNum(a)} м/с²
          </text>
          <text x="210" y="255" text-anchor="middle" font-size="12" font-weight="700" fill="#a78bfa">
            ${dir === 0 ? '→ покой или равномерное движение' : dir > 0 ? '→ ускорение вправо' : '← ускорение влево'}
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const F = (+p.rightF) - (+p.leftF);
        const a = F / (+p.mass);
        return [
          { label: 'Равнодействующая', value: fmtNum(F) + ' Н' },
          { label: 'Ускорение', value: fmtNum(a) + ' м/с²' }
        ];
      }
    },

    // 11. ЗАКОН ОМА
    ohm: {
      initialParams: { voltage: 10, resistance: 2 },
      controls: [
        { key: 'voltage', label: 'Напряжение U', type: 'range', min: 0, max: 24, step: 0.5, unit: 'В' },
        { key: 'resistance', label: 'Сопротивление R', type: 'range', min: 1, max: 20, step: 0.5, unit: 'Ом' }
      ],
      stage: (p) => {
        const U = +p.voltage, R = Math.max(0.1, +p.resistance);
        const I = U / R;
        const cpath = 'M 90 80 L 330 80 L 330 220 L 90 220 Z';
        const dotCount = Math.max(2, Math.min(8, Math.round(I * 2)));
        return `<svg viewBox="0 0 420 300" style="width:100%;max-width:420px;height:auto;">
          <path d="${cpath}" fill="none" stroke="#38bdf8" stroke-width="3"/>
          <!-- Батарея -->
          <line x1="90" y1="80" x2="90" y2="90" stroke="#fbbf24" stroke-width="5"/>
          <line x1="90" y1="210" x2="90" y2="220" stroke="#fbbf24" stroke-width="3"/>
          <text x="70" y="150" fill="#fbbf24" font-size="13" font-weight="800" text-anchor="middle">U</text>
          <!-- Резистор -->
          <rect x="180" y="72" width="60" height="16" fill="#fbbf24" stroke="#d97706"/>
          <text x="210" y="60" text-anchor="middle" fill="#fbbf24" font-size="12" font-weight="800">R = ${R} Ом</text>
          <!-- Амперметр -->
          <circle cx="330" cy="150" r="20" fill="rgba(15,23,42,0.9)" stroke="#fbbf24" stroke-width="2"/>
          <text x="330" y="155" text-anchor="middle" fill="#fbbf24" font-size="13" font-weight="800">A</text>
          <!-- Ток: бегущие точки -->
          ${Array.from({length: dotCount}).map((_, i) => `
            <circle r="5" fill="#facc15">
              <animateMotion dur="2s" repeatCount="indefinite"
                path="${cpath}" begin="${(i/dotCount)*2}s"/>
            </circle>
          `).join('')}
          <text x="210" y="280" text-anchor="middle" fill="#f1f5f9" font-size="15" font-weight="800">
            I = U / R = ${U} / ${R} = ${I.toFixed(2)} А
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const I = (+p.voltage) / Math.max(0.1, +p.resistance);
        return [
          { label: 'Напряжение', value: p.voltage + ' В' },
          { label: 'Сопротивление', value: p.resistance + ' Ом' },
          { label: 'Сила тока', value: I.toFixed(2) + ' А' }
        ];
      }
    },

    // 12. СОБИРАЮЩАЯ ЛИНЗА
    lens: {
      initialParams: { objDist: 30, focal: 20 },
      controls: [
        { key: 'objDist', label: 'Расстояние до предмета d', type: 'range', min: 10, max: 100, step: 5, unit: 'см' },
        { key: 'focal', label: 'Фокусное расстояние F', type: 'range', min: 5, max: 30, step: 1, unit: 'см' }
      ],
      stage: (p) => {
        const d = +p.objDist, F = +p.focal;
        // 1/f = 1/d + 1/f' → f' = dF/(d-F)
        let fp, imgH, real;
        if (Math.abs(d - F) < 0.01) { fp = Infinity; imgH = Infinity; real = false; }
        else {
          fp = (d * F) / (d - F);
          imgH = F * 20 / (d - F) * 10; // relative scale
          real = fp > 0;
        }
        const cx = 210, cy = 130;
        const lensX = cx;
        const objX = cx - 130;
        const imgX = real ? cx + Math.min(150, Math.abs(fp) * 2) : cx - Math.min(150, Math.abs(fp) * 2);
        return `<svg viewBox="0 0 420 300" style="width:100%;max-width:420px;height:auto;">
          <line x1="20" y1="${cy}" x2="400" y2="${cy}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4 4"/>
          <ellipse cx="${lensX}" cy="${cy}" rx="10" ry="90" fill="rgba(56,189,248,0.3)" stroke="#38bdf8" stroke-width="2"/>
          <text x="${lensX}" y="${cy-100}" text-anchor="middle" font-size="11" font-weight="800" fill="#38bdf8">F=${F} см</text>
          <circle cx="${lensX - F*3}" cy="${cy}" r="3" fill="#38bdf8"/>
          <circle cx="${lensX + F*3}" cy="${cy}" r="3" fill="#38bdf8"/>
          <!-- Предмет -->
          <line x1="${objX}" y1="${cy}" x2="${objX}" y2="${cy-40}" stroke="#fbbf24" stroke-width="3"/>
          <text x="${objX}" y="${cy-45}" text-anchor="middle" font-size="11" font-weight="800" fill="#fbbf24">предмет</text>
          <text x="${objX}" y="${cy+20}" text-anchor="middle" font-size="11" font-weight="700" fill="#fbbf24">d=${d} см</text>
          <!-- Лучи -->
          <line x1="${objX}" y1="${cy-40}" x2="${lensX}" y2="${cy-40}" stroke="#fbbf24" stroke-width="1" stroke-dasharray="3 3"/>
          <line x1="${lensX}" y1="${cy-40}" x2="${imgX}" y2="${cy - (real ? 30 : -30)}" stroke="#fbbf24" stroke-width="1" stroke-dasharray="3 3"/>
          <line x1="${objX}" y1="${cy-40}" x2="${lensX}" y2="${cy}" stroke="#22c55e" stroke-width="1" stroke-dasharray="3 3"/>
          <line x1="${lensX}" y1="${cy}" x2="${imgX}" y2="${cy - (real ? 30 : -30)}" stroke="#22c55e" stroke-width="1" stroke-dasharray="3 3"/>
          <!-- Изображение -->
          ${isFinite(fp) ? `<line x1="${imgX}" y1="${cy}" x2="${imgX}" y2="${cy - (real ? 30 : -30)}" stroke="#f87171" stroke-width="3"/>` : ''}
          <text x="210" y="280" text-anchor="middle" fill="#f1f5f9" font-size="13" font-weight="800">
            ${isFinite(fp) ? `f' = ${fmtNum(fp,1)} см · ${real?'действительное':'мнимое'}` : 'Изображение в бесконечности'}
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const d = +p.objDist, F = +p.focal;
        let fp = Math.abs(d - F) < 0.01 ? Infinity : (d*F)/(d-F);
        return [
          { label: 'd', value: d + ' см' },
          { label: 'F', value: F + ' см' },
          { label: 'f′', value: isFinite(fp) ? fmtNum(fp,1) + ' см' : '∞' }
        ];
      }
    },

    // 13. ШКАЛА pH
    ph: {
      initialParams: { acidPct: 30, conc: 50 },
      controls: [
        { key: 'acidPct', label: 'Доля кислоты', type: 'range', min: 0, max: 100, step: 5, unit: '%' },
        { key: 'conc', label: 'Концентрация', type: 'range', min: 0, max: 100, step: 5, unit: '%' }
      ],
      stage: (p) => {
        const acidPct = +p.acidPct, conc = +p.conc;
        // pH от 0 до 14, линейно по acidPct (упрощённо)
        const pH = 14 - (acidPct / 100) * 14;
        const color = pH < 3 ? '#dc2626' : pH < 6 ? '#f97316' : pH < 8 ? '#22c55e' : pH < 11 ? '#38bdf8' : '#8b5cf6';
        const label = pH < 3 ? 'сильнокислотная' : pH < 6 ? 'кислая' : pH < 8 ? 'нейтральная' : pH < 11 ? 'щелочная' : 'сильнощелочная';
        return `<svg viewBox="0 0 420 300" style="width:100%;max-width:420px;height:auto;">
          <rect x="170" y="40" width="80" height="200" rx="8" fill="rgba(255,255,255,0.05)" stroke="#94a3b8" stroke-width="2"/>
          <rect x="175" y="${240 - 190*conc/100}" width="70" height="${190*conc/100}" rx="4" fill="${color}"/>
          <text x="210" y="270" text-anchor="middle" font-size="14" font-weight="800" fill="${color}">pH = ${pH.toFixed(1)}</text>
          <text x="210" y="290" text-anchor="middle" font-size="11" font-weight="700" fill="#94a3b8">${label}</text>
          <text x="30" y="50" font-size="10" font-weight="700" fill="#94a3b8">0</text>
          <text x="30" y="250" font-size="10" font-weight="700" fill="#94a3b8">14</text>
          <rect x="20" y="55" width="12" height="190" fill="url(#phgrad)"/>
          <defs><linearGradient id="phgrad" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stop-color="#dc2626"/>
            <stop offset="0.35" stop-color="#f97316"/>
            <stop offset="0.5" stop-color="#22c55e"/>
            <stop offset="0.7" stop-color="#38bdf8"/>
            <stop offset="1" stop-color="#8b5cf6"/>
          </linearGradient></defs>
        </svg>`;
      },
      metrics: (p) => {
        const pH = 14 - (+p.acidPct)/100*14;
        return [
          { label: 'pH', value: pH.toFixed(1) },
          { label: 'Концентрация', value: p.conc + '%' }
        ];
      }
    },

    // 14. РАСТВОРИМОСТЬ
    dissolve: {
      initialParams: { tempC: 30, soluteG: 20 },
      controls: [
        { key: 'tempC', label: 'Температура воды', type: 'range', min: 0, max: 100, step: 5, unit: '°C' },
        { key: 'soluteG', label: 'Масса вещества', type: 'range', min: 5, max: 100, step: 5, unit: 'г' }
      ],
      stage: (p) => {
        const t = +p.tempC, m = +p.soluteG;
        // Растворимость: 20 г при 20°C, растёт с температурой
        const solubility = 20 + (t - 20) * 0.6;
        const dissolved = Math.min(m, Math.max(0, solubility));
        const undissolved = Math.max(0, m - dissolved);
        const fillH = 190 * (dissolved / 100);
        return `<svg viewBox="0 0 420 320" style="width:100%;max-width:420px;height:auto;">
          <path d="M 140 60 L 280 60 L 260 280 L 160 280 Z" fill="rgba(56,189,248,0.15)" stroke="#38bdf8" stroke-width="2"/>
          <path d="M 160 280 L 260 280 L 258 280 L 258 280 Z" fill="#38bdf8" opacity="0.6"/>
          <rect x="160" y="${280 - 200}" width="100" height="200" fill="#38bdf8" opacity="0.55" clip-path="url(#beakerClip)"/>
          <defs><clipPath id="beakerClip"><path d="M 140 60 L 280 60 L 260 280 L 160 280 Z"/></clipPath></defs>
          <text x="210" y="50" text-anchor="middle" font-size="13" font-weight="800" fill="#38bdf8">${t}°C</text>
          <text x="210" y="300" text-anchor="middle" font-size="12" font-weight="700" fill="#f1f5f9">
            Растворено ${fmtNum(dissolved,1)} г из ${m} г
          </text>
          ${undissolved > 0.5 ? `<rect x="170" y="270" width="80" height="10" fill="#94a3b8" opacity="0.8"/>
            <text x="210" y="266" text-anchor="middle" font-size="10" font-weight="700" fill="#94a3b8">+ ${fmtNum(undissolved,1)} г осадка</text>` : ''}
        </svg>`;
      },
      metrics: (p) => {
        const t = +p.tempC, m = +p.soluteG;
        const solubility = Math.max(0, 20 + (t - 20) * 0.6);
        const dissolved = Math.min(m, solubility);
        return [
          { label: 'Растворимость', value: fmtNum(solubility,1) + ' г' },
          { label: 'Растворено', value: fmtNum(dissolved,1) + ' г' },
          { label: 'Осадок', value: fmtNum(Math.max(0, m-dissolved),1) + ' г' }
        ];
      }
    },

    // 15. РАЗДЕЛЕНИЕ СМЕСЕЙ
    mixture: {
      initialParams: { magnet: 40, filter: 30 },
      controls: [
        { key: 'magnet', label: 'Магнит (извлечение железа)', type: 'range', min: 0, max: 100, step: 5, unit: '%' },
        { key: 'filter', label: 'Фильтрация (песок)', type: 'range', min: 0, max: 100, step: 5, unit: '%' }
      ],
      stage: (p) => {
        const mag = +p.magnet, filt = +p.filter;
        const total = 100;
        const iron = 30, sand = 40, salt = 30;
        const ironRemoved = iron * mag / 100;
        const sandRemoved = sand * filt / 100;
        const saltRemoved = 0;
        return `<svg viewBox="0 0 420 300" style="width:100%;max-width:420px;height:auto;">
          <text x="210" y="30" text-anchor="middle" fill="#f1f5f9" font-size="14" font-weight="800">Смесь: железо + песок + соль</text>
          <!-- Компоненты -->
          <text x="70" y="80" font-size="11" font-weight="800" fill="#f1f5f9">Исходно:</text>
          <text x="70" y="105" font-size="12" font-weight="700" fill="#94a3b8">Fe: 30 г</text>
          <text x="70" y="125" font-size="12" font-weight="700" fill="#d97706">Песок: 40 г</text>
          <text x="70" y="145" font-size="12" font-weight="700" fill="#38bdf8">Соль: 30 г</text>
          <!-- После -->
          <text x="240" y="80" font-size="11" font-weight="800" fill="#22c55e">Извлечено:</text>
          <text x="240" y="105" font-size="12" font-weight="700" fill="#22c55e">Fe: ${fmtNum(ironRemoved,1)} г (${mag}%)</text>
          <text x="240" y="125" font-size="12" font-weight="700" fill="#22c55e">Песок: ${fmtNum(sandRemoved,1)} г (${filt}%)</text>
          <text x="240" y="145" font-size="12" font-weight="700" fill="#94a3b8">Соль: ${saltRemoved} г</text>
          <!-- Прогресс -->
          <rect x="70" y="180" width="280" height="20" rx="10" fill="rgba(255,255,255,0.08)"/>
          <rect x="70" y="180" width="${280*mag/100}" height="20" rx="10" fill="#ef4444"/>
          <text x="210" y="220" text-anchor="middle" font-size="11" font-weight="700" fill="#f1f5f9">Магнит: ${mag}%</text>
          <rect x="70" y="230" width="280" height="20" rx="10" fill="rgba(255,255,255,0.08)"/>
          <rect x="70" y="230" width="${280*filt/100}" height="20" rx="10" fill="#d97706"/>
          <text x="210" y="270" text-anchor="middle" font-size="11" font-weight="700" fill="#f1f5f9">Фильтр: ${filt}%</text>
        </svg>`;
      },
      metrics: (p) => [
        { label: 'Fe извлечено', value: fmtNum(30 * (+p.magnet)/100, 1) + ' г' },
        { label: 'Песок убран', value: fmtNum(40 * (+p.filter)/100, 1) + ' г' }
      ]
    },

    // 16. ЧАСОВЫЕ ПОЯСА
    time: {
      initialParams: { lon: 0, utcHour: 12 },
      controls: [
        { key: 'lon', label: 'Долгота', type: 'range', min: -180, max: 180, step: 15, unit: '°' },
        { key: 'utcHour', label: 'UTC (час)', type: 'range', min: 0, max: 23, step: 1, unit: 'ч' }
      ],
      stage: (p) => {
        const lon = +p.lon, utc = +p.utcHour;
        const localHour = ((utc + lon / 15) + 48) % 24;
        const hh = Math.floor(localHour);
        const mm = Math.floor((localHour - hh) * 60);
        // Аналоговые часы
        const cx = 210, cy = 130, r = 80;
        const hourAng = ((hh % 12) + (localHour - hh)) * 30 - 90;
        const minAng = (localHour - Math.floor(localHour)) * 360 - 90;
        const hx = cx + 40 * Math.cos(hourAng * Math.PI/180);
        const hy = cy + 40 * Math.sin(hourAng * Math.PI/180);
        const mx = cx + 60 * Math.cos(minAng * Math.PI/180);
        const my = cy + 60 * Math.sin(minAng * Math.PI/180);
        return `<svg viewBox="0 0 420 300" style="width:100%;max-width:420px;height:auto;">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(15,23,42,0.7)" stroke="#38bdf8" stroke-width="3"/>
          ${Array.from({length:12}).map((_,i) => {
            const a = i * 30 * Math.PI/180 - Math.PI/2;
            const x1 = cx + (r-8)*Math.cos(a), y1 = cy + (r-8)*Math.sin(a);
            const x2 = cx + (r-4)*Math.cos(a), y2 = cy + (r-4)*Math.sin(a);
            return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#94a3b8" stroke-width="2"/>`;
          }).join('')}
          <line x1="${cx}" y1="${cy}" x2="${hx}" y2="${hy}" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
          <line x1="${cx}" y1="${cy}" x2="${mx}" y2="${my}" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>
          <circle cx="${cx}" cy="${cy}" r="4" fill="#f1f5f9"/>
          <text x="210" y="240" text-anchor="middle" font-size="20" font-weight="800" fill="#38bdf8">
            ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}
          </text>
          <text x="210" y="265" text-anchor="middle" font-size="12" font-weight="700" fill="#94a3b8">
            UTC ${String(utc).padStart(2,'0')}:00 · долгота ${lon}° (${lon>=0?'в.д.':'з.д.'})
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const lon = +p.lon, utc = +p.utcHour;
        const local = ((utc + lon/15) + 48) % 24;
        const hh = Math.floor(local), mm = Math.floor((local-hh)*60);
        return [
          { label: 'UTC', value: `${String(utc).padStart(2,'0')}:00` },
          { label: 'Местное время', value: `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}` }
        ];
      }
    },

    // 17. ПАРНИКОВЫЙ ЭФФЕКТ
    climate: {
      initialParams: { albedo: 50, ghg: 20 },
      controls: [
        { key: 'albedo', label: 'Альбедо (отражение)', type: 'range', min: 0, max: 100, step: 5, unit: '%' },
        { key: 'ghg', label: 'Парниковые газы', type: 'range', min: 0, max: 100, step: 5, unit: '%' }
      ],
      stage: (p) => {
        const albedo = +p.albedo, ghg = +p.ghg;
        // Условная температура: 15°C базовая − albedo/20 + ghg/10
        const temp = 15 - albedo*0.05 + ghg*0.15;
        const refl = albedo, keep = 100 - albedo;
        return `<svg viewBox="0 0 420 320" style="width:100%;max-width:420px;height:auto;">
          <circle cx="210" cy="170" r="60" fill="#38bdf8" opacity="0.85"/>
          <ellipse cx="210" cy="170" rx="55" ry="20" fill="#22c55e" opacity="0.7"/>
          <ellipse cx="210" cy="160" rx="35" ry="15" fill="#22c55e" opacity="0.6"/>
          <text x="210" y="175" text-anchor="middle" font-size="12" font-weight="800" fill="#0f172a">Земля</text>
          <!-- Входящие лучи -->
          ${Array.from({length: 4}).map((_,i) =>
            `<line x1="${40}" y1="${100+i*20}" x2="${150}" y2="${170}" stroke="#fbbf24" stroke-width="2" marker-end="url(#sunA)"/>`
          ).join('')}
          <!-- Отражённые -->
          ${Array.from({length: Math.round(albedo/25)}).map((_,i) =>
            `<line x1="${150}" y1="${150}" x2="${50}" y2="${90-i*15}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="3 2"/>`
          ).join('')}
          <!-- Удержанные -->
          ${Array.from({length: Math.round((100-albedo)/20)}).map((_,i) =>
            `<line x1="${240}" y1="${220+i*10}" x2="${260}" y2="${260+i*10}" stroke="#f97316" stroke-width="2"/>`
          ).join('')}
          <defs><marker id="sunA" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M 0 0 L 8 4 L 0 8 Z" fill="#fbbf24"/></marker></defs>
          <text x="60" y="60" font-size="11" font-weight="700" fill="#fbbf24">☀</text>
          <text x="210" y="270" text-anchor="middle" font-size="15" font-weight="800" fill="${temp>15?'#f87171':'#38bdf8'}">
            Температура: ${fmtNum(temp,1)} °C ${temp>15?'(+перегрев)':temp<15?'(−похолодание)':''}
          </text>
          <text x="210" y="295" text-anchor="middle" font-size="11" font-weight="700" fill="#94a3b8">
            Отражено: ${albedo}% · Удержано: ${100-albedo}%
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const albedo = +p.albedo, ghg = +p.ghg;
        const temp = 15 - albedo*0.05 + ghg*0.15;
        return [
          { label: 'Альбедо', value: albedo + '%' },
          { label: 'Парниковые газы', value: ghg + '%' },
          { label: 'Температура', value: fmtNum(temp,1) + ' °C' }
        ];
      }
    },

    // 18. СТРОЕНИЕ ЗЕМЛИ
    earth: {
      initialParams: { depthKm: 100, plateSpeed: 4 },
      controls: [
        { key: 'depthKm', label: 'Глубина', type: 'range', min: 0, max: 6371, step: 50, unit: 'км' },
        { key: 'plateSpeed', label: 'Скорость плиты', type: 'range', min: 0, max: 10, step: 0.5, unit: 'см/год' }
      ],
      stage: (p) => {
        const d = +p.depthKm;
        const cx = 210, cy = 160, R = 110;
        let layer, color;
        if (d < 35)       { layer = 'Кора'; color = '#84cc16'; }
        else if (d < 2900) { layer = 'Мантия'; color = '#f97316'; }
        else if (d < 5100) { layer = 'Внешнее ядро'; color = '#facc15'; }
        else               { layer = 'Внутреннее ядро'; color = '#f87171'; }
        const frac = d / 6371;
        const markerR = R * (1 - frac);
        return `<svg viewBox="0 0 420 320" style="width:100%;max-width:420px;height:auto;">
          <circle cx="${cx}" cy="${cy}" r="${R}" fill="#22c55e" opacity="0.9"/>
          <circle cx="${cx}" cy="${cy}" r="${R*0.85}" fill="#f97316" opacity="0.85"/>
          <circle cx="${cx}" cy="${cy}" r="${R*0.55}" fill="#facc15" opacity="0.85"/>
          <circle cx="${cx}" cy="${cy}" r="${R*0.22}" fill="#f87171" opacity="0.9"/>
          <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - markerR}" stroke="#38bdf8" stroke-width="2.5"/>
          <circle cx="${cx}" cy="${cy - markerR}" r="6" fill="#38bdf8" stroke="#fff" stroke-width="2"/>
          <text x="${cx + 12}" y="${cy - markerR}" font-size="12" font-weight="800" fill="#38bdf8">${d} км</text>
          <text x="20" y="30" font-size="11" font-weight="700" fill="#94a3b8">Слои:</text>
          <text x="20" y="50" font-size="11" font-weight="700" fill="#84cc16">● Кора (0–35 км)</text>
          <text x="20" y="68" font-size="11" font-weight="700" fill="#f97316">● Мантия (35–2900)</text>
          <text x="20" y="86" font-size="11" font-weight="700" fill="#facc15">● Внешнее ядро (2900–5100)</text>
          <text x="20" y="104" font-size="11" font-weight="700" fill="#f87171">● Внутреннее ядро (5100–6371)</text>
          <text x="210" y="300" text-anchor="middle" font-size="14" font-weight="800" fill="${color}">
            ${layer}
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const d = +p.depthKm;
        const layer = d < 35 ? 'кора' : d < 2900 ? 'мантия' : d < 5100 ? 'внешнее ядро' : 'внутреннее ядро';
        return [
          { label: 'Глубина', value: d + ' км' },
          { label: 'Слой', value: layer }
        ];
      }
    },

    // 19. ДВОИЧНАЯ СИСТЕМА
    binary: {
      initialParams: { dec: 10, showBits: 8 },
      controls: [
        { key: 'dec', label: 'Десятичное число', type: 'range', min: 0, max: 255, step: 1 }
      ],
      stage: (p) => {
        const dec = Math.max(0, Math.min(255, +p.dec));
        const bin = dec.toString(2).padStart(8, '0');
        const bits = bin.split('');
        return `<svg viewBox="0 0 420 260" style="width:100%;max-width:420px;height:auto;">
          <text x="210" y="35" text-anchor="middle" font-size="13" font-weight="700" fill="#94a3b8">8 бит</text>
          ${bits.map((b, i) => {
            const x = 40 + i * 44;
            const y = 60;
            return `<g>
              <rect x="${x}" y="${y}" width="38" height="60" rx="8" fill="${b==='1'?'#22c55e':'rgba(56,189,248,0.15)'}" stroke="${b==='1'?'#16a34a':'#38bdf8'}" stroke-width="2"/>
              <text x="${x+19}" y="${y+38}" text-anchor="middle" font-size="22" font-weight="900" fill="${b==='1'?'#fff':'#94a3b8'}">${b}</text>
              <text x="${x+19}" y="${y+78}" text-anchor="middle" font-size="9" font-weight="700" fill="#94a3b8">2^${7-i}</text>
            </g>`;
          }).join('')}
          <text x="210" y="200" text-anchor="middle" font-size="16" font-weight="800" fill="#38bdf8">
            ${bits.join('')}
          </text>
          <text x="210" y="230" text-anchor="middle" font-size="20" font-weight="900" fill="#f1f5f9">
            = ${dec}
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const dec = Math.max(0, Math.min(255, +p.dec));
        return [
          { label: 'Десятичное', value: dec },
          { label: 'Двоичное', value: dec.toString(2).padStart(8, '0') }
        ];
      }
    },

    // 20. СОРТИРОВКА МАССИВА
    sort: {
      initialParams: { size: 8, step: 0 },
      controls: [
        { key: 'size', label: 'Размер массива', type: 'range', min: 4, max: 15, step: 1 },
        { key: 'step', label: 'Шагов сортировки', type: 'range', min: 0, max: 50, step: 1 }
      ],
      stage: (p) => {
        const size = +p.size, step = +p.step;
        // Детерминированный массив
        const arr = [];
        for (let i = 0; i < size; i++) arr.push(((i * 7 + 5) % 50) + 5);
        // Прокрутить bubble sort на step шагов (1 шаг = 1 проход)
        const passes = Math.min(step, size);
        for (let pp = 0; pp < passes; pp++) {
          for (let i = 0; i < arr.length - 1; i++) {
            if (arr[i] > arr[i+1]) [arr[i], arr[i+1]] = [arr[i+1], arr[i]];
          }
        }
        const maxV = Math.max(...arr);
        const barW = Math.min(28, 340 / size);
        const totalW = barW * size;
        const startX = (420 - totalW) / 2;
        return `<svg viewBox="0 0 420 300" style="width:100%;max-width:420px;height:auto;">
          ${arr.map((v, i) => {
            const h = (v / maxV) * 180;
            const x = startX + i * barW;
            const y = 240 - h;
            const sorted = step >= size;
            return `<g>
              <rect x="${x + 2}" y="${y}" width="${barW - 4}" height="${h}" rx="4" fill="${sorted ? '#22c55e' : '#38bdf8'}" opacity="${sorted?1:0.85}"/>
              <text x="${x + barW/2}" y="${y - 5}" text-anchor="middle" font-size="10" font-weight="800" fill="#f1f5f9">${v}</text>
            </g>`;
          }).join('')}
          <line x1="30" y1="240" x2="390" y2="240" stroke="#475569" stroke-width="2"/>
          <text x="210" y="270" text-anchor="middle" font-size="13" font-weight="800" fill="${step>=size?'#22c55e':'#94a3b8'}">
            ${step >= size ? '✅ Отсортировано' : `Шаг ${step} из ${size}`}
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const size = +p.size, step = +p.step;
        return [
          { label: 'Размер', value: size },
          { label: 'Шагов', value: step },
          { label: 'Готово', value: step >= size ? 'да' : 'нет' }
        ];
      }
    },

    // 21. ЛОГИЧЕСКИЕ ВЕНТИЛИ
    logic: {
      initialParams: { gate: 'AND', a: 0, b: 0 },
      controls: [
        { key: 'gate', label: 'Вентиль', type: 'select', options: [
          { value: 'AND', label: 'AND (И)' },
          { value: 'OR',  label: 'OR (ИЛИ)' },
          { value: 'NOT', label: 'NOT (НЕ)' },
          { value: 'XOR', label: 'XOR (Искл. ИЛИ)' }
        ]},
        { key: 'a', label: 'Вход A', type: 'range', min: 0, max: 1, step: 1 },
        { key: 'b', label: 'Вход B', type: 'range', min: 0, max: 1, step: 1 }
      ],
      stage: (p) => {
        const g = p.gate, a = +p.a, b = +p.b;
        let out;
        if (g === 'AND')      out = a && b ? 1 : 0;
        else if (g === 'OR')  out = a || b ? 1 : 0;
        else if (g === 'NOT') out = a ? 0 : 1;
        else                  out = a !== b ? 1 : 0;
        const gateShape = {
          AND: `<path d="M 170 100 L 230 100 Q 270 130 230 160 L 170 160 Z" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" stroke-width="2.5"/>`,
          OR:  `<path d="M 170 100 Q 230 100 260 130 Q 230 160 170 160 Q 210 130 170 100 Z" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" stroke-width="2.5"/>`,
          NOT: `<path d="M 170 100 L 250 130 L 170 160 Z" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" stroke-width="2.5"/><circle cx="260" cy="130" r="7" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`,
          XOR: `<path d="M 170 100 Q 230 100 260 130 Q 230 160 170 160 Q 210 130 170 100 Z" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" stroke-width="2.5"/><path d="M 160 100 Q 200 130 160 160" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`
        }[g] || '';
        const showB = g !== 'NOT';
        return `<svg viewBox="0 0 420 300" style="width:100%;max-width:420px;height:auto;">
          <line x1="60" y1="110" x2="170" y2="110" stroke="${a?'#22c55e':'#475569'}" stroke-width="3"/>
          <circle cx="60" cy="110" r="18" fill="${a?'#22c55e':'#334155'}" stroke="#fff" stroke-width="2"/>
          <text x="60" y="116" text-anchor="middle" font-size="16" font-weight="800" fill="#fff">${a}</text>
          <text x="60" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="#94a3b8">A</text>
          ${showB ? `<line x1="60" y1="150" x2="170" y2="150" stroke="${b?'#22c55e':'#475569'}" stroke-width="3"/>
          <circle cx="60" cy="150" r="18" fill="${b?'#22c55e':'#334155'}" stroke="#fff" stroke-width="2"/>
          <text x="60" y="156" text-anchor="middle" font-size="16" font-weight="800" fill="#fff">${b}</text>
          <text x="60" y="186" text-anchor="middle" font-size="11" font-weight="700" fill="#94a3b8">B</text>` : ''}
          ${gateShape}
          <text x="210" y="135" text-anchor="middle" font-size="13" font-weight="800" fill="#38bdf8">${g}</text>
          <line x1="${g==='NOT'?267:260}" y1="130" x2="340" y2="130" stroke="${out?'#22c55e':'#475569'}" stroke-width="3"/>
          <circle cx="360" cy="130" r="20" fill="${out?'#22c55e':'#334155'}" stroke="#fff" stroke-width="2"/>
          <text x="360" y="137" text-anchor="middle" font-size="18" font-weight="800" fill="#fff">${out}</text>
          <text x="360" y="100" text-anchor="middle" font-size="11" font-weight="700" fill="#94a3b8">выход</text>
          <text x="210" y="260" text-anchor="middle" font-size="14" font-weight="800" fill="${out?'#22c55e':'#94a3b8'}">
            ${out ? 'Ток есть (1)' : 'Тока нет (0)'}
          </text>
        </svg>`;
      },
      metrics: (p) => {
        const g = p.gate, a = +p.a, b = +p.b;
        let out;
        if (g === 'AND')      out = a && b ? 1 : 0;
        else if (g === 'OR')  out = a || b ? 1 : 0;
        else if (g === 'NOT') out = a ? 0 : 1;
        else                  out = a !== b ? 1 : 0;
        return [
          { label: 'Вентиль', value: g },
          { label: 'Вход A', value: a },
          { label: 'Вход B', value: b },
          { label: 'Выход', value: out }
        ];
      }
    }
  };

  // ---------- Публичная инициализация ----------
  function initLab() {
    if (LAB_STATE.initialized) return;
    if (typeof LAB_EXPERIMENTS === 'undefined') {
      setTimeout(initLab, 60);
      return;
    }
    LAB_STATE.initialized = true;

    renderLabCatalog();
    renderLog();
    attachGlobalListeners();
  }

  // ---------- Каталог ----------
  function renderLabCatalog() {
    const grid = document.getElementById('labExperimentsGrid');
    if (!grid) return;

    const q = (document.getElementById('labSearchInput')?.value || '').trim().toLowerCase();
    const grade = document.getElementById('labGradeFilter')?.value || 'all';
    const subject = document.getElementById('labSubjectFilter')?.value || 'all';

    const filtered = LAB_EXPERIMENTS.filter(exp => {
    if (grade !== 'all' && !exp.grade.startsWith(grade)) return false;
      if (subject !== 'all' && exp.subject !== subject) return false;
      if (q && !(exp.title + ' ' + exp.summary + ' ' + exp.desc + ' ' + exp.subject).toLowerCase().includes(q)) return false;
      return true;
    });

    const counter = document.getElementById('labCatalogCounter');
    if (counter) {
      counter.textContent = `Найдено опытов: ${filtered.length} из ${LAB_EXPERIMENTS.length}`;
    }

    if (!filtered.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:#94a3b8;">
        <div style="font-size:2.2rem;">🔎</div>
        <div style="font-size:1rem;font-weight:700;margin-top:8px;">Опыты не найдены</div>
        <div style="font-size:0.85rem;margin-top:4px;">Измените фильтры или поисковый запрос</div>
      </div>`;
      return;
    }

    grid.innerHTML = filtered.map(exp => `
      <article class="surface-card rounded-3xl p-5 flex flex-col gap-3 cursor-pointer transition hover:scale-[1.02]"
               data-lab-open="${esc(exp.id)}">
        <div class="flex items-center justify-between">
          <span style="font-size:2rem;">${exp.icon || '⚛'}</span>
          <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-300">#${exp.num}</span>
        </div>
        <div>
          <div class="text-[11px] font-extrabold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">${esc(exp.subject)} · ${esc(exp.grade)}</div>
          <h3 class="text-base font-extrabold leading-snug mt-1">${esc(exp.title)}</h3>
          <p class="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">${esc(exp.summary)}</p>
        </div>
        <button type="button" class="mt-1 px-4 py-2 rounded-xl text-xs font-bold bg-cyan-600 text-white hover:bg-cyan-700 transition self-start">
          Открыть опыт →
        </button>
      </article>
    `).join('');

    $$('[data-lab-open]', grid).forEach(card => {
      card.addEventListener('click', () => openExperiment(card.dataset.labOpen));
    });
  }

  // ---------- Открытие опыта ----------
  function getCurrentExperiment() {
    if (typeof LAB_EXPERIMENTS === 'undefined') return null;
    return LAB_EXPERIMENTS.find(e => e.id === LAB_STATE.currentId) || null;
  }

  function openExperiment(id) {
    const exp = LAB_EXPERIMENTS.find(e => e.id === id);
    if (!exp) return;

    LAB_STATE.currentId = id;
    const config = LAB_CONFIG[id] || {};
    LAB_STATE.params = { ...(config.initialParams || exp.defaults || {}) };

    const modal = document.getElementById('labModal');
    if (!modal) return;

    setText('labModalBadge', 'Опыт #' + exp.num);
    setText('labModalSubject', exp.subject);
    setText('labModalGrade', exp.grade);
    setText('labModalExpTitle', exp.title);
    setText('labModalDesc', exp.desc);
    setText('labMissionText', exp.mission || '');

    const resultEl = document.getElementById('labMissionResult');
    if (resultEl) { resultEl.classList.add('hidden'); resultEl.textContent = ''; }

    renderControls();
    renderStage();

    modal.classList.remove('hidden');
    modal.classList.add('flex');

    // Сбросить скролл модалки вверх
    const scroller = modal.querySelector('.overflow-y-auto');
    if (scroller) scroller.scrollTop = 0;
  }

  function closeExperiment() {
    const modal = document.getElementById('labModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val ?? '';
  }

  // ---------- Контролы ----------
  function renderControls() {
    const container = document.getElementById('labModalControls');
    if (!container) return;
    const exp = getCurrentExperiment();
    if (!exp) return;

    const config = LAB_CONFIG[exp.id] || {};
    const controls = config.controls || [];

    const html = controls.map(def => renderControl(def)).join('');

    container.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px;">
        ${html}
      </div>
      <div style="display:flex;justify-content:flex-end;margin-top:12px;">
        <button type="button" data-lab-reset
          style="padding:6px 12px;border-radius:10px;font-size:0.75rem;font-weight:700;border:1px solid #334155;background:#1e293b;color:#cbd5e1;cursor:pointer;">
          ↺ Сбросить параметры
        </button>
      </div>
    `;

    $$('[data-lab-param]', container).forEach(el => {
      el.addEventListener('input', handleParamChange);
      el.addEventListener('change', handleParamChange);
    });

    const resetBtn = container.querySelector('[data-lab-reset]');
    if (resetBtn) resetBtn.addEventListener('click', resetParams);
  }

  function renderControl(def) {
    const val = LAB_STATE.params[def.key];
    if (def.type === 'select') {
      return `<div>
        <label style="display:block;font-size:0.72rem;font-weight:700;color:#cbd5e1;margin-bottom:6px;">${esc(def.label)}</label>
        <select data-lab-param="${esc(def.key)}"
          style="width:100%;padding:8px 12px;border-radius:10px;background:#0f172a;border:1px solid #334155;color:#f1f5f9;font-size:0.85rem;outline:none;">
          ${def.options.map(o => `<option value="${esc(o.value)}" ${String(o.value)===String(val)?'selected':''}>${esc(o.label)}</option>`).join('')}
        </select>
      </div>`;
    }
    if (def.type === 'range') {
      const display = fmtNum(val, 2) + (def.unit ? ' ' + def.unit : '');
      return `<div>
        <label style="display:flex;justify-content:space-between;font-size:0.72rem;font-weight:700;color:#cbd5e1;margin-bottom:6px;">
          <span>${esc(def.label)}</span>
          <span data-lab-display="${esc(def.key)}" style="color:#22d3ee;">${esc(display)}</span>
        </label>
        <input type="range" data-lab-param="${esc(def.key)}"
          min="${def.min}" max="${def.max}" step="${def.step}" value="${val}"
          style="width:100%;accent-color:#22d3ee;"/>
      </div>`;
    }
    return '';
  }

  function handleParamChange(e) {
    const el = e.target;
    const key = el.dataset.labParam;
    if (!key) return;

    let value = el.value;
    if (el.type === 'range') value = Number(value);
    LAB_STATE.params[key] = value;

    const exp = getCurrentExperiment();
    const def = LAB_CONFIG[exp?.id]?.controls?.find(c => c.key === key);
    const displaySpan = el.parentElement?.querySelector(`[data-lab-display="${key}"]`);
    if (displaySpan && def) {
      displaySpan.textContent = fmtNum(value, 2) + (def.unit ? ' ' + def.unit : '');
    }

    scheduleRender();

    const res = document.getElementById('labMissionResult');
    if (res) { res.classList.add('hidden'); res.textContent = ''; }
  }

  function resetParams() {
    const exp = getCurrentExperiment();
    if (!exp) return;
    const config = LAB_CONFIG[exp.id] || {};
    LAB_STATE.params = { ...(config.initialParams || exp.defaults || {}) };
    renderControls();
    renderStage();
    const res = document.getElementById('labMissionResult');
    if (res) { res.classList.add('hidden'); res.textContent = ''; }
  }

  // ---------- Сцена ----------
  function scheduleRender() {
    if (LAB_STATE.renderScheduled) return;
    LAB_STATE.renderScheduled = true;
    requestAnimationFrame(() => {
      LAB_STATE.renderScheduled = false;
      renderStage();
    });
  }

  function renderStage() {
    const stage = document.getElementById('labModalStage');
    if (!stage) return;
    const exp = getCurrentExperiment();
    if (!exp) return;

    const config = LAB_CONFIG[exp.id];
    if (config && config.stage) {
      stage.innerHTML = config.stage(LAB_STATE.params);
    } else {
      stage.innerHTML = `<div style="color:#94a3b8;font-size:0.9rem;">Визуализация для этого опыта скоро появится</div>`;
    }
  }

  // ---------- Миссия и журнал ----------
  function formatParams(params, expId) {
    const config = LAB_CONFIG[expId];
    const controls = config?.controls || [];
    if (!controls.length) {
      return Object.entries(params).map(([k,v]) => `${k}=${v}`).join(', ');
    }
    return controls.map(def => {
      const v = params[def.key];
      if (def.type === 'select') {
        const opt = def.options.find(o => String(o.value) === String(v));
        return `${def.label}: ${opt?.label || v}`;
      }
      return `${def.label}: ${fmtNum(v, 2)}${def.unit ? ' ' + def.unit : ''}`;
    }).join('; ');
  }

  function checkCurrentMission() {
    const exp = getCurrentExperiment();
    if (!exp) return;
    const resultEl = document.getElementById('labMissionResult');
    if (!resultEl) return;

    let ok = null;
    try {
      if (typeof exp.checkMission === 'function') {
        ok = exp.checkMission(LAB_STATE.params);
      }
    } catch (e) {
      ok = null;
    }

    resultEl.classList.remove('hidden');
    if (ok === true) {
      resultEl.textContent = '✅ Миссия выполнена! Отличная работа.';
      resultEl.style.background = 'rgba(16, 185, 129, 0.15)';
      resultEl.style.color = '#34d399';
      resultEl.style.border = '1px solid rgba(16, 185, 129, 0.35)';
    } else if (ok === false) {
      resultEl.textContent = '❌ Миссия пока не выполнена. Измените параметры и попробуйте снова.';
      resultEl.style.background = 'rgba(239, 68, 68, 0.15)';
      resultEl.style.color = '#f87171';
      resultEl.style.border = '1px solid rgba(239, 68, 68, 0.35)';
    } else {
      resultEl.textContent = '⚠ Для этого опыта миссия не настроена.';
      resultEl.style.background = 'rgba(148, 163, 184, 0.15)';
      resultEl.style.color = '#cbd5e1';
      resultEl.style.border = '1px solid rgba(148, 163, 184, 0.35)';
    }
  }

  function recordObservation() {
    const exp = getCurrentExperiment();
    if (!exp) return;

    const config = LAB_CONFIG[exp.id] || {};
    const metricsArr = config.metrics ? config.metrics(LAB_STATE.params) : [];
    const metrics = metricsArr.map(m => `${m.label}: ${m.value}`).join('; ') || '—';
    const ok = typeof exp.checkMission === 'function' ? exp.checkMission(LAB_STATE.params) : null;

    const entry = {
      expId: exp.id,
      expTitle: exp.title,
      params: formatParams(LAB_STATE.params, exp.id),
      metrics: metrics,
      mission: ok === true ? '✅ выполнена' : ok === false ? '❌ не выполнена' : '—',
      timestamp: new Date().toLocaleString('ru-RU')
    };

    LAB_STATE.log.unshift(entry);
    if (LAB_STATE.log.length > 50) LAB_STATE.log.length = 50;

    try {
      localStorage.setItem('vu_lab_log', JSON.stringify(LAB_STATE.log));
    } catch (e) {}

    renderLog();
    if (typeof setToast === 'function') setToast('Замер записан в журнал');
  }

  function renderLog() {
    const tbody = document.getElementById('labObservationTableBody');
    if (!tbody) return;

    if (!LAB_STATE.log.length) {
      tbody.innerHTML = `<tr><td colspan="4" style="padding:16px;text-align:center;color:#94a3b8;font-size:0.82rem;">
        Журнал пуст. Запишите первый замер!
      </td></tr>`;
      return;
    }

    tbody.innerHTML = LAB_STATE.log.map((entry, i) => `
      <tr>
        <td style="padding:8px 12px 8px 0;color:#94a3b8;">${i + 1}</td>
        <td style="padding:8px 12px 8px 0;font-size:0.78rem;">${esc(entry.params)}</td>
        <td style="padding:8px 12px 8px 0;font-size:0.78rem;">${esc(entry.metrics)}</td>
        <td style="padding:8px 0;font-size:0.78rem;white-space:nowrap;">${esc(entry.mission)}</td>
      </tr>
    `).join('');
  }

  function clearLog() {
    if (!confirm('Очистить журнал наблюдений?')) return;
    LAB_STATE.log = [];
    try { localStorage.removeItem('vu_lab_log'); } catch (e) {}
    renderLog();
    if (typeof setToast === 'function') setToast('Журнал очищен');
  }

  // ---------- Глобальные обработчики ----------
  function attachGlobalListeners() {
    // Поиск / фильтры
    const search = document.getElementById('labSearchInput');
    const grade = document.getElementById('labGradeFilter');
    const subject = document.getElementById('labSubjectFilter');
    if (search)  search.addEventListener('input', renderLabCatalog);
    if (grade)   grade.addEventListener('change', renderLabCatalog);
    if (subject) subject.addEventListener('change', renderLabCatalog);

    // Кнопки внутри модалки
    $$('[data-action="closeExperiment"]').forEach(btn => btn.addEventListener('click', closeExperiment));
    $$('[data-action="verifyCurrentMission"]').forEach(btn => btn.addEventListener('click', checkCurrentMission));
    $$('[data-action="recordObservationLog"]').forEach(btn => btn.addEventListener('click', recordObservation));
    $$('[data-action="clearObservationLog"]').forEach(btn => btn.addEventListener('click', clearLog));

    // Клик по фону модалки
    const labModal = document.getElementById('labModal');
    if (labModal) {
      labModal.addEventListener('click', (e) => {
        if (e.target === labModal) closeExperiment();
      });
    }

    // Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const m = document.getElementById('labModal');
        if (m && !m.classList.contains('hidden')) closeExperiment();
      }
    });

    // При показе labView — перерисовать каталог (на случай если что-то изменилось)
    const labView = document.getElementById('labView');
    if (labView && 'MutationObserver' in window) {
      const obs = new MutationObserver(() => {
        if (!labView.classList.contains('hidden')) {
          if (!document.querySelector('[data-lab-open]')) renderLabCatalog();
        }
      });
      obs.observe(labView, { attributes: true, attributeFilter: ['class'] });
    }
  }

  // ---------- Старт ----------
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLab);
  } else {
    initLab();
  }

})();