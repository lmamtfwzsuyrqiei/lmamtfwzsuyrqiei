(() => {
  const pathBarEl = document.getElementById('path-bar');
  const listingEl = document.getElementById('listing');
  const emptyStateEl = document.getElementById('empty-state');

  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxClose = document.getElementById('lightbox-close');

  const reader = document.getElementById('reader');
  const readerTitle = document.getElementById('reader-title');
  const readerBody = document.getElementById('reader-body');
  const readerClose = document.getElementById('reader-close');

  document.getElementById('year').textContent = new Date().getFullYear();

  const ICONS = {
    folder:
      '<svg viewBox="0 0 24 20" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M2 4.6C2 3.72 2.72 3 3.6 3H9.4L11.4 5H20.4C21.28 5 22 5.72 22 6.6V16.4C22 17.28 21.28 18 20.4 18H3.6C2.72 18 2 17.28 2 16.4V4.6Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>' +
      '</svg>',
    image:
      '<svg viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="1.5" y="2" width="21" height="16" rx="1.4" fill="currentColor" fill-opacity="0.08"/>' +
      '<circle cx="7.6" cy="7.4" r="1.6"/>' +
      '<path d="M2.5 15.2L8.8 9.8L13 13.6L18 8.6L21.5 13"/>' +
      '</svg>',
    text:
      '<svg viewBox="0 0 18 20" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M3 1.5H10.4L15 6.1V18.5H3V1.5Z" fill="currentColor" fill-opacity="0.08"/>' +
      '<path d="M10.4 1.5V6.1H15"/>' +
      '<line x1="5.4" y1="10.2" x2="12.4" y2="10.2"/>' +
      '<line x1="5.4" y1="12.9" x2="12.4" y2="12.9"/>' +
      '<line x1="5.4" y1="15.6" x2="10.2" y2="15.6"/>' +
      '</svg>',
  };

  let tree = null;

  fetch('manifest.json', { cache: 'no-store' })
    .then((res) => {
      if (!res.ok) throw new Error('manifest.json not found');
      return res.json();
    })
    .then((data) => {
      tree = data.tree;
      render();
    })
    .catch((err) => {
      listingEl.innerHTML = '';
      emptyStateEl.hidden = false;
      emptyStateEl.querySelector('p').textContent =
        'could not load manifest.json — run scripts/generate_manifest.py or push to trigger the build.';
      console.error(err);
    });

  window.addEventListener('hashchange', render);

  function getPathSegments() {
    const hash = decodeURIComponent(location.hash || '#/');
    return hash
      .replace(/^#\/?/, '')
      .split('/')
      .filter(Boolean);
  }

  function findFolder(segments) {
    let node = tree;
    for (const seg of segments) {
      if (!node || !node.children) return null;
      const next = node.children.find((c) => c.type === 'folder' && c.name === seg);
      if (!next) return null;
      node = next;
    }
    return node;
  }

  function render() {
    if (!tree) return;
    const segments = getPathSegments();
    const folder = findFolder(segments);

    closeLightbox();
    closeReader();

    if (!folder) {
      renderPathBar(segments, true);
      listingEl.innerHTML = '';
      emptyStateEl.hidden = false;
      emptyStateEl.querySelector('p').textContent = 'nothing here. this path does not exist.';
      return;
    }

    renderPathBar(segments, false);
    renderListing(folder, segments);
  }

  function renderPathBar(segments, notFound) {
    const frag = document.createDocumentFragment();

    const root = document.createElement('a');
    root.href = '#/';
    root.className = 'crumb';
    root.textContent = '#';
    frag.appendChild(root);

    let acc = '';
    segments.forEach((seg, i) => {
      const sep = document.createElement('span');
      sep.className = 'sep';
      sep.textContent = '/';
      frag.appendChild(sep);

      acc += '/' + encodeURIComponent(seg);
      const isLast = i === segments.length - 1;

      if (isLast) {
        const cur = document.createElement('span');
        cur.className = 'current';
        cur.textContent = seg;
        frag.appendChild(cur);
      } else {
        const crumb = document.createElement('a');
        crumb.href = '#' + acc;
        crumb.className = 'crumb';
        crumb.textContent = seg;
        frag.appendChild(crumb);
      }
    });

    if (notFound) {
      const sep = document.createElement('span');
      sep.className = 'sep';
      sep.textContent = '/';
      frag.appendChild(sep);
      const cur = document.createElement('span');
      cur.className = 'current';
      cur.textContent = '???';
      frag.appendChild(cur);
    }

    pathBarEl.innerHTML = '';
    pathBarEl.appendChild(frag);
  }

  function renderListing(folder, segments) {
    const children = folder.children || [];
    const folders = children
      .filter((c) => c.type === 'folder')
      .sort((a, b) => a.name.localeCompare(b.name));
    const files = children
      .filter((c) => c.type === 'file')
      .sort((a, b) => a.name.localeCompare(b.name));

    listingEl.innerHTML = '';

    if (folders.length === 0 && files.length === 0) {
      emptyStateEl.hidden = false;
      return;
    }
    emptyStateEl.hidden = true;

    const frag = document.createDocumentFragment();

    folders.forEach((f) => {
      frag.appendChild(
        makeEntry({
          icon: 'folder',
          name: f.name,
          onActivate: () => {
            const next = [...segments, f.name].map(encodeURIComponent).join('/');
            location.hash = '#/' + next;
          },
        })
      );
    });

    files.forEach((f) => {
      frag.appendChild(
        makeEntry({
          icon: f.kind === 'image' ? 'image' : 'text',
          name: f.name,
          tag: f.ext,
          onActivate: () => {
            if (f.kind === 'image') openLightbox(f);
            else openReader(f);
          },
        })
      );
    });

    listingEl.appendChild(frag);
  }

  function makeEntry({ icon, name, tag, onActivate }) {
    const btn = document.createElement('button');
    btn.className = 'entry';
    btn.type = 'button';

    const markEl = document.createElement('span');
    markEl.className = 'entry-mark';
    markEl.innerHTML = ICONS[icon] || '';
    markEl.setAttribute('aria-hidden', 'true');

    const nameEl = document.createElement('span');
    nameEl.className = 'entry-name shadow-text';
    nameEl.textContent = name;

    btn.appendChild(markEl);
    btn.appendChild(nameEl);

    if (tag) {
      const tagEl = document.createElement('span');
      tagEl.className = 'entry-tag';
      tagEl.textContent = tag;
      btn.appendChild(tagEl);
    }

    btn.addEventListener('click', onActivate);

    return btn;
  }

  function openLightbox(file) {
    lightboxImg.src = file.path;
    lightboxImg.alt = file.name;
    lightboxCaption.textContent = file.name;
    lightbox.hidden = false;
  }

  function closeLightbox() {
    lightbox.hidden = true;
    lightboxImg.src = '';
  }

  function openReader(file) {
    readerTitle.textContent = file.name;
    readerBody.textContent = 'loading…';
    reader.hidden = false;
    fetch(file.path, { cache: 'no-store' })
      .then((res) => res.text())
      .then((text) => {
        readerBody.textContent = text;
      })
      .catch(() => {
        readerBody.textContent = 'could not load this file.';
      });
  }

  function closeReader() {
    reader.hidden = true;
    readerBody.textContent = '';
  }

  lightboxClose.addEventListener('click', () => {
    closeLightbox();
  });
  readerClose.addEventListener('click', () => {
    closeReader();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!lightbox.hidden) closeLightbox();
    if (!reader.hidden) closeReader();
  });

  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
})();