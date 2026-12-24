const params = new URLSearchParams(location.search);

// Deal each drawing once per shuffle. Keep the next one ready across reloads.
const doodles = ['gaussian', 'regression', 'histogram', 'boxplot', 'logistic', 'outlier'];
const face = document.getElementById('face-doodle');
let deck = [];
try {
  deck = (sessionStorage.getItem('doodles') || '').split(',').filter(name => doodles.includes(name));
} catch { /* The portrait also works when storage is disabled. */ }

function shuffle(items, previous) {
  const order = [...items];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (order[0] === previous) order.push(order.shift());
  return order;
}

function changeDoodle() {
  if (!deck.length) deck = shuffle(doodles);
  const current = deck.shift();
  face.setAttribute('href', '#' + current);
  if (!deck.length) deck = shuffle(doodles, current);
  try { sessionStorage.setItem('doodles', deck.join(',')); } catch { /* Keep the in-memory deck. */ }
}
// A shared sketch link sets the opening drawing. Reloads still shuffle.
const first = params.get('doodle');
if (doodles.includes(first)) {
  deck = [first, ...shuffle(doodles).filter(name => name !== first)];
  const url = new URL(location.href);
  url.searchParams.delete('doodle');
  history.replaceState(null, '', url);
}
changeDoodle();
document.querySelector('.cover .doodle').addEventListener('click', changeDoodle);

// Keep the last bend near the type even when adjacent notes push apart.
function drawArrow(note, width, dy = 0) {
  let arrow = note.querySelector('svg');
  if (!arrow) {
    note.insertAdjacentHTML('afterbegin',
      '<svg class="note-arrow" aria-hidden="true"><path/><path/></svg>');
    arrow = note.querySelector('svg');
    arrow.dataset.bend = .8 + Math.random() * .45;
  }
  const bend = Math.min(15, width * .28) * arrow.dataset.bend;
  const head = Math.min(10, width * .4);
  arrow.setAttribute('viewBox', `0 -14 ${width} 28`);
  arrow.setAttribute('width', width);
  arrow.setAttribute('height', 28);
  arrow.firstElementChild.setAttribute('d',
    `M${width} ${-bend * .62}
     C${width * .78} ${bend - dy * .08} ${width * .71} ${dy + bend * .6} ${width * .47} ${dy + bend * .56}
     Q${width * .22} ${dy + bend * .54} 1 ${dy}
     l${head * .8} ${head * .52}`);
  arrow.lastElementChild.setAttribute('d',
    `M${head + 1} ${dy - head * .37}
     Q${head * .4} ${dy - head * .25} 0 ${dy + .4}
     Q${head * .25} ${dy + head * .29} ${head * .61} ${dy + head * .93}`);
}

const nameNote = document.querySelector('.name-note');
nameNote.textContent =
  Math.random() < .5 ? 'corresponding author' : 'who’s this guy?';
drawArrow(nameNote, 50);
document.querySelector('.closing-note').textContent =
  Math.random() < .5 ? 'the rest is in the appendix.' : 'intentionally left blank.';

// Use the research index as the source of titles and anchors. The six
// existing links remain usable if the index is unavailable.
async function loadPapers() {
  const links = document.querySelectorAll('#paper-list a');
  const notes = document.getElementById('paper-notes');
  const button = document.getElementById('shuffle-papers');
  const index = document.querySelector('.index-link').href;
  let html;
  try {
    const response = await fetch(index);
    if (!response.ok) return;
    html = await response.text();
  } catch {
    return;
  }
  const research = new DOMParser().parseFromString(html, 'text/html');
  const papers = [...research.querySelectorAll('.papers > li[id]')]
    .filter(item => !item.closest('#work-in-progress'))
    .map(item => ({
      id: item.id,
      title: item.querySelector('h3').textContent.trim(),
      note: item.dataset.note
    }));
  if (papers.length < links.length) return;

  function drawPapers() {
    const order = shuffle(papers).slice(0, links.length);
    const annotated = shuffle(order.filter(paper => paper.note)).slice(0, 2);
    notes.replaceChildren();
    links.forEach((link, i) => {
      const paper = order[i];
      link.href = index + '#' + paper.id;
      link.lastElementChild.textContent = paper.title;
      link.removeAttribute('aria-describedby');
      if (annotated.includes(paper)) {
        const note = document.createElement('p');
        note.id = 'note-' + paper.id;
        note.className = 'paper-note';
        const text = document.createElement('span');
        text.className = 'pencil';
        text.textContent = link.firstElementChild.textContent + '. ' + paper.note;
        note.append(text);
        notes.append(note);
        link.setAttribute('aria-describedby', note.id);
      }
    });
    placeNotes();
  }

  // Choose a margin only when there is room for readable handwriting.
  // Otherwise keep both notes together below the complete list.
  const section = notes.parentElement;
  const bio = document.querySelector('.bio');
  function placeNotes() {
    const rect = section.getBoundingClientRect();
    const outer = document.documentElement.clientWidth - rect.right;
    const inner = rect.left - bio.getBoundingClientRect().right;
    const right = outer >= 134;
    const room = right ? outer : inner;
    notes.classList.toggle('in-margin', room >= 130);
    if (room < 130) return;
    const width = Math.min(190, room - 38);
    notes.style.setProperty('--note-width', width + 'px');
    notes.style.setProperty('--note-left', (right ? rect.width + 26 : -width - 26) + 'px');
    notes.classList.toggle('on-left', !right);

    const rows = [...links].filter(link => link.hasAttribute('aria-describedby'));
    const [first, second] = notes.children;
    if (!second) return;
    const centers = rows.map(link => {
      const box = link.getBoundingClientRect();
      return box.top - rect.top + box.height / 2;
    });
    // Split any overlap between the two notes, keeping the arrows on their rows.
    const gap = (first.offsetHeight + second.offsetHeight) / 2 + 18;
    const shift = Math.max(0, (gap - (centers[1] - centers[0])) / 2);
    const start = Math.max(first.offsetHeight / 2, centers[0] - shift);
    const end = Math.max(start + gap, centers[1] + shift);
    [start, end].forEach((center, i) => {
      const note = notes.children[i];
      note.style.top = center + 'px';
      // Let the arrow reach into the space after a short title.
      const title = document.createRange();
      title.selectNodeContents(rows[i].lastElementChild);
      const dy = centers[i] - center;
      const slack = right && Math.abs(dy) < 10 ? rect.right - title.getBoundingClientRect().right : 0;
      drawArrow(note, 19 + Math.min(48, slack), dy);
    });
  }
  drawPapers();
  button.addEventListener('click', drawPapers);
  button.hidden = false;
  const layout = new ResizeObserver(placeNotes);
  layout.observe(document.body);
  layout.observe(section);
  links.forEach(link => layout.observe(link));
  document.fonts.ready.then(placeNotes);
}
loadPapers();
