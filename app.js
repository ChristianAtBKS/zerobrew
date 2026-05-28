/* =====================================================
   ZeroBrew – App Logic (API/Cloud & 3D Carousel)
   ===================================================== */

'use strict';

/* ────────────────────────────────────────────────────
   1. STATE & STORAGE
   ──────────────────────────────────────────────────── */
const API_BASE = '/api/beers';

let state = {
  beers: [],
  query: '',
  sort: 'rating-desc',
  pendingDeleteId: null,
  editingId: null,
  selectedRating: 0,
  activeIndex: 0, // Carousel active card index
};

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

// Fetch all beers from the Node.js SQLite server
async function fetchBeers() {
  try {
    const res = await fetch(API_BASE);
    if (!res.ok) throw new Error('API Fehler');
    state.beers = await res.json();
  } catch (err) {
    console.error('Fehler beim Laden der Biere:', err);
    showToast('⚠️ Verbindung zum Server fehlgeschlagen.');
  }
  render();
}

/* ────────────────────────────────────────────────────
   2. SORT & FILTER
   ──────────────────────────────────────────────────── */
function getSortedFiltered() {
  let list = [...state.beers];

  // Filter by search query
  const q = state.query.trim().toLowerCase();
  if (q) {
    list = list.filter(b =>
      b.name.toLowerCase().includes(q) ||
      b.brewery.toLowerCase().includes(q) ||
      (b.type && b.type.toLowerCase().includes(q))
    );
  }

  // Sort
  switch (state.sort) {
    case 'rating-desc':
      list.sort((a, b) => b.rating - a.rating || b.createdAt - a.createdAt);
      break;
    case 'rating-asc':
      list.sort((a, b) => a.rating - b.rating || a.createdAt - b.createdAt);
      break;
    case 'name-asc':
      list.sort((a, b) => a.name.localeCompare(b.name, 'de'));
      break;
    case 'name-desc':
      list.sort((a, b) => b.name.localeCompare(a.name, 'de'));
      break;
  }
  return list;
}

/* ────────────────────────────────────────────────────
   3. RENDER & CAROUSEL ENGINE
   ──────────────────────────────────────────────────── */
const beerTrack   = document.getElementById('beer-track');
const emptyState  = document.getElementById('empty-state');
const headerStats = document.getElementById('header-stats');
const btnPrev     = document.getElementById('btn-carousel-prev');
const btnNext     = document.getElementById('btn-carousel-next');

function render() {
  const list = getSortedFiltered();

  // Stats
  renderStats();

  // Empty state
  if (list.length === 0) {
    beerTrack.innerHTML = '';
    emptyState.hidden = false;
    btnPrev.style.display = 'none';
    btnNext.style.display = 'none';
    return;
  }
  emptyState.hidden = true;
  btnPrev.style.display = 'inline-flex';
  btnNext.style.display = 'inline-flex';

  // Use a document fragment for performance
  const frag = document.createDocumentFragment();
  list.forEach((beer, idx) => {
    frag.appendChild(createCard(beer, idx));
  });

  beerTrack.innerHTML = '';
  beerTrack.appendChild(frag);

  // Initialize/Update Carousel positioning
  setTimeout(updateCarousel, 50); // Timeout allows browser layout calculation
}

function renderStats() {
  const total = state.beers.length;
  const avg = total
    ? (state.beers.reduce((s, b) => s + b.rating, 0) / total).toFixed(1)
    : '–';
  const top = state.beers.filter(b => b.rating === 5).length;
  headerStats.innerHTML = `
    <div class="stat-item">Gesamt: <span class="stat-val">${total}</span> Biere</div>
    <div class="stat-item">Ø Bewertung: <span class="stat-val">${avg} ★</span></div>
    <div class="stat-item">5-Sterne-Biere: <span class="stat-val">${top}</span></div>
  `;
}

function createCard(beer, index) {
  const el = document.createElement('article');
  el.className = 'beer-card';
  el.dataset.id = beer.id;
  el.dataset.index = index;

  // Rank badge
  const rank = index + 1;
  let rankClass = rank <= 3 ? 'top-3' : '';
  if (rank === 1) rankClass = 'rank-1';
  const rankLabel = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
  
  el.innerHTML = `
    <div class="rank-badge ${rankClass}" aria-label="Rang ${rank}">${rankLabel}</div>

    <div class="card-img-wrap">
      ${beer.image
        ? `<img class="card-img" src="${beer.image}" alt="${esc(beer.name)}" loading="lazy" onerror="this.parentElement.innerHTML='<div class=card-img-placeholder><span>🍺</span><span>Kein Bild</span></div>'" />`
        : `<div class="card-img-placeholder"><span>🍺</span><span>Kein Bild</span></div>`
      }
      <span class="style-badge">${esc(beer.type || 'Bier')}</span>
    </div>

    <div class="card-body">
      <div class="card-name">${esc(beer.name)}</div>
      <div class="card-brewery">🏭 ${esc(beer.brewery)}</div>

      <div class="stars-display" aria-label="${beer.rating} von 5 Sternen">
        ${[1,2,3,4,5].map(i =>
          `<span class="s${i <= beer.rating ? ' filled' : ''}" aria-hidden="true">★</span>`
        ).join('')}
        <span class="rating-num">${beer.rating}.0</span>
      </div>

      ${beer.comment
        ? `<div class="card-comment">"${esc(beer.comment)}"</div>`
        : `<div class="card-no-comment">Kein Kommentar</div>`
      }

      <div class="card-actions">
        <button class="card-action-btn edit-btn" id="edit-btn-${beer.id}" onclick="event.stopPropagation(); openEditDialog('${beer.id}')">
          ✏️ Bearbeiten
        </button>
        <button class="card-action-btn delete-btn" id="delete-btn-${beer.id}" onclick="event.stopPropagation(); confirmDelete('${beer.id}')">
          🗑️ Löschen
        </button>
      </div>
    </div>
  `;

  // Make clicking on inactive card focus it
  el.addEventListener('click', () => {
    if (index !== state.activeIndex) {
      state.activeIndex = index;
      updateCarousel();
    }
  });

  return el;
}

function esc(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ────────────────────────────────────────────────────
   4. CAROUSEL CORE CALCULATIONS
   ──────────────────────────────────────────────────── */
function updateCarousel() {
  const cards = document.querySelectorAll('.beer-card');
  const viewport = document.querySelector('.carousel-viewport');
  if (cards.length === 0 || !beerTrack || !viewport) return;

  // Bound index validation
  if (state.activeIndex >= cards.length) state.activeIndex = cards.length - 1;
  if (state.activeIndex < 0) state.activeIndex = 0;

  // Toggle active classes
  cards.forEach((card, idx) => {
    card.classList.remove('active');
    if (idx === state.activeIndex) {
      card.classList.add('active');
    }
  });

  // Calculate sliding offsets
  const activeCard = cards[state.activeIndex];
  const viewportWidth = viewport.offsetWidth;
  const cardWidth = activeCard.offsetWidth;
  const cardOffsetLeft = activeCard.offsetLeft;

  // Center Math: translate amount = (viewport width / 2) - (card offset + card width / 2)
  const translateAmount = (viewportWidth / 2) - (cardOffsetLeft + cardWidth / 2);
  beerTrack.style.transform = `translateX(${translateAmount}px)`;

  // Toggle nav buttons visibility/active state glow
  btnPrev.style.opacity = state.activeIndex === 0 ? '0.3' : '1';
  btnPrev.style.pointerEvents = state.activeIndex === 0 ? 'none' : 'auto';
  
  btnNext.style.opacity = state.activeIndex === cards.length - 1 ? '0.3' : '1';
  btnNext.style.pointerEvents = state.activeIndex === cards.length - 1 ? 'none' : 'auto';
}

// Navigation arrow listeners
btnPrev.addEventListener('click', () => {
  if (state.activeIndex > 0) {
    state.activeIndex--;
    updateCarousel();
  }
});

btnNext.addEventListener('click', () => {
  const cardsCount = document.querySelectorAll('.beer-card').length;
  if (state.activeIndex < cardsCount - 1) {
    state.activeIndex++;
    updateCarousel();
  }
});

// Auto adjust carousel centering on window resize
window.addEventListener('resize', updateCarousel);

/* ────────────────────────────────────────────────────
   5. ADD / EDIT DIALOG
   ──────────────────────────────────────────────────── */
const beerDialog    = document.getElementById('beer-dialog');
const beerForm      = document.getElementById('beer-form');
const dialogTitle   = document.getElementById('dialog-title');
const fieldName     = document.getElementById('field-name');
const fieldBrewery  = document.getElementById('field-brewery');
const fieldType     = document.getElementById('field-type');
const fieldRating   = document.getElementById('field-rating');
const fieldComment  = document.getElementById('field-comment');
const fieldImage    = document.getElementById('field-image');
const fieldImageFile = document.getElementById('field-image-file');
const fieldImageUrl  = document.getElementById('field-image-url');
const editIdInput   = document.getElementById('edit-id');
const charCount     = document.getElementById('char-count');
const starPicker    = document.getElementById('star-picker');
const imagePreviewBox = document.getElementById('image-preview-box');
const btnSave       = document.getElementById('btn-save');

function openAddDialog() {
  state.editingId = null;
  dialogTitle.textContent = '🍺 Neues Bier eintragen';
  btnSave.textContent = 'Speichern';
  resetForm();
  beerDialog.showModal();
  fieldName.focus();
}

function openEditDialog(id) {
  const beer = state.beers.find(b => b.id === id);
  if (!beer) return;
  state.editingId = id;
  dialogTitle.textContent = '✏️ Bier bearbeiten';
  btnSave.textContent = 'Änderungen speichern';

  editIdInput.value = id;
  fieldName.value = beer.name;
  fieldBrewery.value = beer.brewery;
  fieldType.value = beer.type || 'Helles';
  fieldComment.value = beer.comment || '';
  fieldImage.value = beer.image || '';
  fieldImageUrl.value = '';
  charCount.textContent = `${(beer.comment || '').length} / 500`;

  // Rating
  setRating(beer.rating);

  // Image preview
  updatePreviewFromValue(beer.image);

  beerDialog.showModal();
  fieldName.focus();
}

function resetForm() {
  beerForm.reset();
  editIdInput.value = '';
  fieldImage.value = '';
  fieldImageUrl.value = '';
  charCount.textContent = '0 / 500';
  setRating(0);
  updatePreviewFromValue(null);
}

function setRating(val) {
  state.selectedRating = val;
  fieldRating.value = val;
  document.querySelectorAll('#star-picker .star').forEach(s => {
    s.classList.toggle('active', parseInt(s.dataset.val) <= val);
  });
}

function updatePreviewFromValue(src) {
  if (src) {
    imagePreviewBox.innerHTML = `<img src="${src}" alt="Vorschau" style="width:100%;height:100%;object-fit:cover;" />`;
  } else {
    imagePreviewBox.innerHTML = `<span class="image-placeholder-icon">📸</span><span class="image-placeholder-text">Kein Bild gewählt</span>`;
  }
}

// Star picker interaction
starPicker.addEventListener('mouseover', e => {
  const star = e.target.closest('.star');
  if (!star) return;
  const hoverVal = parseInt(star.dataset.val);
  document.querySelectorAll('#star-picker .star').forEach(s => {
    s.classList.toggle('active', parseInt(s.dataset.val) <= hoverVal);
  });
});
starPicker.addEventListener('mouseleave', () => {
  setRating(state.selectedRating);
});
starPicker.addEventListener('click', e => {
  const star = e.target.closest('.star');
  if (!star) return;
  setRating(parseInt(star.dataset.val));
});

// Character counter
fieldComment.addEventListener('input', () => {
  charCount.textContent = `${fieldComment.value.length} / 500`;
});

// Image file upload
fieldImageFile.addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const compressed = await compressImage(file, 900, 0.75);
    fieldImage.value = compressed;
    updatePreviewFromValue(compressed);
  } catch (err) {
    showToast('❌ Bild konnte nicht verarbeitet werden.');
  }
});

// URL preview button
document.getElementById('btn-url-preview').addEventListener('click', () => {
  const url = fieldImageUrl.value.trim();
  if (!url) return;
  fieldImage.value = url;
  updatePreviewFromValue(url);
});

// Close buttons
document.getElementById('btn-close-dialog').addEventListener('click', () => beerDialog.close());
document.getElementById('btn-cancel-dialog').addEventListener('click', () => beerDialog.close());

// Close on backdrop click
beerDialog.addEventListener('click', e => { if (e.target === beerDialog) beerDialog.close(); });

// Form submit (Handles Create / Update via Node.js API)
beerForm.addEventListener('submit', async e => {
  e.preventDefault();

  const name = fieldName.value.trim();
  const brewery = fieldBrewery.value.trim();
  const rating = parseInt(fieldRating.value) || 0;

  if (!name || !brewery) {
    showToast('⚠️ Bitte Name und Brauerei ausfüllen.');
    return;
  }
  if (rating < 1 || rating > 5) {
    showToast('⚠️ Bitte eine Sternebewertung wählen.');
    return;
  }

  const payload = {
    name,
    brewery,
    type: fieldType.value,
    rating,
    comment: fieldComment.value.trim(),
    image: fieldImage.value || null
  };

  try {
    if (state.editingId) {
      // Update existing via PUT
      const res = await fetch(`${API_BASE}/${state.editingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Update fehlgeschlagen');
      showToast('✅ Bier erfolgreich aktualisiert!');
    } else {
      // Create new via POST
      const newBeer = {
        id: uid(),
        ...payload
      };
      const res = await fetch(API_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newBeer)
      });
      if (!res.ok) throw new Error('Erstellung fehlgeschlagen');
      showToast('🍺 Neues Bier hinzugefügt!');
      
      // Auto-slide to the newly created beer at the very front
      state.activeIndex = 0;
    }

    beerDialog.close();
    await fetchBeers();
  } catch (err) {
    console.error('Fehler beim Speichern:', err);
    showToast('❌ Speichern fehlgeschlagen.');
  }
});

/* ────────────────────────────────────────────────────
   6. DELETE DIALOG
   ──────────────────────────────────────────────────── */
const confirmDialog = document.getElementById('confirm-dialog');
const confirmText   = document.getElementById('confirm-text');
const btnConfirmDelete  = document.getElementById('btn-confirm-delete');
const btnConfirmCancel  = document.getElementById('btn-confirm-cancel');

function confirmDelete(id) {
  const beer = state.beers.find(b => b.id === id);
  if (!beer) return;
  state.pendingDeleteId = id;
  confirmText.textContent = `„${beer.name}" von ${beer.brewery} wird unwiderruflich gelöscht.`;
  confirmDialog.showModal();
}

btnConfirmDelete.addEventListener('click', async () => {
  if (!state.pendingDeleteId) return;

  try {
    const res = await fetch(`${API_BASE}/${state.pendingDeleteId}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Löschen fehlgeschlagen');
    showToast('🗑️ Bier gelöscht.');
    
    // Shift focus back one card to prevent empty focus states
    if (state.activeIndex > 0) state.activeIndex--;
  } catch (err) {
    console.error('Fehler beim Löschen:', err);
    showToast('❌ Löschen fehlgeschlagen.');
  }

  state.pendingDeleteId = null;
  confirmDialog.close();
  await fetchBeers();
});

btnConfirmCancel.addEventListener('click', () => {
  state.pendingDeleteId = null;
  confirmDialog.close();
});
confirmDialog.addEventListener('click', e => { if (e.target === confirmDialog) confirmDialog.close(); });

/* ────────────────────────────────────────────────────
   7. SEARCH & SORT
   ──────────────────────────────────────────────────── */
const searchInput = document.getElementById('search-input');
const sortSelect  = document.getElementById('sort-select');

let searchTimeout;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    state.query = searchInput.value;
    state.activeIndex = 0; // Focus first result matching search
    render();
  }, 220);
});

sortSelect.addEventListener('change', () => {
  state.sort = sortSelect.value;
  state.activeIndex = 0; // Reset index to top rated
  render();
});

/* ────────────────────────────────────────────────────
   8. HEADER BUTTON
   ──────────────────────────────────────────────────── */
document.getElementById('btn-add').addEventListener('click', openAddDialog);

/* ────────────────────────────────────────────────────
   9. IMAGE COMPRESSION UTILITY
   ──────────────────────────────────────────────────── */
function compressImage(file, maxWidth = 900, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = evt => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round(h * maxWidth / w);
          w = maxWidth;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ────────────────────────────────────────────────────
   10. TOAST NOTIFICATION
   ──────────────────────────────────────────────────── */
const toastEl = document.getElementById('toast');
let toastTimer;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  toastEl.style.animation = 'none';
  // Trigger reflow
  void toastEl.offsetWidth;
  toastEl.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3200);
}

/* ────────────────────────────────────────────────────
   11. KEYBOARD SHORTCUTS
   ──────────────────────────────────────────────────── */
document.addEventListener('keydown', e => {
  // Ctrl+N / Cmd+N → open add dialog
  if ((e.ctrlKey || e.metaKey) && e.key === 'n' && !beerDialog.open) {
    e.preventDefault();
    openAddDialog();
  }
  
  // Left/Right arrows navigate carousel
  if (!beerDialog.open && !confirmDialog.open && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
    if (e.key === 'ArrowLeft' && state.activeIndex > 0) {
      state.activeIndex--;
      updateCarousel();
    }
    if (e.key === 'ArrowRight') {
      const cardsCount = document.querySelectorAll('.beer-card').length;
      if (state.activeIndex < cardsCount - 1) {
        state.activeIndex++;
        updateCarousel();
      }
    }
  }
});

/* ────────────────────────────────────────────────────
   12. INIT
   ──────────────────────────────────────────────────── */
fetchBeers();
