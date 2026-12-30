/* วาดกระดาษคำตอบ 2 ชุดบน A4 แนวนอน (ใช้พิกัดเดียวกับ omr.js) */
(function (root) {
  'use strict';
  var OMR = typeof module !== 'undefined' ? require('./omr.js') : root.OMR, L = OMR.layout;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function half(ox, subject, exam, rules) {
    var s = '<g transform="translate(' + ox + ',0)">';
    function t(x, y, str, size, extra) { s += '<text x="' + x + '" y="' + y + '" font-size="' + (size || 3.2) + '" ' + (extra || '') + '>' + esc(str) + '</text>'; }
    function bubble(x, y, ch, filled) {
      s += '<circle cx="' + x + '" cy="' + y + '" r="' + L.r + '" fill="' + (filled ? '#000' : 'none') + '" stroke="#555" stroke-width="0.25"/>';
      if (!filled) t(x, y + 0.9, ch, 2.6, 'text-anchor="middle" fill="#bbb"');
    }
    t(74.25, 11, 'กระดาษคำตอบ', 5.5, 'text-anchor="middle" font-weight="bold"');
    t(8, 19, 'ชื่อ-สกุล ...............................................................   ชั้น ม. ...... / ......   เลขที่ ........');
    if (subject) {
      t(8, 26, 'วิชา ' + subject, 3.6, 'font-weight="bold"' + (subject.length > 55 ? ' textLength="132" lengthAdjust="spacingAndGlyphs"' : ''));
    } else {
      t(8, 26, 'วิชา ....................................................................   วันที่ ....................................');
    }
    t(8, 32.5, 'ใช้ดินสอ 2B หรือปากกาสีเข้ม ฝนให้เต็มวง ข้อละ 1 วง ห้ามพับ ขีด หรือเขียนทับสี่เหลี่ยมดำ', 2.8);
    var points = OMR.describe(rules);
    t(74.25, 36, points, 2.8, 'text-anchor="middle" font-weight="bold"' + (points.length > 95 ? ' textLength="132" lengthAdjust="spacingAndGlyphs"' : ''));
    s += '<g transform="translate(10,40)">';
    [[0, 0], [L.W, 0], [L.W, L.H], [0, L.H]].forEach(function (p) {
      s += '<rect x="' + (p[0] - 3.5) + '" y="' + (p[1] - 3.5) + '" width="7" height="7" fill="#000"/>';
    });
    s += '<rect x="' + (L.orient.x - 2) + '" y="' + (L.orient.y - 2) + '" width="4" height="4" fill="#000"/>';
    L.idCols.forEach(function (c) {
      t(c.x, 9.3, c.label, 2.8, 'text-anchor="middle"');
      c.bubbles.forEach(function (b) { bubble(b.x, b.y, b.v); });
    });
    t(46.5, 5.5, 'เลขที่', 3, 'text-anchor="middle" font-weight="bold"');
    t(64, 22, 'วิธีฝนรหัส', 3.4, 'font-weight="bold"');
    t(64, 29, 'ตัวอย่าง ม.2/3 เลขที่ 7', 2.9);
    t(64, 35, 'ฝน ชั้น = 2  ห้อง = 3', 2.9);
    t(64, 41, 'เลขที่ สิบ = 0  หน่วย = 7', 2.9);
    t(113, 5.5, 'ชุดข้อสอบ' + (exam ? ' ' + exam : ''), 3, 'text-anchor="middle" font-weight="bold"');
    t(113, 9.3, '(ครูกำหนด)', 2.6, 'text-anchor="middle"');
    L.examCols.forEach(function (c, i) {
      c.bubbles.forEach(function (b) { bubble(b.x, b.y, b.v, !!exam && +exam.charAt(i) === b.v); });
    });
    L.questions.forEach(function (q) {
      t(q.bubbles[0].x - 5, q.bubbles[0].y + 1.1, q.n, 3.2, 'text-anchor="end" font-weight="bold"');
      q.bubbles.forEach(function (p, i) { bubble(p.x, p.y, L.choices[i]); });
    });
    s += '</g>';
    t(74.25, 203.5, 'ครูพงศักดิ์ บุญเพ็ง', 3, 'text-anchor="middle"');
    return s + '</g>';
  }

  function sheetSVG(subject, exam, rules) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="209mm" viewBox="0 0 297 209" style="font-family:Sarabun,\'TH Sarabun New\',Loma,sans-serif">' +
      half(0, subject, exam, rules) + half(148.5, subject, exam, rules) +
      '<line x1="148.5" y1="3" x2="148.5" y2="207" stroke="#999" stroke-width="0.2" stroke-dasharray="2 2"/></svg>';
  }
  if (typeof module !== 'undefined') module.exports = sheetSVG; else root.sheetSVG = sheetSVG;
})(this);
