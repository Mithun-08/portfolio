const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const nav = document.querySelector('nav');
const links = [...nav.querySelectorAll('a')];
const sections = links.map(link => document.querySelector(link.hash));
const hero = document.querySelector('.hero');
const sculpture = document.querySelector('.object');
const finishes = document.querySelector('.finishes');
root.classList.add('enhanced');

const clock = document.querySelector('#clock');
const localTime = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata'
});
function tick() {
  clock.textContent = localTime.format(new Date()) + ' IST';
}
tick();
setInterval(tick, 30000);

// Load alternate geometry only on request. Keep the current image if loading fails.
let selection = 0;
finishes.hidden = false;
finishes.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  const request = ++selection;
  if (button.getAttribute('aria-pressed') === 'true') return;
  const next = sculpture.firstElementChild.cloneNode();
  const path = 'assets/images/' + button.dataset.form;
  next.srcset = path + '-720.webp 720w, ' + path + '-1440.webp 1440w';
  next.src = path + '-1440.webp';
  try {
    await next.decode();
  } catch {
    return;
  }
  if (request !== selection) return;
  sculpture.replaceChildren(next);
  for (const finish of finishes.children) finish.setAttribute('aria-pressed', String(finish === button));
});

for (const surface of document.querySelectorAll('.glass')) {
  surface.addEventListener('pointermove', event => {
    if (reduce.matches || event.pointerType !== 'mouse') return;
    const box = surface.getBoundingClientRect();
    surface.style.setProperty('--shine', (event.clientX - box.left) / box.width * 100 + '%');
  });
}

const visible = new Set();
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const item = entry.target;
      if (entry.isIntersecting) {
        if (item.classList.contains('scene')) visible.add(item);
        if (!reduce.matches && !item.classList.contains('show')) {
          if (item.classList.contains('reveal')) wrapWords(item);
          item.classList.add('show');
        }
      } else visible.delete(item);
    }
    schedule();
  });
  document.querySelectorAll('.scene,.reveal').forEach(item => observer.observe(item));
}

function wrapWords(heading) {
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let index = 0;
  for (const node of nodes) {
    node.replaceWith(...node.data.split(/(\s+)/).map(text => {
      if (!text.trim()) return text;
      const span = document.createElement('span');
      span.textContent = text;
      span.className = 'word';
      span.style.setProperty('--delay', Math.min(index++, 7) * 38 + 'ms');
      return span;
    }));
  }
}

// Read layout once per frame and update only visible illustrations.
let queued = false;
function schedule() {
  if (!queued) requestAnimationFrame(paint);
  queued = true;
}
function paint() {
  queued = false;
  const threshold = innerHeight * .36;
  const active = scrollY < 32 ? -1 : sections.findIndex(section => {
    const rect = section.getBoundingClientRect();
    return rect.top <= threshold && rect.bottom > threshold;
  });
  const drift = Math.min(scrollY, hero.offsetHeight) * .05;
  const shifts = [...visible].map(scene => {
    const rect = scene.getBoundingClientRect();
    const distance = (rect.top + rect.height / 2 - innerHeight / 2) / (rect.height + innerHeight);
    return [scene, reduce.matches ? 0 : distance * Math.min(rect.height * .095, 58)];
  });
  root.classList.toggle('scrolled', scrollY > 80);
  nav.style.setProperty('--lift', Math.min(100, scrollY) + 'px');
  links.forEach((link, index) => {
    if (index === active && !link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'location');
    if (index !== active && link.hasAttribute('aria-current')) link.removeAttribute('aria-current');
  });
  sculpture.style.setProperty('--drift', (reduce.matches ? 0 : drift) + 'px');
  for (const [scene, offset] of shifts) {
    scene.style.setProperty('--travel', offset + 'px');
    scene.style.setProperty('--counter', -offset + 'px');
  }
}
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule);
reduce.addEventListener?.('change', schedule);
document.addEventListener('toggle', schedule, true);
schedule();

const viewer = document.querySelector('dialog');
if (viewer.showModal) {
  const viewport = viewer.querySelector('section');
  const scale = viewer.querySelector('.scale');
  scale.addEventListener('click', () => {
    const actual = viewport.classList.toggle('actual');
    scale.setAttribute('aria-pressed', String(actual));
    if (actual) viewport.focus();
  });
  for (const zoom of document.querySelectorAll('.zoom')) {
    zoom.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const source = zoom.closest('figure');
      const photo = new Image();
      photo.src = zoom.href;
      photo.alt = source.querySelector('img').alt;
      viewer.querySelector('span').textContent = zoom.dataset.caption;
      viewport.classList.remove('actual');
      scale.setAttribute('aria-pressed', 'false');
      viewport.replaceChildren(photo);
      viewport.scrollTo(0, 0);
      viewer.showModal();
    });
  }
  viewer.querySelector('.close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('close', () => {
    if (!viewer.open) viewport.replaceChildren();
  });
}
