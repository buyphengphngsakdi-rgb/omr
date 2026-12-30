/* ตัวอ่านกระดาษคำตอบ: ใช้ร่วมกันทั้งหน้าสแกนและตัวสร้างกระดาษ (หน่วยเป็น มม.) */
(function (root) {
  'use strict';
  var L = {
    W: 128.5, H: 160, marker: 7, orient: { x: 14, y: 0, size: 4 }, r: 2.3,
    items: 30, choices: ['ก', 'ข', 'ค', 'ง'], idCols: [], examCols: [], questions: []
  };
  var idSpec = [
    { label: 'ชั้น ม.', x: 16, digits: [1, 2, 3] },
    { label: 'ห้อง', x: 27, digits: [1, 2, 3] },
    { label: 'สิบ', x: 42, digits: [0,1,2,3,4,5,6,7,8,9] },
    { label: 'หน่วย', x: 51, digits: [0,1,2,3,4,5,6,7,8,9] }
  ];
  idSpec.forEach(function (c) {
    L.idCols.push({ label: c.label, x: c.x, bubbles: c.digits.map(function (d, i) { return { v: d, x: c.x, y: 14 + i * 6 }; }) });
  });
  [108, 118].forEach(function (x) { // เลขชุดข้อสอบ (ฝนมาจากการพิมพ์)
    L.examCols.push({ x: x, bubbles: [0,1,2,3,4,5,6,7,8,9].map(function (d) { return { v: d, x: x, y: 14 + d * 6 }; }) });
  });
  for (var q = 0; q < 30; q++) {
    var x0 = q < 15 ? 19 : 80, y = 80 + (q % 15) * 5.5;
    L.questions.push({ n: q + 1, bubbles: [0, 1, 2, 3].map(function (i) { return { v: i, x: x0 + i * 9, y: y }; }) });
  }

  function threshold(g, w, h) {
    var S = new Float64Array((w + 1) * (h + 1)), x, y, row;
    for (y = 0; y < h; y++) for (row = 0, x = 0; x < w; x++) {
      row += g[y * w + x];
      S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row;
    }
    var half = Math.round(Math.max(w, h) / 16), b = new Uint8Array(w * h);
    for (y = 0; y < h; y++) {
      var y0 = Math.max(0, y - half), y1 = Math.min(h, y + half + 1);
      for (x = 0; x < w; x++) {
        var x0 = Math.max(0, x - half), x1 = Math.min(w, x + half + 1);
        var sum = S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0];
        b[y * w + x] = g[y * w + x] < 0.72 * sum / ((x1 - x0) * (y1 - y0)) ? 1 : 0;
      }
    }
    return b;
  }

  function blobs(b, w, h) {
    var seen = new Uint8Array(w * h), stack = new Int32Array(w * h), out = [];
    for (var s = 0; s < w * h; s++) {
      if (!b[s] || seen[s]) continue;
      var top = 0, n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, edge = false;
      stack[top++] = s; seen[s] = 1;
      while (top) {
        var p = stack[--top], x = p % w, y = (p - x) / w;
        n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
        var nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
        for (var k = 0; k < 4; k++) { var q = nb[k]; if (q >= 0 && b[q] && !seen[q]) { seen[q] = 1; stack[top++] = q; } }
      }
      if (edge || n < 40 || n > w * h * 0.02) continue;
      var cx = sx / n, cy = sy / n;
      var a = sxx / n - cx * cx, c = syy / n - cy * cy, d = sxy / n - cx * cy;
      var tr = (a + c) / 2, dev = Math.sqrt((a - c) * (a - c) / 4 + d * d);
      var elong = (tr + dev) / Math.max(tr - dev, 1e-6);
      var solid = n / (12 * Math.sqrt(Math.max(a * c - d * d, 1e-6))); // สี่เหลี่ยมทึบ ≈ 1
      if (elong > 3 || solid < 0.82 || solid > 1.18) continue;
      out.push({ x: cx, y: cy, n: n });
    }
    return out.sort(function (p, q) { return q.n - p.n; }).slice(0, 24);
  }

  function homography(src, dst) {
    var A = [], i, j, k;
    for (i = 0; i < 4; i++) {
      var X = src[i][0], Y = src[i][1], u = dst[i][0], v = dst[i][1];
      A.push([X, Y, 1, 0, 0, 0, -u * X, -u * Y, u]);
      A.push([0, 0, 0, X, Y, 1, -v * X, -v * Y, v]);
    }
    for (i = 0; i < 8; i++) {
      var m = i; for (k = i + 1; k < 8; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k;
      var t = A[i]; A[i] = A[m]; A[m] = t;
      if (Math.abs(A[i][i]) < 1e-9) return null;
      for (k = 0; k < 8; k++) if (k !== i) { var f = A[k][i] / A[i][i]; for (j = i; j < 9; j++) A[k][j] -= f * A[i][j]; }
    }
    var H = A.map(function (r, i) { return r[8] / r[i]; });
    return function (x, y) {
      var z = H[6] * x + H[7] * y + 1;
      return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z];
    };
  }

  // สัดส่วนพิกเซลเข้มในวงกลมรัศมี rad (มม.) เทียบกับความสว่างของกระดาษบริเวณนั้น
  function darkness(g, w, h, map, x, y, rad) {
    function px(mx, my) {
      var p = map(mx, my), ix = Math.round(p[0]), iy = Math.round(p[1]);
      return ix < 0 || iy < 0 || ix >= w || iy >= h ? -1 : g[iy * w + ix];
    }
    var around = [], i, j, v;
    for (i = -4; i <= 4; i++) for (j = -4; j <= 4; j++) { v = px(x + i, y + j); if (v >= 0) around.push(v); }
    around.sort(function (a, b) { return a - b; });
    var paper = around[Math.floor(around.length * 0.85)] || 255, dark = 0, n = 0;
    for (i = -6; i <= 6; i++) for (j = -6; j <= 6; j++) {
      var dx = i * rad / 6, dy = j * rad / 6;
      if (dx * dx + dy * dy > rad * rad) continue;
      v = px(x + dx, y + dy); n++;
      if (v >= 0 && v < paper * 0.68) dark++;
    }
    return dark / n;
  }

  function findSheet(g, w, h) {
    var c = blobs(threshold(g, w, h), w, h), best = null, n = c.length;
    var src = [[0, 0], [L.W, 0], [L.W, L.H], [0, L.H]];
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++)
    for (var k = j + 1; k < n; k++) for (var l = k + 1; l < n; l++) {
      var q = [c[i], c[j], c[k], c[l]];
      if (q[0].n > q[3].n * 2.5) continue;
      var mx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, my = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
      q.sort(function (a, b) { return Math.atan2(a.y - my, a.x - mx) - Math.atan2(b.y - my, b.x - mx); });
      var area = 0, convex = true, sides = [];
      for (var e = 0; e < 4; e++) {
        var p0 = q[e], p1 = q[(e + 1) % 4], p2 = q[(e + 2) % 4];
        area += (p0.x * p1.y - p1.x * p0.y) / 2;
        if ((p1.x - p0.x) * (p2.y - p1.y) - (p1.y - p0.y) * (p2.x - p1.x) <= 0) convex = false;
        sides.push(Math.hypot(p1.x - p0.x, p1.y - p0.y));
      }
      if (!convex || (best && area <= best.area) || area < w * h * 0.08) continue;
      var avgN = (q[0].n + q[1].n + q[2].n + q[3].n) / 4;
      var ratio = (avgN / area) / (L.marker * L.marker / (L.W * L.H));
      if (ratio < 0.6 || ratio > 1.6) continue;
      if (Math.abs(sides[0] - sides[2]) > 0.25 * Math.max(sides[0], sides[2]) ||
          Math.abs(sides[1] - sides[3]) > 0.25 * Math.max(sides[1], sides[3])) continue;
      for (var rot = 0; rot < 4; rot++) {
        var dst = [0, 1, 2, 3].map(function (t) { var p = q[(t + rot) % 4]; return [p.x, p.y]; });
        var map = homography(src, dst);
        if (!map) continue;
        var o = L.orient;
        // สี่มุมต้องเป็นสี่เหลี่ยมดำขนาดจริง (กันการจับวงที่ฝนมาเป็นจุดมุม)
        if (!src.every(function (c) { return darkness(g, w, h, map, c[0], c[1], 2.8) > 0.85; })) continue;
        // มุมของจุดต้องเข้มด้วย (สี่เหลี่ยม ไม่ใช่วงกลม)
        if (!src.every(function (c) {
          return [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]].every(function (d) {
            return darkness(g, w, h, map, c[0] + d[0], c[1] + d[1], 0.4) > 0.5;
          });
        })) continue;
        if (darkness(g, w, h, map, o.x, o.y, 1.4) > 0.75 &&
            darkness(g, w, h, map, L.W - o.x, o.y, 1.4) < 0.3 &&
            darkness(g, w, h, map, o.x, L.H - o.y, 1.4) < 0.3) {
          best = { area: area, map: map, corners: dst }; break;
        }
      }
    }
    return best;
  }

  function pick(vals) {
    var order = vals.map(function (v, i) { return i; }).sort(function (a, b) { return vals[b] - vals[a]; });
    var a = vals[order[0]], b = vals[order[1]];
    if (a < 0.25) return { i: -1, flag: 'ไม่ได้ฝน' };
    if (a < 0.5) return { i: order[0], flag: 'ฝนจาง' };
    if (b > 0.45 && b > a * 0.6) return { i: -1, flag: 'ฝนมากกว่า 1' };
    if (b > 0.3 && b > a * 0.5) return { i: order[0], flag: 'มีรอยอื่น' };
    return { i: order[0], flag: '' };
  }

  function read(rgba, w, h) {
    var g = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) g[i] = (rgba[4 * i] * 77 + rgba[4 * i + 1] * 150 + rgba[4 * i + 2] * 29) >> 8;
    var sheet = findSheet(g, w, h);
    if (!sheet) return null;
    function marks(bubbles) { return pick(bubbles.map(function (b) { return darkness(g, w, h, sheet.map, b.x, b.y, 1.7); })); }
    var code = '', idFlag = false;
    L.idCols.forEach(function (col) {
      var m = marks(col.bubbles);
      code += m.i < 0 ? '?' : col.bubbles[m.i].v;
      if (m.flag) idFlag = true;
    });
    var exam = '', examFlag = false, examBlank = 0;
    L.examCols.forEach(function (col) {
      var m = marks(col.bubbles);
      if (m.flag === 'ไม่ได้ฝน') examBlank++;
      else if (m.flag || m.i < 0) examFlag = true;
      else exam += col.bubbles[m.i].v;
    });
    if (examBlank === 1) examFlag = true;
    if (exam.length !== 2 || examFlag) exam = '';
    var answers = [], flags = [];
    L.questions.forEach(function (q) {
      var m = marks(q.bubbles);
      answers.push(m.i < 0 ? '' : L.choices[m.i]); flags.push(m.flag);
    });
    return { exam: exam, examFlag: examFlag, code: code, idFlag: idFlag, answers: answers, flags: flags, corners: sheet.corners };
  }

  var DEFAULT_RULES = '1-20=0.5,21-30=1';
  // "1-20=0.5,21-30=1" -> คะแนนรายข้อ (ทุกข้อต้องอยู่ในช่วงเดียวพอดี)
  function weights(rules) {
    var w = new Array(L.items).fill(0);
    String(rules || DEFAULT_RULES).split(',').forEach(function (part) {
      var m = part.match(/^\s*(\d+)\s*-\s*(\d+)\s*=\s*(\d+(?:\.\d+)?)\s*$/);
      if (!m) throw new Error('รูปแบบช่วงคะแนนไม่ถูกต้อง');
      var a = +m[1], b = +m[2], p = +m[3];
      if (a < 1 || b > L.items || a > b || p <= 0 || p > 100) throw new Error('ช่วงข้อหรือคะแนนไม่ถูกต้อง');
      for (var i = a - 1; i < b; i++) {
        if (w[i]) throw new Error('ข้อ ' + (i + 1) + ' อยู่ในมากกว่า 1 ช่วง');
        w[i] = p;
      }
    });
    var miss = w.indexOf(0);
    if (miss >= 0) throw new Error('ข้อ ' + (miss + 1) + ' ยังไม่ได้กำหนดคะแนน');
    return w;
  }
  function total(w) { return Math.round(w.reduce(function (a, b) { return a + b; }, 0) * 100) / 100; }
  function describe(rules) {
    var r = rules || DEFAULT_RULES, sum = total(weights(r));
    return r.split(',').map(function (p) {
      var m = p.split(/[-=]/).map(Number);
      return 'ข้อ ' + m[0] + '–' + m[1] + ' ข้อละ ' + m[2] + ' คะแนน';
    }).join(' · ') + ' · รวม ' + sum + ' คะแนน';
  }

  var api = { layout: L, read: read, DEFAULT_RULES: DEFAULT_RULES, weights: weights, total: total, describe: describe };
  if (typeof module !== 'undefined') module.exports = api; else root.OMR = api;
})(this);
