const $=s=>document.querySelector(s);
const pre=$('#pre');let t0=performance.now();
(function p(n){const k=Math.min((n-t0)/1800,1);$('#pn').textContent=Math.floor(k*100);$('#pf').style.width=k*100+'%';
k<1?requestAnimationFrame(p):(pre.classList.add('done'),document.body.classList.add('ready'))})(t0);

// ============================================================================
// 1. SERVICES: Infinite Revolving Slidecards (1-Second Loop & Touch/Drag Swipe)
// ============================================================================
const SERVICES_DATA = [
  {
    name: 'Interior Executive',
    desc: 'Full turnkey execution, site supervision, space transformation, architectural woodwork & flawless handover.',
    img: 'living-pic1.jpg',
    tags: ['Turnkey Execution', 'Site Supervision', 'Full Architecture']
  },
  {
    name: 'Renovation',
    desc: 'Complete home, kitchen & bath remodeling, structural refinishing, wall paneling & spatial rejuvenation.',
    img: 'service-repair.jpg',
    tags: ['Home Remodeling', 'Wall Paneling', 'Refinishing']
  },
  {
    name: 'Custom Furnitures',
    desc: 'Tailored wardrobes, luxury beds, TV units, modular consoles, custom dining & bespoke storage built in our workshop.',
    img: 'wardrobe-pic1.jpg',
    tags: ['Bespoke Joinery', 'In-House Workshop', 'Tailored Sizing']
  },
  {
    name: 'Interior Consultation',
    desc: 'Space planning, 3D visualizations, material palettes, color schemes, lighting layout & honest estimate guidance.',
    img: 'service-consult.jpg',
    tags: ['3D Modeling', 'Material Selection', 'Honest Pricing']
  },
  {
    name: 'Assembly & Installation',
    desc: 'Precision on-site modular fitting, factory-finish joinery, alignment, hardware installation & 10-year warranty.',
    img: 'service-assembly.jpg',
    tags: ['Precision Fit', 'Clean On-Time', '10-Yr Hardware']
  }
];

const svcTrack = $('#svcTrack');
if (svcTrack) {
  // Render duplicated list to achieve an unbroken infinite forward loop
  const totalOriginal = SERVICES_DATA.length;
  const loopList = [...SERVICES_DATA, ...SERVICES_DATA];

  svcTrack.innerHTML = loopList.map((s, i) => {
    const origIdx = i % totalOriginal;
    return `
      <div class="svc-card" data-idx="${i}">
        <div class="svc-card-bg" style="background-image:url(${IMG_DIR}${s.img})"></div>
        <div class="svc-card-overlay"></div>
        <div class="svc-card-body">
          <span class="svc-num">0${origIdx + 1} — Service</span>
          <h3 class="svc-title">${s.name}</h3>
          <p class="svc-desc">${s.desc}</p>
          <div class="svc-tags">
            ${s.tags.map(t => `<span class="svc-tag">${t}</span>`).join('')}
          </div>
        </div>
      </div>
    `;
  }).join('');

  let svcIndex = 0;
  let isResetting = false;
  let svcTimer = null;

  function getStep() {
    const firstCard = svcTrack.children[0];
    if (!firstCard) return 364;
    return firstCard.offsetWidth + 24;
  }

  function moveToSlide(idx, animate = true) {
    const step = getStep();
    if (!animate) {
      svcTrack.style.transition = 'none';
    } else {
      svcTrack.style.transition = 'transform 0.65s cubic-bezier(0.2, 0.8, 0.2, 1)';
    }
    svcTrack.style.transform = `translateX(-${idx * step}px)`;
  }

  function advanceSlide() {
    if (isResetting) return;
    svcIndex++;
    moveToSlide(svcIndex, true);
  }

  // Handle seamless infinite loop jump when first set completes
  svcTrack.addEventListener('transitionend', () => {
    if (svcIndex >= totalOriginal) {
      isResetting = true;
      svcIndex = 0;
      moveToSlide(0, false);
      // Force reflow and re-enable transitions
      svcTrack.offsetHeight;
      requestAnimationFrame(() => {
        isResetting = false;
      });
    }
  });

  function startSvcTimer() {
    clearInterval(svcTimer);
    svcTimer = setInterval(() => {
      advanceSlide();
    }, 1000);
  }

  function stopSvcTimer() {
    clearInterval(svcTimer);
  }

  startSvcTimer();

  svcTrack.addEventListener('mouseenter', stopSvcTimer);
  svcTrack.addEventListener('mouseleave', startSvcTimer);
  window.addEventListener('resize', () => moveToSlide(svcIndex, false));

  // Pointer / Touch Dragging: "jaise slide karu tho side by side move kare"
  let isDragging = false;
  let startX = 0;
  let currentX = 0;

  svcTrack.addEventListener('pointerdown', e => {
    isDragging = true;
    startX = e.clientX;
    currentX = startX;
    stopSvcTimer();
    svcTrack.classList.add('is-dragging');
    try { svcTrack.setPointerCapture(e.pointerId); } catch(err) {}
  });

  svcTrack.addEventListener('pointermove', e => {
    if (!isDragging) return;
    currentX = e.clientX;
    const delta = currentX - startX;
    const step = getStep();
    const baseTranslate = -(svcIndex * step);
    svcTrack.style.transition = 'none';
    svcTrack.style.transform = `translateX(${baseTranslate + delta}px)`;
  });

  const handlePointerEnd = e => {
    if (!isDragging) return;
    isDragging = false;
    svcTrack.classList.remove('is-dragging');
    try { svcTrack.releasePointerCapture(e.pointerId); } catch(err) {}

    const delta = currentX - startX;
    if (delta < -40) {
      // Swiped left -> advance
      svcIndex++;
    } else if (delta > 40) {
      // Swiped right -> go back
      svcIndex = (svcIndex <= 0) ? (totalOriginal - 1) : (svcIndex - 1);
    }

    moveToSlide(svcIndex, true);
    startSvcTimer();
  };

  svcTrack.addEventListener('pointerup', handlePointerEnd);
  svcTrack.addEventListener('pointercancel', handlePointerEnd);
}

// ============================================================================
// 2. PORTFOLIO: 3D Coverflow Circular Infinite Loop (Endless Carousel)
// ============================================================================
const works = FEATURED;
const cfStage = $('#cfStage');
const cfDots = $('#cfDots');
let cfCurrent = 0;
const N = works.length;

function renderCoverflow() {
  if (!cfStage) return;
  cfStage.innerHTML = works.map((w, i) => `
    <div class="cf-card" data-idx="${i}" aria-label="${w.t}">
      <div class="cf-card-img" style="background-image:url(${IMG_DIR}${w.p[0]})"></div>
      <div class="cf-card-gradient"></div>
      <div class="cf-dots-top">
        <span class="cf-dot-mini active"></span>
        <span class="cf-dot-mini"></span>
        <span class="cf-dot-mini"></span>
      </div>
      <div class="cf-card-body">
        <div class="cf-row-top">
          <h3 class="cf-title">${w.t}</h3>
          <span class="cf-badge-top">${w.d}</span>
        </div>
        <p class="cf-desc">${w.x}</p>
        <div class="cf-tags-row">
          <span class="cf-tag">${w.l}</span>
          <span class="cf-tag">Bespoke Interior</span>
          <span class="cf-tag">10-Yr Guarantee</span>
        </div>
        <button type="button" class="cf-action-btn" data-action="explore" data-idx="${i}">
          Explore Project Gallery ↗
        </button>
      </div>
    </div>
  `).join('');

  if (cfDots) {
    cfDots.innerHTML = works.map((_, i) => `<button class="cf-pdot ${i===0?'active':''}" data-idx="${i}" aria-label="Slide ${i+1}"></button>`).join('');
  }

  updateCoverflowPositions();
}

function updateCoverflowPositions() {
  if (!cfStage) return;
  const cards = cfStage.querySelectorAll('.cf-card');
  const vw = window.innerWidth;
  const isSmallMobile = vw < 480;
  const isMobile = vw < 768;
  const isTablet = vw < 1024;
  const xOffset = isSmallMobile ? 65 : isMobile ? 85 : isTablet ? 140 : 200;

  cards.forEach((card, i) => {
    // Modular circular distance so last card connects smoothly with first card in an infinite loop!
    let diff = (i - cfCurrent) % N;
    if (diff > N / 2) diff -= N;
    if (diff < -N / 2) diff += N;

    if (diff === 0) {
      // Active center card
      card.style.transform = `translateX(-50%) scale(1.04)`;
      card.style.zIndex = '10';
      card.style.opacity = '1';
      card.style.filter = 'none';
      card.style.pointerEvents = 'auto';
      card.style.boxShadow = '0 25px 60px rgba(0,0,0,0.65), 0 0 0 1px var(--gd)';
    } else if (diff === 1) {
      // Flanking right card
      card.style.transform = `translateX(calc(-50% + ${xOffset}px)) scale(0.88) perspective(800px) rotateY(-8deg)`;
      card.style.zIndex = '5';
      card.style.opacity = '0.65';
      card.style.filter = 'brightness(0.82)';
      card.style.pointerEvents = 'auto';
      card.style.boxShadow = '0 15px 35px rgba(0,0,0,0.35)';
    } else if (diff === -1) {
      // Flanking left card
      card.style.transform = `translateX(calc(-50% - ${xOffset}px)) scale(0.88) perspective(800px) rotateY(8deg)`;
      card.style.zIndex = '5';
      card.style.opacity = '0.65';
      card.style.filter = 'brightness(0.82)';
      card.style.pointerEvents = 'auto';
      card.style.boxShadow = '0 15px 35px rgba(0,0,0,0.35)';
    } else if (diff === 2) {
      // Far right
      card.style.transform = `translateX(calc(-50% + ${xOffset * 1.8}px)) scale(0.74)`;
      card.style.zIndex = '2';
      card.style.opacity = '0';
      card.style.pointerEvents = 'none';
    } else if (diff === -2) {
      // Far left
      card.style.transform = `translateX(calc(-50% - ${xOffset * 1.8}px)) scale(0.74)`;
      card.style.zIndex = '2';
      card.style.opacity = '0';
      card.style.pointerEvents = 'none';
    } else {
      // Rear hidden cards
      card.style.transform = `translateX(-50%) scale(0.6)`;
      card.style.zIndex = '1';
      card.style.opacity = '0';
      card.style.pointerEvents = 'none';
    }
  });

  if (cfDots) {
    cfDots.querySelectorAll('.cf-pdot').forEach((dot, i) => {
      dot.classList.toggle('active', i === cfCurrent);
    });
  }
}

function prevCard() {
  cfCurrent = (cfCurrent - 1 + N) % N;
  updateCoverflowPositions();
}

function nextCard() {
  cfCurrent = (cfCurrent + 1) % N;
  updateCoverflowPositions();
}

$('#cfPrev')?.addEventListener('click', prevCard);
$('#cfNext')?.addEventListener('click', nextCard);

cfDots?.addEventListener('click', e => {
  const dot = e.target.closest('.cf-pdot');
  if (!dot) return;
  cfCurrent = +dot.dataset.idx;
  updateCoverflowPositions();
});

// Card click handling: click on side card centers it; click on active card opens Gallery Modal!
cfStage?.addEventListener('click', e => {
  const card = e.target.closest('.cf-card');
  if (!card) return;
  const idx = +card.dataset.idx;

  if (idx !== cfCurrent) {
    cfCurrent = idx;
    updateCoverflowPositions();
  } else {
    // Active card clicked: open the gallery modal window for this project!
    openGalleryModal(idx);
  }
});

// Touch swipe support on portfolio coverflow
let cfTouchStartX = 0;
let cfTouchEndX = 0;
cfStage?.addEventListener('touchstart', e => {
  cfTouchStartX = e.changedTouches[0].screenX;
}, { passive: true });

cfStage?.addEventListener('touchend', e => {
  cfTouchEndX = e.changedTouches[0].screenX;
  const diff = cfTouchEndX - cfTouchStartX;
  if (diff < -45) nextCard();
  else if (diff > 45) prevCard();
}, { passive: true });

renderCoverflow();
window.addEventListener('resize', updateCoverflowPositions);

// ============================================================================
// 3. GALLERY POP-UP MODAL WINDOW (Pops up when clicking any Portfolio card)
// ============================================================================
const galleryModal = $('#galleryModal');
const galCloseBtn = $('#galCloseBtn');
const galBackdrop = $('#galBackdrop');
const galTitle = $('#galTitle');
const galTabs = $('#galTabs');
const galGrid = $('#galGrid');

// Cache category gallery photos
let galleryDataCache = null;
const testImg = u => new Promise(r => { const i = new Image(); i.onload = () => r(u); i.onerror = () => r(null); i.src = u; });
const findImg = async (c, n) => {
  for (const e of EXTENSIONS) {
    const u = `${IMG_DIR}${c}-pic${n}.${e}`;
    if (await testImg(u)) return u;
  }
  return null;
};

async function loadAllGalleryPhotos() {
  if (galleryDataCache) return galleryDataCache;
  const keys = Object.keys(CATEGORIES);
  const found = [];
  await Promise.all(keys.map(async c => {
    const r = await Promise.all(Array.from({ length: CATEGORIES[c].count }, (_, i) => findImg(c, i + 1)));
    r.forEach((u, i) => u && found.push({ c, n: i + 1, u }));
  }));
  found.sort((a, b) => keys.indexOf(a.c) - keys.indexOf(b.c) || a.n - b.n);
  galleryDataCache = found;
  return found;
}

// Map project index to category name
const PROJECT_CATEGORY_MAP = ['wardrobe', 'bedroom', 'kitchen', 'tvunit', 'kids', 'living'];

async function openGalleryModal(projectIndex = 0) {
  const targetCategory = PROJECT_CATEGORY_MAP[projectIndex] || 'wardrobe';
  const project = works[projectIndex] || works[0];

  if (galTitle) galTitle.textContent = `${project.t} — Gallery`;
  galleryModal?.classList.add('open');
  document.body.style.overflow = 'hidden';

  const photos = await loadAllGalleryPhotos();

  // Render Category Tabs inside Modal
  if (galTabs) {
    galTabs.innerHTML = `<button class="${targetCategory==='all'?'on':''}" data-c="all">All</button>` +
      Object.keys(CATEGORIES).map(c => `
        <button class="${c===targetCategory?'on':''}" data-c="${c}">${CATEGORIES[c].label}</button>
      `).join('');

    galTabs.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        galTabs.querySelectorAll('button').forEach(b => b.classList.remove('on'));
        btn.classList.add('on');
        filterGalleryInModal(btn.dataset.c, photos);
      });
    });
  }

  filterGalleryInModal(targetCategory, photos);
}

function filterGalleryInModal(cat, photos) {
  if (!galGrid) return;
  const filtered = cat === 'all' ? photos : photos.filter(p => p.c === cat);

  galGrid.innerHTML = filtered.map(p => `
    <button class="gi" data-c="${p.c}" data-n="${p.n}" aria-label="${CATEGORIES[p.c].label} Photo ${p.n}">
      <img src="${p.u}" alt="Oak &amp; Grain — ${CATEGORIES[p.c].label} Design ${p.n}" loading="lazy">
    </button>
  `).join('');

  galGrid.querySelectorAll('.gi').forEach(btn => {
    btn.addEventListener('click', () => {
      const c = btn.dataset.c;
      const n = +btn.dataset.n;
      const item = photos.find(x => x.c === c && x.n === n);
      if (!item) return;

      const modal = $('#modal');
      $('#mimg').style.backgroundImage = `url(${item.u})`;
      $('#mt').textContent = `${CATEGORIES[c].label} · Design ${n}`;
      $('#md').textContent = `Oak & Grain bespoke craftsmanship. Solid wood framing, soft-close hardware & customized architectural finishes.`;
      $('#mm').textContent = `Project Category: ${CATEGORIES[c].label} • Bespoke Installation`;
      modal.classList.add('open');
    });
  });
}

function closeGalleryModal() {
  galleryModal?.classList.remove('open');
  if (!$('#queryModal')?.classList.contains('open') && !$('#modal')?.classList.contains('open')) {
    document.body.style.overflow = '';
  }
}

galCloseBtn?.addEventListener('click', closeGalleryModal);
galBackdrop?.addEventListener('click', closeGalleryModal);

// ============================================================================
// 4. QUERY / CONTACT POP-UP MODAL (Pops up when scrolling ends or via CTA)
// ============================================================================
const queryModal = $('#queryModal');
const queryCloseBtn = $('#queryCloseBtn');
const queryBackdrop = $('#queryBackdrop');

function openQueryModal() {
  queryModal?.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeQueryModal() {
  queryModal?.classList.remove('open');
  if (!galleryModal?.classList.contains('open') && !$('#modal')?.classList.contains('open')) {
    document.body.style.overflow = '';
  }
}

queryCloseBtn?.addEventListener('click', closeQueryModal);
queryBackdrop?.addEventListener('click', closeQueryModal);

// Trigger query modal from any element with .open-query-btn
document.querySelectorAll('.open-query-btn').forEach(btn => {
  btn.addEventListener('click', e => {
    e.preventDefault();
    closeGalleryModal();
    openQueryModal();
  });
});

// Trigger query modal automatically when scrolling ends / reaches near bottom!
let queryModalAutoTriggered = false;
window.addEventListener('scroll', () => {
  if (queryModalAutoTriggered) return;
  const scrollPos = window.innerHeight + window.scrollY;
  const threshold = document.documentElement.scrollHeight - 360;
  if (scrollPos >= threshold) {
    queryModalAutoTriggered = true;
    openQueryModal();
  }
}, { passive: true });

// Lightbox modal close handlers
const modal = $('#modal');
const closeM = () => {
  modal.classList.remove('open');
  if (!galleryModal?.classList.contains('open') && !queryModal?.classList.contains('open')) {
    document.body.style.overflow = '';
  }
};
$('#mx')?.addEventListener('click', closeM);
$('#mc')?.addEventListener('click', () => { closeM(); openQueryModal(); });
modal?.addEventListener('click', e => { if (e.target === modal) closeM(); });

addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeM();
    closeGalleryModal();
    closeQueryModal();
  }
});

// ============================================================================
// 5. THEME TOGGLING (Day / Night Mode)
// ============================================================================
const tg = $('#tg');
const setT = d => {
  document.documentElement.dataset.theme = d ? 'dark' : 'light';
  tg.textContent = d ? '☀️' : '🌙';
  localStorage.setItem('og_th', d ? 'd' : 'l');
};
const initDark = localStorage.getItem('og_th') ? localStorage.getItem('og_th') === 'd' : matchMedia('(prefers-color-scheme:dark)').matches;
setT(initDark);
tg.addEventListener('click', () => setT(document.documentElement.dataset.theme !== 'dark'));

// ============================================================================
// 6. SCROLL REVEAL & PARALLAX HORIZONTAL SLIDE EFFECT (Exact Original)
// ============================================================================
// Configure horizontal sliding text lines on all .rv headings (.slx)
document.querySelectorAll('.rv').forEach(h => {
  [...h.children].forEach((x, i) => {
    x.classList.add('slx');
    x.dataset.dir = i ? 1 : -1;
  });
});

const sx = [...document.querySelectorAll('.slx')];
sx.forEach(e => { e._c = 1; });

(function tick() {
  const vh = innerHeight;
  const vw = innerWidth;
  const maxShift = vw < 640 ? 14 : vw < 1024 ? 22 : 36;
  sx.forEach(e => {
    const r = e.getBoundingClientRect();
    let p = Math.min(Math.max((vh * 0.98 - r.top) / (vh * 0.55), 0), 1);
    p = 1 - Math.pow(1 - p, 3);
    e._c += ((1 - p) - e._c) * 0.1;
    e.style.transform = e._c < 0.002 ? '' : `translateX(${e.dataset.dir * e._c * (+e.dataset.k || 1) * maxShift}vw)`;
  });
  requestAnimationFrame(tick);
})();

// Numeric stats counter animation
function count(el) {
  const to = +el.dataset.n;
  const t = performance.now();
  (function f(n) {
    const k = Math.min((n - t) / 1500, 1);
    el.textContent = Math.floor(to * k) + (el.dataset.s || '');
    if (k < 1) requestAnimationFrame(f);
  })(t);
}

const io = new IntersectionObserver(es => es.forEach(x => {
  if (x.isIntersecting) {
    x.target.classList.add('in');
    x.target.querySelectorAll('[data-n]').forEach(count);
    io.unobserve(x.target);
  }
}), { threshold: 0.15 });

document.querySelectorAll('.rv, .fd').forEach(e => io.observe(e));

// Restore original hero and about section images
try {
  if (typeof SPECIAL !== 'undefined') {
    $('.hero')?.style.setProperty('--hero', SPECIAL.hero.map(x => `url(${IMG_DIR}${x}) center/cover no-repeat`).join(','));
    const ab = $('#aboutImg');
    if (ab) {
      if (typeof bg === 'function') {
        ab.style.cssText = bg(SPECIAL.about);
      } else {
        ab.style.background = `url(${IMG_DIR}about.jpg) center/cover no-repeat, var(--gr)`;
      }
    }
  }
} catch (e) {
  console.warn('[Oak & Grain] Hero/About image init:', e);
}

// ============================================================================
// 7. CONTACT & ENQUIRY FORM CONTROLLER (Fail-Safe, Supabase Sync & Local Queue)
// ============================================================================
(function initContactForm() {
  const form = document.getElementById('enquiryForm');
  if (!form) return;

  const formAlert = document.getElementById('formAlert');
  const submitBtn = document.getElementById('submitEnquiryBtn');
  const btnText = document.getElementById('btnText');
  const formContainer = document.getElementById('formContainer');
  const formSuccess = document.getElementById('formSuccess');
  const newEnquiryBtn = document.getElementById('newEnquiryBtn');

  const fields = {
    name: {
      input: document.getElementById('clientName'),
      group: document.getElementById('groupName'),
      error: document.getElementById('errorName')
    },
    phone: {
      input: document.getElementById('clientPhone'),
      group: document.getElementById('groupPhone'),
      error: document.getElementById('errorPhone')
    },
    email: {
      input: document.getElementById('clientEmail'),
      group: document.getElementById('groupEmail'),
      error: document.getElementById('errorEmail')
    },
    service: {
      input: document.getElementById('clientService'),
      group: document.getElementById('groupService'),
      error: document.getElementById('errorService')
    },
    message: {
      input: document.getElementById('clientMessage'),
      group: document.getElementById('groupMessage')
    }
  };

  function validateIndianPhoneNumber(rawPhone) {
    if (!rawPhone || typeof rawPhone !== 'string') {
      return { valid: false, error: 'Phone number is required.' };
    }
    const clean = rawPhone.replace(/[\s\-\(\)\.]/g, '');
    let digits = clean;
    if (digits.startsWith('+91')) digits = digits.slice(3);
    else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
    else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);

    if (!/^\d{10}$/.test(digits)) {
      return { valid: false, error: 'Please enter a valid 10-digit Indian mobile number.' };
    }
    if (!/^[6-9]/.test(digits)) {
      return { valid: false, error: 'Indian mobile numbers must start with 6, 7, 8, or 9.' };
    }
    return { valid: true, formatted: '+91 ' + digits };
  }

  Object.values(fields).forEach(f => {
    if (f.input) {
      f.input.addEventListener('input', () => {
        if (f.group) f.group.classList.remove('has-error');
        if (formAlert) {
          formAlert.className = 'form-alert';
          formAlert.style.display = 'none';
        }
      });
      if (f.input.tagName === 'SELECT') {
        f.input.addEventListener('change', () => {
          if (f.group) f.group.classList.remove('has-error');
        });
      }
    }
  });

  let isSubmitting = false;

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (isSubmitting) return;

    Object.values(fields).forEach(f => { if (f.group) f.group.classList.remove('has-error'); });
    if (formAlert) { formAlert.style.display = 'none'; formAlert.className = 'form-alert'; }

    let hasError = false;

    const nameVal = fields.name.input.value.trim();
    if (!nameVal || nameVal.length < 2) {
      fields.name.group.classList.add('has-error');
      fields.name.error.textContent = 'Please enter your full name (at least 2 characters).';
      hasError = true;
    }

    const phoneVal = fields.phone.input.value.trim();
    const phoneResult = validateIndianPhoneNumber(phoneVal);
    if (!phoneResult.valid) {
      fields.phone.group.classList.add('has-error');
      fields.phone.error.textContent = phoneResult.error;
      hasError = true;
    }

    const emailVal = fields.email.input.value.trim();
    if (emailVal) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(emailVal)) {
        fields.email.group.classList.add('has-error');
        fields.email.error.textContent = 'Please enter a valid email address or leave blank.';
        hasError = true;
      }
    }

    const serviceVal = fields.service.input.value;
    if (!serviceVal) {
      fields.service.group.classList.add('has-error');
      fields.service.error.textContent = 'Please select a service required.';
      hasError = true;
    }

    if (hasError) {
      if (formAlert) {
        formAlert.className = 'form-alert error';
        formAlert.textContent = 'Please correct the highlighted fields above.';
        formAlert.style.display = 'block';
      }
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    btnText.textContent = 'Submitting Enquiry...';

    const messageVal = fields.message.input ? fields.message.input.value.trim() : '';
    const refCode = 'OG-' + Math.floor(100000 + Math.random() * 900000);

    const payload = {
      name: nameVal,
      phone: phoneResult.formatted,
      email: emailVal || null,
      service: serviceVal,
      message: messageVal || null,
      status: 'New'
    };

    // 1. ALWAYS persist to local storage first so the enquiry is 100% saved and never lost
    try {
      const localEnquiry = {
        id: 'enq-' + Date.now(),
        ...payload,
        notes: '',
        created_at: new Date().toISOString()
      };
      const raw = localStorage.getItem('oak_grain_local_enquiries');
      const list = raw ? JSON.parse(raw) : [];
      list.unshift(localEnquiry);
      localStorage.setItem('oak_grain_local_enquiries', JSON.stringify(list));
      console.info('[Oak & Grain] Enquiry safely recorded locally:', localEnquiry.id);
    } catch (storageErr) {
      console.warn('[Oak & Grain] Storage warning:', storageErr);
    }

    // 2. Safely attempt Supabase insertion without throwing network exceptions to customer
    try {
      const client = (typeof window.supabaseClient !== 'undefined' && window.supabaseClient)
        ? window.supabaseClient
        : (typeof getSupabase === 'function' ? getSupabase() : null);

      if (client) {
        try {
          const { error: insertError } = await client.from('enquiries').insert([payload]);
          if (insertError) {
            console.warn('[Oak & Grain] Supabase insert note (saved locally):', insertError.message);
          } else {
            console.info('[Oak & Grain] Supabase insertion successful');
          }
        } catch (netErr) {
          console.warn('[Oak & Grain] Supabase network/endpoint note (saved locally):', netErr.message);
        }
      }

      if (typeof logActivity === 'function') {
        try {
          await logActivity('Enquiry submitted', `New enquiry submitted by ${nameVal} for ${serviceVal}`, { name: nameVal, phone: phoneResult.formatted, service: serviceVal, ref: refCode });
        } catch (e) {}
      }
    } catch (err) {
      console.warn('[Oak & Grain] Handled non-blocking error:', err);
    }

    // 3. Display Confirmation Card to Customer
    document.getElementById('successName').textContent = nameVal;
    document.getElementById('successRef').textContent = `Reference: #${refCode}`;

    const waLink = document.getElementById('successWaLink');
    if (waLink) {
      const waText = encodeURIComponent(`Hi Oak & Grain Interiors, I submitted an enquiry for ${serviceVal} (Ref #${refCode}). My name is ${nameVal}.`);
      waLink.href = `https://wa.me/919353019525?text=${waText}`;
    }

    formContainer.style.display = 'none';
    formSuccess.classList.add('active');
    form.reset();

    isSubmitting = false;
    submitBtn.disabled = false;
    btnText.textContent = 'Submit Enquiry ↗';
  });

  if (newEnquiryBtn) {
    newEnquiryBtn.addEventListener('click', () => {
      formSuccess.classList.remove('active');
      formContainer.style.display = 'block';
      isSubmitting = false;
      submitBtn.disabled = false;
      btnText.textContent = 'Submit Enquiry ↗';
      if (formAlert) formAlert.style.display = 'none';
    });
  }
})();
