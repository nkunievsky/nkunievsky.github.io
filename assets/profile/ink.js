// Draw in page coordinates, anchoring every mark to the portrait or the type.
(() => {
  const ns = 'http://www.w3.org/2000/svg';
  const art = document.createElementNS(ns, 'svg');
  art.setAttribute('class', 'page-ink');
  art.setAttribute('aria-hidden', 'true');
  document.body.prepend(art);
  const cover = document.querySelector('.cover');

  // Vary the handwriting on reload, but keep it stable when text reflows.
  const pageSeed = 1 + Math.floor(Math.random() * 2147483646);
  let paperSeed = pageSeed;
  let seed;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const jitter = () => random() + random() - 1;

  function stroke(layer, points, opacity = .52) {
    let d = 'M' + points[0];
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i], [u, v] = points[i + 1];
      d += 'Q' + [x, y, (x + u) / 2, (y + v) / 2].join(' ');
    }
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d + 'L' + points[points.length - 1]);
    path.setAttribute('opacity', opacity);
    layer.append(path);
  }

  // Measure the letters instead of the full width of their column.
  function textBounds(element) {
    const range = document.createRange();
    range.selectNodeContents(element);
    const rect = range.getBoundingClientRect();
    return { left: rect.left, right: rect.right, top: rect.top + scrollY, bottom: rect.bottom + scrollY };
  }

  function underline(layer, element) {
    const reverse = random() < .5;
    const {left, right, bottom} = textBounds(element);
    const a = reverse ? right + 4 : left - 4;
    const b = reverse ? left - 4 : right + 4;
    const y = bottom + 1;
    stroke(layer, [[a, y], [(a+b)/2, y + 2*jitter()], [b, y - 1],
              [b, y + 1], [a + (b-a)*(.18 + random()*.24), y + 4], [(a+b)/2, y + 3]]);
  }

  // Mark a few ideas a reader might pick out in the titles.
  const phrases = [
    'Behavior Portability', 'Large Language Models', 'Open AI', 'Technological Containment',
    'Age at Arrival', 'Gender Norms', 'Scientific Forecasting', 'PreScience',
    'Content vs. Form', 'Writing Score Gap', 'Linear Regression', 'Nonlinear World',
    'Polarization by Design', 'Persuasion Costs', 'Unemployment', 'Earnings',
    'Biased AI', 'perceived helpfulness', 'Unused Knowledge', 'Patent Understanding',
    'Bridging the Gap', 'Returns and Choices', 'Wage Gaps', 'What They Know',
    'Latent Types', 'Sequential Choice', 'Intent Comprehension', 'LLMs',
    'Rank-Rank', 'Cross Country', 'High-Tech', 'Knowledge Spillovers',
    'Demand Elasticities', 'Mixed Logit', 'Freelance Work', 'AI Age'
  ];

  function markPapers(layer) {
    seed = paperSeed;
    const titles = [...document.querySelectorAll('#paper-list a span:last-child')];
    const marks = document.createElementNS(ns, 'g');
    marks.setAttribute('class', 'paper-underlines');
    layer.append(marks);
    for (let i = 0; i < 3 && titles.length; i++) {
      const [title] = titles.splice(Math.floor(random() * titles.length), 1);
      const text = title.firstChild;
      const phrase = pick(...phrases.filter(words => text.data.includes(words)));
      if (!phrase) continue;
      const start = text.data.indexOf(phrase);
      const range = document.createRange();
      range.setStart(text, start);
      range.setEnd(text, start + phrase.length);
      // Separate strokes when a phrase wraps, with an occasional quick retrace.
      for (const line of range.getClientRects()) {
        const x = line.left - 2 - random() * 2;
        const w = line.width + 5 + random() * 3;
        const y = line.bottom + scrollY - 1;
        const points = [[x, y + jitter()], [x + w * .23, y - 1.6 + jitter()],
          [x + w * .64, y + 2 * jitter()], [x + w, y + jitter()]];
        if (random() < .45) {
          points.push([x + w + 1, y + 1], [x + w * .72, y + 1.6],
            [x + w * (.2 + random() * .35), y + 2.4]);
        }
        stroke(marks, points, .48 + random() * .15);
      }
    }
  }

  function rays(layer, element) {
    const {right, top, bottom} = textBounds(element);
    const y = (top + bottom) / 2;
    const size = Math.min(1, (art.clientWidth - right - 4) / 46);
    if (size < .45) return;
    for (const angle of [-.84, -.27, .25]) {
      const tilt = angle + jitter() * .14;
      const point = r => [right + size * r * Math.cos(tilt), y + size * r * Math.sin(tilt)];
      stroke(layer, [point(12), point(20), point(30 + random()*15)], .56);
    }
  }

  function flourish(layer, element) {
    // Follow only the final line when the list of fields wraps.
    const range = document.createRange();
    range.selectNodeContents(element);
    const line = Array.from(range.getClientRects()).at(-1);
    if (!line) return;
    const x = line.left, w = line.width, y = line.bottom + scrollY + 3;
    const loop = Math.min(8 + random()*6, w / 8);
    const turn = x + w*(.5 + random()*.34);
    stroke(layer, [[x-2, y+1], [x+w*.19, y-3], [x+w*.45, y+2],
                   [turn-loop, y+jitter()*3], [turn, y],
                   [turn+loop, y+loop*.7], [turn-loop, y+loop*.6],
                   [turn, y-1], [x+w, y+1]], .48);
  }

  function circle(layer, element, compact = false) {
    const box = textBounds(element);
    const cx = (box.left + box.right) / 2, cy = (box.top + box.bottom) / 2;
    const rx = (box.right - box.left) / 2 + 12, ry = (box.bottom - box.top) / 2 + (compact ? 5 : 9);
    // A flattened oval gives the first and last letters a little breathing room.
    const round = n => Math.sign(n) * Math.abs(n) ** (compact ? .39 : .61);
    const loop = [[cx - rx + 4, cy + ry * .8]];
    for (let i = 0; i <= 26; i++) {
      const t = Math.PI * (.86 + i / 10);
      loop.push([cx + round(Math.cos(t))*rx + jitter()*5,
                 cy + round(Math.sin(t))*ry + (jitter() - Math.cos(t))*(compact ? 1.3 : 3)]);
    }
    if (!compact) loop.push([cx+rx+6, cy-ry-5], [cx+rx+35, cy-ry+3], [cx+rx+52, cy-ry-8]);
    stroke(layer, loop);
  }

  function bracket(layer, element) {
    const {left, top, bottom} = textBounds(element);
    const x = left - Math.min(17, left * .56);
    const mid = top + (bottom-top) * (.48 + jitter()*.08);
    stroke(layer, [[left+5, top-7], [x-2, top-5], [x+2, mid-20], [x, mid-5],
                   [x-7, mid], [x+2, mid+4], [x-2, bottom+7], [left+6, bottom+4]], .45);
  }

  // Pick both the words and the kind of emphasis once per page load.
  const pick = (...choices) => choices[Math.floor(Math.random() * choices.length)];
  function heading(layer, element) {
    if (random() < .5) circle(layer, element);
    else {
      pick(underline, flourish)(layer, element);
      rays(layer, element);
    }
  }

  function annotateProfile(layer) {
    const mark = (selector, draw) => draw(layer, document.querySelector(selector));
    mark('.identity h1', pick(underline, flourish));
    if (random() < .5) mark('.fields', bracket);
    else mark('.fields dd', flourish);
    mark(pick('.affiliation a', '.affiliation dt'), underline);
    const email = document.querySelector('.contact a');
    if (random() < .55) circle(layer, email, true);
    else underline(layer, email);
    mark(pick('.bio p:first-of-type', '.bio p:last-of-type'), bracket);
    mark('.random-research h2', heading);
    mark('.index-link', pick(rays, underline, flourish));
  }

  function render() {
    if (!art.clientWidth || !document.body.classList.contains('inked')) return;
    const mobile = art.clientWidth <= 760;
    const nib = mobile ? 1.08 : 1.24;
    const layer = document.createElementNS(ns, 'g');
    layer.setAttribute('stroke-width', nib);
    seed = pageSeed;
    if (cover) {
      annotateProfile(layer);
      markPapers(layer);
    } else {
      document.querySelectorAll('.research h2').forEach(element => heading(layer, element));
    }
    art.replaceChildren(layer);
  }

  document.fonts.ready.then(render);
  const observer = new ResizeObserver(render);
  observer.observe(document.body);
  if (cover) {
    observer.observe(cover);
    const list = document.getElementById('paper-list');
    observer.observe(list);
    // A shuffle can replace all six titles without changing the list height.
    new MutationObserver(() => {
      paperSeed = 1 + Math.floor(Math.random() * 2147483646);
      render();
    }).observe(list, { childList: true, subtree: true });
  }
})();
