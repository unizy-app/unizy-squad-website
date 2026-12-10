// UniZy Squad certificates.
// Draws a member's certificate from their record and turns it into a PDF.
// Needs js/qrcode.js to be loaded first.
(function () {
  var W = 1123;            // A4 landscape at 96dpi
  var H = 794;
  var SCALE = 2;           // draw at double size so it stays sharp
  var NAVY = '#000263';
  var ROYAL = '#0128AF';
  var MUTED = '#3D4466';
  var PAPER = '#FBFBFB';
  var YELLOW = '#FFEF41';
  var FONT = 'Nunito, "Arial Rounded MT Bold", Arial, sans-serif';
  var LOGO_SRC = '/images/certificate-logo.png';
  var GRADIENT_SRC = '/images/certificate-gradient.jpg';
  var JSPDF_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  var LABEL_PATH = 'M 30 60 C 40 15, 160 20, 320 18 C 520 15, 760 5, 940 20 C 990 25, 1000 80, 990 130 C 980 180, 900 185, 760 182 C 560 178, 300 195, 120 190 C 40 188, 10 160, 15 120 C 18 95, 22 75, 30 60 Z';

  // The record's "certificate" field decides which design is drawn.
  var TYPES = {
    'Certificate of Excellence': 'milestone',
    'Certificate of Achievement': 'bonus'
  };

  function typeFor(title) {
    return TYPES[String(title || '').trim()] || null;
  }

  function font(weight, size) {
    return weight + ' ' + size + 'px ' + FONT;
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Could not load ' + src)); };
      img.src = src;
    });
  }

  var assets = null;
  function loadAssets() {
    if (!assets) {
      var fonts = document.fonts
        ? Promise.all(['600', '700', '800', '900'].map(function (w) {
            return document.fonts.load(w + ' 24px Nunito');
          })).catch(function () {})
        : Promise.resolve();
      assets = Promise.all([loadImage(LOGO_SRC), loadImage(GRADIENT_SRC), fonts]).then(function (r) {
        return { logo: r[0], gradient: r[1] };
      }, function (err) {
        assets = null;
        throw err;
      });
    }
    return assets;
  }

  function text(ctx, str, x, y, weight, size, colour, align) {
    ctx.font = font(weight, size);
    ctx.fillStyle = colour;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
    return ctx.measureText(str).width;
  }

  function widthOf(ctx, str, weight, size) {
    ctx.font = font(weight, size);
    return ctx.measureText(str).width;
  }

  function wrap(ctx, str, maxWidth) {
    var words = String(str).split(/\s+/).filter(Boolean);
    var lines = [];
    var line = '';
    words.forEach(function (word) {
      var test = line ? line + ' ' + word : word;
      if (line && ctx.measureText(test).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  // The name goes on one line at full size if it fits.
  // Otherwise it goes on two lines, as large as will fit.
  function fitName(ctx, name, maxWidth, maxSize, minSize) {
    ctx.font = font(900, maxSize);
    if (ctx.measureText(name).width <= maxWidth) return { size: maxSize, lines: [name] };
    for (var size = maxSize; size >= minSize; size -= 2) {
      ctx.font = font(900, size);
      var lines = wrap(ctx, name, maxWidth);
      var widest = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
      if (lines.length <= 2 && widest <= maxWidth) return { size: size, lines: lines };
    }
    ctx.font = font(900, minSize);
    return { size: minSize, lines: wrap(ctx, name, maxWidth).slice(0, 2) };
  }

  // Shrinks a single line just enough to fit the width.
  function fitLine(ctx, str, weight, maxSize, minSize, maxWidth) {
    for (var size = maxSize; size > minSize; size -= 1) {
      if (widthOf(ctx, str, weight, size) <= maxWidth) return size;
    }
    return minSize;
  }

  function polygon(ctx, points) {
    ctx.beginPath();
    points.forEach(function (p, i) {
      if (i) ctx.lineTo(p[0], p[1]);
      else ctx.moveTo(p[0], p[1]);
    });
    ctx.closePath();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Fills a shape with the UniZy gradient, optionally lightened with a blue.
  function band(ctx, img, points, lighten) {
    ctx.save();
    polygon(ctx, points);
    ctx.clip();
    var s = Math.max(W / img.width, H / img.height);
    var w = img.width * s;
    var h = img.height * s;
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    if (lighten) {
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = lighten;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  function drawLogo(ctx, img, x, y, w, h, align) {
    var s = Math.min(w / img.width, h / img.height);
    var dw = img.width * s;
    var dh = img.height * s;
    var dx = align === 'center' ? x + (w - dw) / 2 : x;
    ctx.drawImage(img, dx, y + (h - dh) / 2, dw, dh);
  }

  function drawQr(ctx, url, x, y, size) {
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, x, y, size, size, 14);
    ctx.fill();
    ctx.strokeStyle = '#C9D6EE';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x + 0.75, y + 0.75, size - 1.5, size - 1.5, 13.25);
    ctx.stroke();
    var qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    var n = qr.getModuleCount();
    var m = (size - 27) / n;   // 12px of white space and the 1.5px border on each side
    var ox = x + 13.5;
    var oy = y + 13.5;
    ctx.fillStyle = NAVY;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(ox + c * m, oy + r * m, m + 0.35, m + 0.35);
      }
    }
  }

  // The three lines beside the QR code.
  var DETAILS_HEIGHT = 104.4;

  function detailsWidth(ctx, d) {
    var space = widthOf(ctx, ' ', 800, 20);
    return Math.max(
      widthOf(ctx, 'Issued by UniZy Ltd on ' + d.issued, 900, 24),
      widthOf(ctx, 'Credential ID', 700, 20) + space + widthOf(ctx, d.id, 800, 20),
      widthOf(ctx, 'Scan or visit', 700, 20) + space + widthOf(ctx, 'squad.unizy.app/verify', 800, 20)
    );
  }

  function drawDetails(ctx, x, top, d) {
    text(ctx, 'Issued by UniZy Ltd on ' + d.issued, x, top + 16.2, 900, 24, NAVY);
    var space = widthOf(ctx, ' ', 800, 20);
    var y2 = top + 58.4;
    var w2 = text(ctx, 'Credential ID', x, y2, 700, 20, MUTED);
    text(ctx, d.id, x + w2 + space, y2, 800, 20, NAVY);
    var y3 = top + 90.4;
    var w3 = text(ctx, 'Scan or visit', x, y3, 700, 20, MUTED);
    var linkX = x + w3 + space;
    var linkW = text(ctx, 'squad.unizy.app/verify', linkX, y3, 800, 20, NAVY);
    return { x: linkX, y: y3 - 14, w: linkW, h: 28 };
  }

  // Milestone: Certificate of Excellence, with the gradient bands.
  function drawMilestone(ctx, a, d) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    band(ctx, a.gradient, [[828, 0], [1123, 0], [1123, 794], [828, 794], [686, 397]], '#50B4F0');
    band(ctx, a.gradient, [[887, 0], [1123, 0], [1123, 794], [887, 794], [745, 397]], '#1E6EB4');
    band(ctx, a.gradient, [[969, 0], [1123, 0], [1123, 794], [969, 794], [828, 397]], null);
    polygon(ctx, [[798, 0], [816, 0], [674, 397], [816, 794], [798, 794], [656, 397]]);
    ctx.fillStyle = YELLOW;
    ctx.fill();

    drawLogo(ctx, a.logo, 80, 64, 250, 90, 'left');
    text(ctx, 'Certificate of Excellence', 80, 212, 900, 40, NAVY);
    text(ctx, 'This certificate is presented to', 80, 285.6, 700, 24, MUTED);

    var fit = fitName(ctx, d.name, 560, 64, 36);
    var lh = fit.size * 1.08;
    var top = 309.2;
    fit.lines.forEach(function (line, i) {
      text(ctx, line, 80, top + lh * (i + 0.5), 900, fit.size, ROYAL);
    });

    var y = top + lh * fit.lines.length + 20;
    ctx.font = font(600, 26);
    wrap(ctx, 'for reaching the top milestone in UniZy Squad, ' + d.period + '.', 520).forEach(function (line, i) {
      text(ctx, line, 80, y + 37.7 * (i + 0.5), 600, 26, NAVY);
    });

    drawQr(ctx, d.verifyUrl, 80, 603, 132);
    return drawDetails(ctx, 236, 603 + (132 - DETAILS_HEIGHT) / 2, d);
  }

  // Bonus: Certificate of Achievement, with the geometric corners.
  function drawBonus(ctx, a, d) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    [
      [[[0, 0], [272, 0], [0, 201]], '#A6D6FD'],
      [[[0, 201], [272, 0], [154, 178]], '#52B1FF'],
      [[[0, 201], [154, 178], [0, 308]], '#D4ECFF'],
      [[[272, 0], [378, 0], [154, 178]], '#D4ECFF'],
      [[[1123, 794], [851, 794], [1123, 593]], '#A6D6FD'],
      [[[1123, 593], [851, 794], [969, 616]], '#52B1FF'],
      [[[1123, 593], [969, 616], [1123, 486]], '#D4ECFF'],
      [[[851, 794], [745, 794], [969, 616]], '#D4ECFF']
    ].forEach(function (t) {
      polygon(ctx, t[0]);
      ctx.fillStyle = t[1];
      ctx.fill();
    });

    var cx = W / 2;
    drawLogo(ctx, a.logo, cx - 120, 52, 240, 87, 'center');
    text(ctx, 'Certificate of Achievement', cx, 191.2, 900, 44, NAVY, 'center');
    text(ctx, 'This certificate is presented to', cx, 255, 700, 24, MUTED, 'center');

    var fit = fitName(ctx, d.name, 680, 64, 36);
    var lh = fit.size * 1.08;
    var top = 276.6;
    fit.lines.forEach(function (line, i) {
      text(ctx, line, cx, top + lh * (i + 0.5), 900, fit.size, ROYAL, 'center');
    });

    var y = top + lh * fit.lines.length + 18;
    text(ctx, 'for being a', cx, y + 18.85, 600, 26, NAVY, 'center');
    y += 37.7 + 8;

    var labelW = widthOf(ctx, 'Top Performer', 900, 28) + 72;
    var labelH = 59.6;
    ctx.save();
    ctx.translate(cx - labelW / 2, y);
    ctx.scale(labelW / 1000, labelH / 200);
    ctx.fillStyle = YELLOW;
    ctx.fill(new Path2D(LABEL_PATH));
    ctx.restore();
    text(ctx, 'Top Performer', cx, y + 12 + 16.8, 900, 28, NAVY, 'center');
    y += labelH + 8;

    var line = 'in UniZy Squad from ' + d.period;
    var size = fitLine(ctx, line, 600, 26, 18, 723);
    text(ctx, line, cx, y + 18.85, 600, size, NAVY, 'center');

    var blockW = 124 + 24 + detailsWidth(ctx, d);
    var bx = cx - blockW / 2;
    drawQr(ctx, d.verifyUrl, bx, 614, 124);
    return drawDetails(ctx, bx + 148, 614 + (124 - DETAILS_HEIGHT) / 2, d);
  }

  // d: { type, name, period, issued, id, verifyUrl }
  // Resolves with the position of the verify link, for the PDF.
  function render(canvas, d) {
    return loadAssets().then(function (a) {
      canvas.width = W * SCALE;
      canvas.height = H * SCALE;
      var ctx = canvas.getContext('2d');
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      return d.type === 'milestone' ? drawMilestone(ctx, a, d) : drawBonus(ctx, a, d);
    });
  }

  var jspdfLoading = null;
  function loadJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (!jspdfLoading) {
      jspdfLoading = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = JSPDF_SRC;
        s.async = true;
        s.onload = function () { resolve(window.jspdf.jsPDF); };
        s.onerror = function () { jspdfLoading = null; reject(new Error('Could not load the PDF tool')); };
        document.head.appendChild(s);
      });
    }
    return jspdfLoading;
  }

  // Saves the drawn certificate as an A4 PDF, with the verify link clickable.
  function downloadPdf(canvas, link, url, fileName) {
    return loadJsPdf().then(function (JsPdf) {
      var pdf = new JsPdf({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      var mm = 297 / W;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210);
      if (link) pdf.link(link.x * mm, link.y * mm, link.w * mm, link.h * mm, { url: url });
      pdf.save(fileName);
    });
  }

  window.UniZyCertificate = { typeFor: typeFor, render: render, downloadPdf: downloadPdf };
})();
