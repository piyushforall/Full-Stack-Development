/* =========================================================
   LOCUS — Frontend Application Logic & Motion Controller
   ========================================================= */

(function () {
  const API_BASE = '/api';
  const BOOKMARKS_KEY = 'locus_saved_ids';

  const state = {
    token: localStorage.getItem('locus_token') || null,
    user: null,
    currentView: 'explore',
    previousView: 'explore',
    activeStatus: 'all',
    activeCategory: null,
    searchQuery: '',
    sortRecent: true,
    exploreItems: [],
    savedIds: new Set(JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]')),
    activityTab: 'received',
    hasPlayedIntro: false,
    filterSeq: 0,
    reportTriggerEl: null,
    searchExpanded: false
  };

  // DOM References
  const headerEl = document.getElementById('site-header');
  const primaryNavEl = document.getElementById('primary-nav');
  const navIndicatorEl = document.getElementById('nav-indicator');

  const feedEl = document.getElementById('masonry-feed');
  const feedErrorEl = document.getElementById('feed-error');
  const feedErrorTextEl = document.getElementById('feed-error-text');
  const feedRetryBtn = document.getElementById('feed-retry-btn');
  const emptyStateEl = document.getElementById('empty-state');
  const emptyStateMsgEl = document.getElementById('empty-state-message');
  const resetFiltersBtn = document.getElementById('reset-filters-btn');
  const resetFiltersLabelEl = document.getElementById('reset-filters-label');
  const endOfFeedEl = document.getElementById('end-of-feed');

  const statusButtons = document.querySelectorAll('.status-chip');
  const categoryButtons = document.querySelectorAll('.category-chip');

  const headerSearchEl = document.getElementById('header-search');
  const searchToggleBtn = document.getElementById('search-toggle-btn');
  const searchInputEl = document.getElementById('header-search-input');
  const searchClearBtn = document.getElementById('feed-search-clear');
  const searchCloseBtn = document.getElementById('header-search-close');

  const sortControlEl = document.getElementById('sort-control');
  const sortToggleBtn = document.getElementById('sort-toggle-btn');
  const sortMenuEl = document.getElementById('sort-menu');
  const sortLabelEl = document.getElementById('sort-label');

  const notificationsBtn = document.getElementById('notifications-btn');
  const notificationsDot = document.getElementById('notifications-dot');
  const notificationsPopover = document.getElementById('notifications-popover');
  const notificationsSummary = document.getElementById('notifications-summary');
  const notificationsActionBtn = document.getElementById('notifications-action-btn');

  const accountMenuBtn = document.getElementById('account-menu-btn');
  const accountDropdown = document.getElementById('account-dropdown');
  const accountSignedOut = document.getElementById('account-signed-out');
  const accountSignedIn = document.getElementById('account-signed-in');
  const accountAvatar = document.getElementById('account-avatar');
  const userGreetingEl = document.getElementById('user-greeting');
  const userSubtextEl = document.getElementById('user-subtext');

  const headerReportBtn = document.getElementById('header-report-btn');
  const reportModalEl = document.getElementById('report-modal');
  const reportModalCloseBtn = document.getElementById('report-modal-close');
  const toastContainerEl = document.getElementById('toast-container');

  // ---------- Utility Helpers ----------

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeImageUrl(url) {
    if (!url) return '';
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
    } catch {
      return '';
    }
  }

  function formatRelativeTime(dateString) {
    if (!dateString) return 'Recently';
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return 'Recently';
    const diffMs = Date.now() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 30) return `${diffDays}d ago`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function toInputDate(dateString) {
    if (!dateString) return '';
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().split('T')[0];
  }

  function categoryIcon(category) {
    const key = String(category || '').toLowerCase();
    if (key.includes('electr')) return 'devices';
    if (key.includes('book')) return 'menu_book';
    if (key.includes('station')) return 'edit';
    if (key.includes('access') || key.includes('bag') || key.includes('cloth')) return 'sell';
    if (key.includes('key')) return 'key';
    if (key.includes('id') || key.includes('card')) return 'credit_card';
    return 'inventory_2';
  }

  function categoryMatches(itemCategory, filterCategory) {
    if (!filterCategory) return true;
    const norm = String(itemCategory || '').trim().toLowerCase();
    if (filterCategory === 'others') {
      return !['electronics', 'accessories', 'books', 'stationery'].includes(norm);
    }
    return norm === filterCategory;
  }

  function isOwnerOrAdmin(item) {
    if (!state.user || !item || !item.reportedBy) return false;
    const ownerId = typeof item.reportedBy === 'object' ? item.reportedBy._id : item.reportedBy;
    return ownerId === state.user.id || state.user.role === 'ADMIN';
  }

  function persistBookmarks() {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...state.savedIds]));
  }

  // ---------- Toast Feedback ----------

  function showToast(message, type = 'info') {
    const iconName = type === 'success' ? 'check_circle' : type === 'error' ? 'error' : 'info';
    const el = document.createElement('div');
    el.className = `toast-item ${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <span class="toast-icon material-symbols-outlined text-[19px] shrink-0" aria-hidden="true">${iconName}</span>
      <span class="font-body text-body-sm">${escapeHtml(message)}</span>
    `;
    toastContainerEl.appendChild(el);

    requestAnimationFrame(() => el.classList.add('is-visible'));

    setTimeout(() => {
      el.classList.remove('is-visible');
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 180);
    }, 3200);
  }

  // ---------- API Client ----------

  async function apiRequest(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401 && state.token && !endpoint.startsWith('/auth/login')) {
        handleLogout(false);
        showToast('Session expired. Please log in again.', 'error');
      }
      throw new Error(data.error || `Request failed with status ${response.status}`);
    }

    return data;
  }

  // ---------- Header Scroll Surface ----------

  function updateHeaderScroll() {
    headerEl.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  window.addEventListener('scroll', updateHeaderScroll, { passive: true });
  updateHeaderScroll();

  // ---------- Shared Sliding Nav Active Indicator ----------

  function moveNavIndicator() {
    if (!primaryNavEl || !navIndicatorEl) return;
    const activeLink = primaryNavEl.querySelector('.nav-link.is-active');
    if (!activeLink || primaryNavEl.offsetParent === null) {
      navIndicatorEl.style.opacity = '0';
      return;
    }
    const navRect = primaryNavEl.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    navIndicatorEl.style.width = `${linkRect.width}px`;
    navIndicatorEl.style.transform = `translateX(${linkRect.left - navRect.left}px)`;
    navIndicatorEl.style.opacity = '1';
  }
  window.addEventListener('resize', moveNavIndicator);

  // ---------- Popover Helpers ----------

  function setPopoverState(panelEl, triggerEl, open) {
    panelEl.classList.toggle('is-open', open);
    if (triggerEl) {
      triggerEl.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (triggerEl.parentElement) {
        triggerEl.parentElement.classList.toggle('is-open', open);
      }
    }
  }

  function closeAllPopovers({ except = null } = {}) {
    if (except !== 'account') setPopoverState(accountDropdown, accountMenuBtn, false);
    if (except !== 'notifications') setPopoverState(notificationsPopover, notificationsBtn, false);
    if (except !== 'sort') setPopoverState(sortMenuEl, sortToggleBtn, false);
  }

  // ---------- Header Morphing Search ----------

  function syncClearButtonVisibility() {
    const hasText = searchInputEl.value.length > 0;
    searchClearBtn.classList.toggle('is-visible', hasText);
    searchClearBtn.tabIndex = state.searchExpanded && hasText ? 0 : -1;
  }

  function openHeaderSearch() {
    closeAllPopovers();
    state.searchExpanded = true;
    headerSearchEl.classList.add('is-expanded');
    headerSearchEl.dataset.state = 'open';
    searchToggleBtn.setAttribute('aria-expanded', 'true');
    searchInputEl.tabIndex = 0;
    searchCloseBtn.tabIndex = 0;
    syncClearButtonVisibility();

    if (state.currentView !== 'explore') {
      showView('explore');
    }

    setTimeout(() => {
      if (state.searchExpanded) searchInputEl.focus();
    }, 120);
  }

  function closeHeaderSearch({ restoreFocus = false } = {}) {
    if (!state.searchExpanded) return;
    state.searchExpanded = false;
    searchInputEl.blur();
    headerSearchEl.classList.remove('is-expanded');
    headerSearchEl.dataset.state = 'closed';
    searchToggleBtn.setAttribute('aria-expanded', 'false');
    searchInputEl.tabIndex = -1;
    searchCloseBtn.tabIndex = -1;
    searchClearBtn.tabIndex = -1;
    searchClearBtn.classList.remove('is-visible');

    if (restoreFocus) {
      setTimeout(() => searchToggleBtn.focus(), 40);
    }
  }

  // ---------- Auth & Account UI ----------

  function updateAccountUI() {
    const loggedIn = Boolean(state.user);
    accountSignedOut.hidden = loggedIn;
    accountSignedIn.hidden = !loggedIn;

    if (loggedIn) {
      const initials = state.user.name
        .split(' ')
        .map((p) => p[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase();
      accountAvatar.textContent = initials || 'U';
      userGreetingEl.textContent = state.user.name;
      userSubtextEl.textContent = `${state.user.studentId} · ${state.user.email}`;
    } else {
      accountAvatar.innerHTML = '<span class="material-symbols-outlined text-[18px]" aria-hidden="true">person</span>';
      userGreetingEl.textContent = '';
      userSubtextEl.textContent = '';
      notificationsDot.hidden = true;
      notificationsSummary.textContent = 'Sign in to view pending claims on your listings.';
    }
  }

  function saveSession(token, user) {
    state.token = token;
    state.user = user;
    localStorage.setItem('locus_token', token);
    localStorage.setItem('locus_user', JSON.stringify(user));
    updateAccountUI();
  }

  function handleLogout(notify = true) {
    state.token = null;
    state.user = null;
    localStorage.removeItem('locus_token');
    localStorage.removeItem('locus_user');
    updateAccountUI();
    closeAllPopovers();
    closeReportModal();
    resetItemForm();
    showView('auth');
    if (notify) {
      showToast('You have been logged out.', 'info');
    }
  }

  async function restoreSession() {
    if (!state.token) {
      updateAccountUI();
      showView('explore');
      return;
    }

    try {
      const data = await apiRequest('/auth/me');
      state.user = data.user;
      localStorage.setItem('locus_user', JSON.stringify(data.user));
      updateAccountUI();
      refreshNotificationDot();
      showView('explore');
    } catch {
      handleLogout(false);
      showView('explore');
    }
  }

  async function refreshNotificationDot() {
    if (!state.user) {
      notificationsDot.hidden = true;
      return;
    }
    try {
      const data = await apiRequest('/dashboard');
      const count = data.stats?.pendingClaimsReceived || 0;
      const wasHidden = notificationsDot.hidden;
      notificationsDot.hidden = count === 0;
      if (count > 0 && wasHidden) {
        notificationsDot.style.animation = 'none';
        void notificationsDot.offsetWidth;
        notificationsDot.style.animation = '';
      }
      notificationsBtn.setAttribute('aria-label', count > 0 ? `Notifications, ${count} pending claims` : 'Notifications');
      notificationsSummary.textContent =
        count > 0
          ? `You have ${count} pending claim${count === 1 ? '' : 's'} waiting for review.`
          : 'No pending claims right now.';
    } catch {
      notificationsDot.hidden = true;
    }
  }

  // ---------- View Navigation ----------

  function showView(viewName) {
    const protectedViews = ['my-items', 'activity'];
    if (protectedViews.includes(viewName) && !state.user) {
      showToast('Please log in to access that page.', 'error');
      viewName = 'auth';
    }

    closeAllPopovers();

    if (state.currentView !== 'detail' && viewName === 'detail') {
      state.previousView = state.currentView;
    }
    state.currentView = viewName;

    document.querySelectorAll('.view').forEach((section) => {
      section.hidden = section.id !== `view-${viewName}`;
    });

    document.querySelectorAll('.nav-link').forEach((link) => {
      const active = link.dataset.nav === viewName;
      link.classList.toggle('is-active', active);
      if (active) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    requestAnimationFrame(moveNavIndicator);

    if (viewName === 'explore') loadExploreListings();
    if (viewName === 'my-items') loadMyListings();
    if (viewName === 'activity') loadActivityView();
  }

  // ---------- Report / Edit Modal ----------

  function openReportModal(triggerEl = null) {
    if (!state.user) {
      showToast('Please log in to report an item.', 'error');
      showView('auth');
      return;
    }
    closeAllPopovers();
    state.reportTriggerEl = triggerEl || document.activeElement;
    reportModalEl.hidden = false;
    requestAnimationFrame(() => {
      reportModalEl.classList.add('is-open');
      setTimeout(() => document.getElementById('item-title').focus(), 60);
    });
  }

  function closeReportModal() {
    if (reportModalEl.hidden) return;
    reportModalEl.classList.remove('is-open');
    setTimeout(() => {
      reportModalEl.hidden = true;
      if (state.reportTriggerEl && typeof state.reportTriggerEl.focus === 'function') {
        state.reportTriggerEl.focus();
      }
    }, 180);
  }

  function resetItemForm() {
    document.getElementById('item-form').reset();
    document.getElementById('item-id').value = '';
    document.getElementById('item-date').value = toInputDate(new Date().toISOString());
    document.getElementById('report-heading').textContent = 'Report Lost or Found Item';
    document.getElementById('item-submit-btn').textContent = 'Submit Report';
  }

  async function startEditItem(itemId, triggerEl = null) {
    try {
      const data = await apiRequest(`/items/${itemId}`);
      const item = data.item;

      document.getElementById('item-id').value = item._id;
      document.getElementById('item-type').value = item.type;
      document.getElementById('item-title').value = item.title;

      const categorySelect = document.getElementById('item-category');
      if (![...categorySelect.options].some((opt) => opt.value === item.category)) {
        const option = document.createElement('option');
        option.value = item.category;
        option.textContent = item.category;
        categorySelect.appendChild(option);
      }
      categorySelect.value = item.category;

      document.getElementById('item-location').value = item.location;
      document.getElementById('item-date').value = toInputDate(item.date);
      document.getElementById('item-image-url').value = item.imageUrl || '';
      document.getElementById('item-description').value = item.description;

      document.getElementById('report-heading').textContent = 'Edit Listing';
      document.getElementById('item-submit-btn').textContent = 'Save Changes';

      openReportModal(triggerEl);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ---------- Chips & Sort ----------

  function styleChip(btn, selected, animateSelect = false) {
    btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
    const icon = btn.querySelector('.material-symbols-outlined');
    if (selected) {
      btn.classList.remove('bg-surface', 'text-on-surface', 'hover:bg-surface-soft');
      btn.classList.add('bg-primary', 'text-on-primary', 'hover:bg-primary-hover');
      if (icon) icon.classList.remove('text-ink-muted');
      if (animateSelect) {
        btn.classList.remove('chip-select-pop');
        void btn.offsetWidth;
        btn.classList.add('chip-select-pop');
      }
    } else {
      btn.classList.remove('bg-primary', 'text-on-primary', 'hover:bg-primary-hover', 'chip-select-pop');
      btn.classList.add('bg-surface', 'text-on-surface', 'hover:bg-surface-soft');
      if (icon) icon.classList.add('text-ink-muted');
    }
  }

  function updateSortUI() {
    sortLabelEl.textContent = state.sortRecent ? 'Recent' : 'Oldest';
    sortToggleBtn.setAttribute('aria-label', `Sort order: ${sortLabelEl.textContent}`);
    sortMenuEl.querySelectorAll('.sort-option').forEach((opt) => {
      const selected = (opt.dataset.sort === 'recent') === state.sortRecent;
      opt.setAttribute('aria-checked', selected ? 'true' : 'false');
      opt.classList.toggle('bg-surface-soft', selected);
      const check = opt.querySelector('.material-symbols-outlined');
      if (check) check.classList.toggle('opacity-0', !selected);
    });
  }

  // ---------- Card Templates & Skeletons ----------

  function renderStatusBadge(statusValue) {
    const upper = String(statusValue || '').toUpperCase();
    if (upper === 'LOST') {
      return '<span role="status" class="status-badge inline-flex items-center px-3 py-1 rounded-full bg-lost text-on-lost font-label text-label-sm shadow-sm">Lost</span>';
    }
    if (upper === 'FOUND') {
      return '<span role="status" class="status-badge inline-flex items-center px-3 py-1 rounded-full bg-found text-on-found font-label text-label-sm shadow-sm">Found</span>';
    }
    if (upper === 'RESOLVED' || upper === 'APPROVED') {
      return `<span role="status" class="status-badge inline-flex items-center px-3 py-1 rounded-full bg-found text-on-found font-label text-label-sm shadow-sm">${escapeHtml(upper)}</span>`;
    }
    if (upper === 'REJECTED') {
      return '<span role="status" class="status-badge inline-flex items-center px-3 py-1 rounded-full bg-lost text-on-lost font-label text-label-sm shadow-sm">REJECTED</span>';
    }
    return `<span role="status" class="status-badge inline-flex items-center px-3 py-1 rounded-full bg-surface-soft text-ink font-label text-label-sm shadow-sm">${escapeHtml(upper)}</span>`;
  }

  function renderFallbackMediaInner(isLost, catIcon) {
    return `
      <svg viewBox="0 0 320 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="fallback-wave absolute bottom-0 inset-x-0 w-full h-14 pointer-events-none" aria-hidden="true">
        <path d="M0 30C80 48 160 14 250 28C285 34 305 24 320 18V60H0V30Z" fill="${isLost ? '#F4DED1' : '#DCE9D5'}" fill-opacity="${isLost ? '0.65' : '0.75'}"></path>
      </svg>
      <span class="fallback-icon material-symbols-outlined text-[46px] ${isLost ? 'text-primary' : 'text-on-found'} relative z-10" aria-hidden="true">${escapeHtml(catIcon)}</span>
    `;
  }

  function renderSkeletonCards(count = 8) {
    const heights = ['aspect-[4/3]', 'h-44', 'aspect-[4/3]', 'h-48', 'aspect-[4/3]', 'h-40', 'aspect-[4/3]', 'h-44'];
    return Array.from({ length: count }, (_, idx) => `
      <div class="break-inside-avoid mb-gutter-lg bg-surface rounded-lg overflow-hidden shadow-[0_4px_20px_rgba(53,43,32,0.06)]" aria-hidden="true">
        <div class="skeleton-block ${heights[idx % heights.length]} w-full"></div>
        <div class="p-4 space-y-2.5">
          <div class="skeleton-block h-4 w-3/4 rounded-sm"></div>
          <div class="skeleton-block h-3 w-1/2 rounded-sm"></div>
          <div class="skeleton-block h-3 w-1/4 rounded-sm"></div>
        </div>
      </div>
    `).join('');
  }

  function renderMasonryCard(item, index, mode) {
    const isLost = item.type === 'LOST';
    const imgUrl = safeImageUrl(item.imageUrl);
    const saved = state.savedIds.has(item._id);
    const catIcon = categoryIcon(item.category);

    // Stagger only initial entrance (first 12 cards, 30ms step starting at 150ms)
    let animClass = '';
    let delayStyle = '';
    if (mode === 'intro' && index < 12) {
      animClass = 'is-entering-intro';
      delayStyle = `style="--card-delay:${150 + index * 30}ms"`;
    } else if (mode === 'filter') {
      animClass = 'is-entering-filter';
      const stagger = index < 6 ? index * 18 : 0;
      delayStyle = `style="--card-delay:${stagger}ms"`;
    }

    const mediaInner = imgUrl
      ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" class="listing-card-media-img w-full h-full object-cover" data-fallback-lost="${isLost ? '1' : '0'}" data-fallback-icon="${escapeHtml(catIcon)}" />`
      : renderFallbackMediaInner(isLost, catIcon);

    return `
      <article ${delayStyle} data-item-id="${escapeHtml(item._id)}" data-status="${escapeHtml(item.type.toLowerCase())}" data-category="${escapeHtml(item.category.toLowerCase())}" class="listing-card ${animClass} break-inside-avoid mb-gutter-lg group relative bg-surface text-on-surface rounded-lg overflow-hidden">
        <div class="card-media relative ${imgUrl ? 'bg-surface-soft aspect-[4/3]' : isLost ? 'bg-lost-soft h-44 flex items-center justify-center' : 'bg-found-soft h-44 flex items-center justify-center'} overflow-hidden">
          ${mediaInner}
          <div class="absolute top-3 left-3 z-20">${renderStatusBadge(item.type)}</div>
          <button type="button" data-action="bookmark" data-id="${escapeHtml(item._id)}" aria-label="${saved ? 'Remove saved listing' : 'Save listing'}" aria-pressed="${saved ? 'true' : 'false'}" class="bookmark-btn absolute top-3 right-3 z-20 w-8 h-8 rounded-full ${saved ? 'bg-primary text-on-primary' : 'bg-surface text-ink'} inline-flex items-center justify-center shadow-sm hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            <span class="material-symbols-outlined text-[18px] ${saved ? 'icon-filled' : 'icon-outlined'}" aria-hidden="true">bookmark</span>
          </button>
        </div>
        <a href="#item-${escapeHtml(item._id)}" data-action="view-item" data-id="${escapeHtml(item._id)}" class="block p-4">
          <h3 class="font-title text-title-md text-ink mb-1.5">${escapeHtml(item.title)}</h3>
          <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-body text-body-sm text-ink-muted mb-1.5">
            <span class="inline-flex items-center gap-1">
              <span class="material-symbols-outlined text-[15px]" aria-hidden="true">${escapeHtml(catIcon)}</span>
              <span>${escapeHtml(item.category)}</span>
            </span>
            <span aria-hidden="true">&middot;</span>
            <span class="inline-flex items-center gap-1">
              <span class="material-symbols-outlined text-[15px]" aria-hidden="true">location_on</span>
              <span>${escapeHtml(item.location)}</span>
            </span>
          </div>
          <p class="font-body text-body-sm text-ink-subtle tabular-nums">${escapeHtml(formatRelativeTime(item.createdAt || item.date))}</p>
        </a>
      </article>
    `;
  }

  function renderOwnerCard(item) {
    const isLost = item.type === 'LOST';
    const imgUrl = safeImageUrl(item.imageUrl);
    const catIcon = categoryIcon(item.category);

    const mediaHtml = imgUrl
      ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" class="listing-card-media-img w-full h-full object-cover" data-fallback-lost="${isLost ? '1' : '0'}" data-fallback-icon="${escapeHtml(catIcon)}" />`
      : renderFallbackMediaInner(isLost, catIcon);

    return `
      <article class="listing-card bg-surface rounded-lg overflow-hidden flex flex-col">
        <div class="card-media relative ${imgUrl ? 'bg-surface-soft' : isLost ? 'bg-lost-soft' : 'bg-found-soft'} h-40 flex items-center justify-center overflow-hidden">
          ${mediaHtml}
          <div class="absolute top-3 left-3 z-20 flex gap-1.5">
            ${renderStatusBadge(item.type)}
            ${item.status === 'RESOLVED' ? renderStatusBadge('RESOLVED') : ''}
          </div>
        </div>
        <div class="p-4 flex flex-col flex-1 justify-between gap-3">
          <div>
            <h3 class="font-title text-title-md text-ink mb-1">${escapeHtml(item.title)}</h3>
            <p class="font-body text-body-sm text-ink-muted mb-2">${escapeHtml(item.category)} &middot; ${escapeHtml(item.location)}</p>
            <p class="font-body text-body-sm text-ink-subtle tabular-nums">${escapeHtml(formatDate(item.date))}</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" data-action="view-item" data-id="${escapeHtml(item._id)}" class="anim-state px-3.5 py-1.5 rounded-full bg-surface-soft text-ink font-label text-label-sm hover:bg-outline/60 active:scale-95">View</button>
            <button type="button" data-action="edit-item" data-id="${escapeHtml(item._id)}" class="anim-state px-3.5 py-1.5 rounded-full bg-surface-soft text-ink font-label text-label-sm hover:bg-outline/60 active:scale-95">Edit</button>
            ${
              item.status !== 'RESOLVED'
                ? `<button type="button" data-action="resolve-item" data-id="${escapeHtml(item._id)}" class="anim-state px-3.5 py-1.5 rounded-full bg-found text-on-found font-label text-label-sm hover:opacity-90 active:scale-95">Resolve</button>`
                : ''
            }
            <button type="button" data-action="delete-item" data-id="${escapeHtml(item._id)}" class="anim-state px-3.5 py-1.5 rounded-full bg-lost text-on-lost font-label text-label-sm hover:opacity-90 active:scale-95">Delete</button>
          </div>
        </div>
      </article>
    `;
  }

  // Bind image fade-in & broken-image fallback replacement
  function bindMediaEvents(container) {
    container.querySelectorAll('.listing-card-media-img').forEach((img) => {
      if (img.complete && img.naturalWidth > 0) {
        img.classList.add('is-loaded');
        return;
      }

      img.addEventListener('load', () => {
        img.classList.add('is-loaded');
      }, { once: true });

      img.addEventListener('error', () => {
        const mediaBox = img.closest('.card-media');
        if (!mediaBox) return;
        const isLost = img.dataset.fallbackLost === '1';
        const icon = img.dataset.fallbackIcon || 'inventory_2';
        mediaBox.classList.remove('bg-surface-soft');
        mediaBox.classList.add(isLost ? 'bg-lost-soft' : 'bg-found-soft', 'flex', 'items-center', 'justify-center');
        img.insertAdjacentHTML('afterend', renderFallbackMediaInner(isLost, icon));
        img.remove();
      }, { once: true });
    });
  }

  // ---------- Explore Feed Loading, Filtering & Sorting ----------

  async function loadExploreListings() {
    const seq = ++state.filterSeq;
    feedErrorEl.hidden = true;

    if (!state.hasPlayedIntro && feedEl.children.length === 0) {
      feedEl.innerHTML = renderSkeletonCards(8);
    }

    const params = new URLSearchParams();
    if (state.activeStatus !== 'all') params.set('type', state.activeStatus.toUpperCase());
    if (state.searchQuery.trim()) params.set('search', state.searchQuery.trim());
    const query = params.toString() ? `?${params.toString()}` : '';

    try {
      const data = await apiRequest(`/items${query}`);
      if (seq !== state.filterSeq) return;
      state.exploreItems = data.items || [];
      const mode = state.hasPlayedIntro ? 'filter' : 'intro';
      state.hasPlayedIntro = true;
      renderFilteredExplore({ mode });
    } catch (err) {
      if (seq !== state.filterSeq) return;
      if (!state.hasPlayedIntro) {
        feedEl.innerHTML = '';
        state.hasPlayedIntro = true;
      }
      feedErrorTextEl.textContent = err.message || 'Unable to load listings.';
      feedErrorEl.hidden = false;
    }
  }

  function showEmptyState() {
    const q = state.searchQuery.trim();
    const hasFilter = state.activeStatus !== 'all' || Boolean(state.activeCategory);

    if (q) {
      emptyStateMsgEl.textContent = `No items found for "${q}".`;
      resetFiltersLabelEl.textContent = hasFilter ? 'Clear filters' : 'Clear search';
    } else if (hasFilter) {
      emptyStateMsgEl.textContent = 'No listings match these filters.';
      resetFiltersLabelEl.textContent = 'Clear filters';
    } else {
      emptyStateMsgEl.textContent = 'Nothing has been reported yet.';
      resetFiltersLabelEl.textContent = 'Refresh';
    }

    emptyStateEl.hidden = false;
    requestAnimationFrame(() => emptyStateEl.classList.add('is-visible'));
    endOfFeedEl.classList.remove('is-visible');
    endOfFeedEl.hidden = true;
  }

  function hideEmptyState() {
    emptyStateEl.classList.remove('is-visible');
    emptyStateEl.hidden = true;
  }

  function renderFilteredExplore({ mode = 'filter' } = {}) {
    const seq = ++state.filterSeq;
    const filtered = state.exploreItems
      .filter((item) => categoryMatches(item.category, state.activeCategory))
      .slice()
      .sort((a, b) => {
        const ta = new Date(a.createdAt || a.date).getTime() || 0;
        const tb = new Date(b.createdAt || b.date).getTime() || 0;
        return state.sortRecent ? tb - ta : ta - tb;
      });

    const paint = () => {
      if (seq !== state.filterSeq) return;

      if (filtered.length === 0) {
        feedEl.innerHTML = '';
        showEmptyState();
        return;
      }

      hideEmptyState();
      feedEl.innerHTML = filtered.map((item, idx) => renderMasonryCard(item, idx, mode)).join('');
      bindMediaEvents(feedEl);

      endOfFeedEl.hidden = false;
      requestAnimationFrame(() => endOfFeedEl.classList.add('is-visible'));
    };

    // Soft exit for currently visible cards when filtering
    const existingCards = feedEl.querySelectorAll('.listing-card');
    if (mode === 'filter' && existingCards.length > 0) {
      const nextIds = new Set(filtered.map((i) => i._id));
      let hasExiting = false;
      existingCards.forEach((card) => {
        if (!nextIds.has(card.dataset.itemId)) {
          card.classList.add('is-exiting');
          hasExiting = true;
        }
      });
      if (hasExiting) {
        setTimeout(paint, 140);
        return;
      }
    }

    paint();
  }

  function applySortWithTransition(nextRecent) {
    if (state.sortRecent === nextRecent) return;
    state.sortRecent = nextRecent;
    updateSortUI();

    feedEl.classList.add('is-sorting');
    setTimeout(() => {
      renderFilteredExplore({ mode: 'none' });
      requestAnimationFrame(() => {
        feedEl.classList.remove('is-sorting');
      });
    }, 100);
  }

  // ---------- Item Details ----------

  async function openItemDetails(itemId) {
    const contentEl = document.getElementById('detail-content');
    contentEl.innerHTML = '<div class="skeleton-block h-64 w-full rounded-DEFAULT"></div>';
    showView('detail');

    try {
      const data = await apiRequest(`/items/${itemId}`);
      const item = data.item;
      const imgUrl = safeImageUrl(item.imageUrl);
      const owner = isOwnerOrAdmin(item);
      const canClaim = state.user && item.type === 'FOUND' && item.status !== 'RESOLVED' && !owner;

      let actionSection = '';
      if (owner) {
        actionSection = `
          <hr class="my-5 border-outline/70" />
          <div class="flex flex-wrap gap-2.5">
            <button type="button" data-action="edit-item" data-id="${escapeHtml(item._id)}" class="anim-state px-5 py-2 rounded-full bg-surface-soft text-ink font-label text-label-md hover:bg-outline/60 active:scale-95">Edit Listing</button>
            ${
              item.status !== 'RESOLVED'
                ? `<button type="button" data-action="resolve-item" data-id="${escapeHtml(item._id)}" class="anim-state px-5 py-2 rounded-full bg-found text-on-found font-label text-label-md hover:opacity-90 active:scale-95">Mark Resolved</button>`
                : ''
            }
            <button type="button" data-action="delete-item" data-id="${escapeHtml(item._id)}" class="anim-state px-5 py-2 rounded-full bg-lost text-on-lost font-label text-label-md hover:opacity-90 active:scale-95">Delete Listing</button>
          </div>
        `;
      } else if (canClaim) {
        actionSection = `
          <hr class="my-5 border-outline/70" />
          <form id="claim-form" data-item-id="${escapeHtml(item._id)}" class="space-y-3">
            <h3 class="font-headline text-headline-sm text-ink">Submit Ownership Claim</h3>
            <label class="block space-y-1.5">
              <span class="font-label text-label-sm text-ink-muted">Proof / Description Message</span>
              <textarea id="claim-message" required rows="3" maxlength="800" placeholder="Describe unique details proving this item belongs to you..." class="field-input anim-state"></textarea>
            </label>
            <button type="submit" class="anim-state px-6 py-2.5 rounded-full bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover active:scale-95">Submit Claim</button>
          </form>
        `;
      } else if (!state.user && item.type === 'FOUND' && item.status !== 'RESOLVED') {
        actionSection = `
          <hr class="my-5 border-outline/70" />
          <p class="font-body text-body-md text-ink-muted mb-3">Log in to submit an ownership claim for this item.</p>
          <button type="button" data-goto="auth" class="anim-state px-5 py-2 rounded-full bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover active:scale-95">Login / Register</button>
        `;
      }

      const detailImgHtml = imgUrl
        ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.title)}" class="listing-card-media-img detail-image mb-4" data-fallback-lost="${item.type === 'LOST' ? '1' : '0'}" data-fallback-icon="${escapeHtml(categoryIcon(item.category))}" />`
        : '';

      contentEl.innerHTML = `
        <div class="flex flex-wrap gap-2 mb-3">
          ${renderStatusBadge(item.type)}
          ${renderStatusBadge(item.status)}
          <span class="inline-flex items-center px-3 py-1 rounded-full bg-surface-soft text-ink font-label text-label-sm">${escapeHtml(item.category)}</span>
        </div>
        <h3 class="font-headline text-headline-lg text-ink mb-3">${escapeHtml(item.title)}</h3>
        ${detailImgHtml ? `<div class="card-media rounded-DEFAULT overflow-hidden">${detailImgHtml}</div>` : ''}
        <p class="font-body text-body-md text-ink mb-4">${escapeHtml(item.description)}</p>
        <div class="grid sm:grid-cols-2 gap-3 font-body text-body-sm text-ink-muted">
          <p><strong class="text-ink">Location:</strong> ${escapeHtml(item.location)}</p>
          <p><strong class="text-ink">Date:</strong> ${escapeHtml(formatDate(item.date))}</p>
          <p><strong class="text-ink">Reported by:</strong> ${escapeHtml(item.reportedBy?.name || 'Unknown')} (${escapeHtml(item.reportedBy?.studentId || '')})</p>
          <p><strong class="text-ink">Contact:</strong> ${escapeHtml(item.reportedBy?.email || 'N/A')}</p>
        </div>
        ${actionSection}
      `;
      bindMediaEvents(contentEl);
    } catch (err) {
      contentEl.innerHTML = '';
      showToast(err.message, 'error');
    }
  }

  // ---------- My Items ----------

  async function loadMyListings() {
    const listEl = document.getElementById('my-listings-list');
    listEl.innerHTML = renderSkeletonCards(4);

    try {
      const data = await apiRequest('/items/my');
      if (!data.items.length) {
        listEl.innerHTML = '<p class="font-body text-body-md text-ink-muted">You have not reported any items yet.</p>';
        return;
      }
      listEl.innerHTML = data.items.map(renderOwnerCard).join('');
      bindMediaEvents(listEl);
    } catch (err) {
      listEl.innerHTML = '';
      showToast(err.message, 'error');
    }
  }

  // ---------- Activity ----------

  function switchActivityTab(tab) {
    state.activityTab = tab;
    const isReceived = tab === 'received';

    document.getElementById('tab-claims-received').classList.toggle('is-active', isReceived);
    document.getElementById('tab-claims-received').setAttribute('aria-selected', isReceived ? 'true' : 'false');
    document.getElementById('tab-my-claims').classList.toggle('is-active', !isReceived);
    document.getElementById('tab-my-claims').setAttribute('aria-selected', !isReceived ? 'true' : 'false');

    document.getElementById('panel-claims-received').hidden = !isReceived;
    document.getElementById('panel-my-claims').hidden = isReceived;
  }

  async function loadActivityView() {
    await Promise.all([loadDashboardStats(), loadClaimsReceived(), loadMyClaims()]);
  }

  async function loadDashboardStats() {
    try {
      const data = await apiRequest('/dashboard');
      const s = data.stats;
      document.getElementById('stat-active-lost').textContent = s.activeLost;
      document.getElementById('stat-active-found').textContent = s.activeFound;
      document.getElementById('stat-resolved').textContent = s.resolved;
      document.getElementById('stat-my-listings').textContent = s.myListings;
      document.getElementById('stat-pending-claims').textContent = s.pendingClaimsReceived;

      const count = s.pendingClaimsReceived || 0;
      notificationsDot.hidden = count === 0;
      notificationsSummary.textContent =
        count > 0
          ? `You have ${count} pending claim${count === 1 ? '' : 's'} waiting for review.`
          : 'No pending claims right now.';
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadClaimsReceived() {
    const listEl = document.getElementById('claims-received-list');
    listEl.innerHTML = '<div class="skeleton-block h-36 rounded-lg"></div>';

    try {
      const data = await apiRequest('/claims/received');
      if (!data.claims.length) {
        listEl.innerHTML = '<p class="font-body text-body-md text-ink-muted">No claims received on your listings yet.</p>';
        return;
      }

      listEl.innerHTML = data.claims
        .map((claim) => {
          const item = claim.item;
          const claimant = claim.claimant;
          const canReview = claim.status === 'PENDING' && item && item.status !== 'RESOLVED';

          return `
            <article class="surface-card p-5 space-y-2.5">
              <div class="flex flex-wrap gap-2">
                ${renderStatusBadge(claim.status)}
                ${item ? renderStatusBadge(item.status) : ''}
              </div>
              <h3 class="font-title text-title-md text-ink">${escapeHtml(item ? item.title : 'Unknown Item')}</h3>
              <p class="font-body text-body-sm text-ink-muted">
                <strong class="text-ink">Claimant:</strong> ${escapeHtml(claimant?.name || 'Unknown')} (${escapeHtml(claimant?.studentId || '')}) &middot; ${escapeHtml(claimant?.email || '')}
              </p>
              <p class="font-body text-body-md text-ink">${escapeHtml(claim.message)}</p>
              <p class="font-body text-body-sm text-ink-subtle tabular-nums">${escapeHtml(formatDate(claim.createdAt))}</p>
              <div class="flex flex-wrap gap-2 pt-1">
                ${item ? `<button type="button" data-action="view-item" data-id="${escapeHtml(item._id)}" class="anim-state px-4 py-1.5 rounded-full bg-surface-soft text-ink font-label text-label-sm hover:bg-outline/60 active:scale-95">View Item</button>` : ''}
                ${
                  canReview
                    ? `
                      <button type="button" data-action="approve-claim" data-id="${escapeHtml(claim._id)}" class="anim-state px-4 py-1.5 rounded-full bg-found text-on-found font-label text-label-sm hover:opacity-90 active:scale-95">Approve</button>
                      <button type="button" data-action="reject-claim" data-id="${escapeHtml(claim._id)}" class="anim-state px-4 py-1.5 rounded-full bg-lost text-on-lost font-label text-label-sm hover:opacity-90 active:scale-95">Reject</button>
                    `
                    : ''
                }
              </div>
            </article>
          `;
        })
        .join('');
    } catch (err) {
      listEl.innerHTML = '';
      showToast(err.message, 'error');
    }
  }

  async function loadMyClaims() {
    const listEl = document.getElementById('my-claims-list');
    listEl.innerHTML = '<div class="skeleton-block h-36 rounded-lg"></div>';

    try {
      const data = await apiRequest('/claims/my');
      if (!data.claims.length) {
        listEl.innerHTML = '<p class="font-body text-body-md text-ink-muted">You have not submitted any claims yet.</p>';
        return;
      }

      listEl.innerHTML = data.claims
        .map((claim) => {
          const item = claim.item;
          return `
            <article class="surface-card p-5 space-y-2.5">
              <div class="flex flex-wrap gap-2">
                ${renderStatusBadge(claim.status)}
                ${item ? renderStatusBadge(item.status) : ''}
              </div>
              <h3 class="font-title text-title-md text-ink">${escapeHtml(item ? item.title : 'Deleted Item')}</h3>
              <p class="font-body text-body-md text-ink">${escapeHtml(claim.message)}</p>
              <p class="font-body text-body-sm text-ink-subtle tabular-nums">${escapeHtml(formatDate(claim.createdAt))}</p>
              ${item ? `<button type="button" data-action="view-item" data-id="${escapeHtml(item._id)}" class="anim-state px-4 py-1.5 rounded-full bg-surface-soft text-ink font-label text-label-sm hover:bg-outline/60 active:scale-95">View Item</button>` : ''}
            </article>
          `;
        })
        .join('');
    } catch (err) {
      listEl.innerHTML = '';
      showToast(err.message, 'error');
    }
  }

  // ---------- Event Wiring ----------

  // Global click handler for navigation, modal triggers, and outside clicks
  document.addEventListener('click', (e) => {
    const navLink = e.target.closest('[data-nav]');
    if (navLink) {
      e.preventDefault();
      showView(navLink.dataset.nav);
      return;
    }

    const gotoBtn = e.target.closest('[data-goto]');
    if (gotoBtn) {
      e.preventDefault();
      showView(gotoBtn.dataset.goto);
      return;
    }

    const openReport = e.target.closest('[data-open-report]');
    if (openReport) {
      e.preventDefault();
      resetItemForm();
      openReportModal(openReport);
      return;
    }

    // Close transient popovers on outside click
    if (!e.target.closest('#account-dropdown') && !e.target.closest('#account-menu-btn')) {
      setPopoverState(accountDropdown, accountMenuBtn, false);
    }
    if (!e.target.closest('#notifications-popover') && !e.target.closest('#notifications-btn')) {
      setPopoverState(notificationsPopover, notificationsBtn, false);
    }
    if (!e.target.closest('#sort-control')) {
      setPopoverState(sortMenuEl, sortToggleBtn, false);
    }
    if (
      state.searchExpanded &&
      !e.target.closest('#header-search') &&
      !e.target.closest('.status-chip') &&
      !e.target.closest('.category-chip') &&
      !e.target.closest('.listing-card')
    ) {
      closeHeaderSearch({ restoreFocus: false });
    }
  });

  // Escape key closes modal, popovers, and search predictably
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!reportModalEl.hidden) {
      closeReportModal();
      return;
    }
    if (state.searchExpanded) {
      closeHeaderSearch({ restoreFocus: true });
      return;
    }
    closeAllPopovers();
  });

  // Report modal triggers
  headerReportBtn.addEventListener('click', () => {
    resetItemForm();
    openReportModal(headerReportBtn);
  });
  reportModalCloseBtn.addEventListener('click', closeReportModal);
  document.getElementById('item-cancel-edit-btn').addEventListener('click', closeReportModal);
  reportModalEl.addEventListener('click', (e) => {
    if (e.target === reportModalEl) closeReportModal();
  });

  // Account menu toggle
  accountMenuBtn.addEventListener('click', () => {
    const next = !accountDropdown.classList.contains('is-open');
    closeAllPopovers({ except: 'account' });
    setPopoverState(accountDropdown, accountMenuBtn, next);
  });

  // Notifications button swing + popover
  notificationsBtn.addEventListener('click', () => {
    notificationsBtn.classList.remove('is-ringing');
    void notificationsBtn.offsetWidth;
    notificationsBtn.classList.add('is-ringing');

    const next = !notificationsPopover.classList.contains('is-open');
    closeAllPopovers({ except: 'notifications' });
    setPopoverState(notificationsPopover, notificationsBtn, next);
  });

  notificationsActionBtn.addEventListener('click', () => {
    closeAllPopovers();
    if (!state.user) {
      showView('auth');
      return;
    }
    switchActivityTab('received');
    showView('activity');
  });

  // Search button-to-field morph wiring
  let searchTimer = null;
  searchToggleBtn.addEventListener('click', () => {
    if (!state.searchExpanded) {
      openHeaderSearch();
    } else {
      searchInputEl.focus();
    }
  });

  searchCloseBtn.addEventListener('click', () => {
    closeHeaderSearch({ restoreFocus: true });
  });

  searchInputEl.addEventListener('input', () => {
    state.searchQuery = searchInputEl.value;
    syncClearButtonVisibility();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadExploreListings(), 150);
  });

  searchClearBtn.addEventListener('click', () => {
    searchInputEl.value = '';
    state.searchQuery = '';
    syncClearButtonVisibility();
    loadExploreListings();
    searchInputEl.focus();
  });

  // Status filter chips
  statusButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.filterStatus;
      state.activeStatus = next;
      statusButtons.forEach((b) => styleChip(b, b === btn, b === btn));
      loadExploreListings();
    });
  });

  // Category filter chips
  categoryButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.filterCategory;
      const selecting = state.activeCategory !== cat;
      state.activeCategory = selecting ? cat : null;
      categoryButtons.forEach((b) => {
        const isSelected = b.dataset.filterCategory === state.activeCategory;
        styleChip(b, isSelected, isSelected && b === btn);
      });
      renderFilteredExplore({ mode: 'filter' });
    });
  });

  // Reset filters / clear search
  resetFiltersBtn.addEventListener('click', () => {
    const q = state.searchQuery.trim();
    const hasFilter = state.activeStatus !== 'all' || Boolean(state.activeCategory);

    if (q && !hasFilter) {
      state.searchQuery = '';
      searchInputEl.value = '';
      syncClearButtonVisibility();
    } else {
      state.activeStatus = 'all';
      state.activeCategory = null;
      state.searchQuery = '';
      searchInputEl.value = '';
      syncClearButtonVisibility();
      statusButtons.forEach((b) => styleChip(b, b.dataset.filterStatus === 'all'));
      categoryButtons.forEach((b) => styleChip(b, false));
    }
    loadExploreListings();
  });

  feedRetryBtn.addEventListener('click', loadExploreListings);

  // Sort dropdown toggle & selection
  sortToggleBtn.addEventListener('click', () => {
    const next = !sortMenuEl.classList.contains('is-open');
    closeAllPopovers({ except: 'sort' });
    setPopoverState(sortMenuEl, sortToggleBtn, next);
  });

  sortMenuEl.querySelectorAll('.sort-option').forEach((opt) => {
    opt.addEventListener('click', () => {
      const wantRecent = opt.dataset.sort === 'recent';
      setPopoverState(sortMenuEl, sortToggleBtn, false);
      applySortWithTransition(wantRecent);
    });
  });

  // Dynamic card / bookmark / detail / claim actions
  document.body.addEventListener('click', async (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;

    const { action, id } = actionEl.dataset;

    if (action === 'bookmark') {
      e.preventDefault();
      e.stopPropagation();
      const icon = actionEl.querySelector('.material-symbols-outlined');
      const isSaved = state.savedIds.has(id);

      actionEl.classList.remove('is-saving', 'is-unsaving');
      void actionEl.offsetWidth;

      if (isSaved) {
        state.savedIds.delete(id);
        actionEl.setAttribute('aria-pressed', 'false');
        actionEl.setAttribute('aria-label', 'Save listing');
        actionEl.classList.remove('bg-primary', 'text-on-primary');
        actionEl.classList.add('bg-surface', 'text-ink', 'is-unsaving');
        if (icon) {
          icon.classList.remove('icon-filled');
          icon.classList.add('icon-outlined');
        }
        setTimeout(() => actionEl.classList.remove('is-unsaving'), 190);
      } else {
        state.savedIds.add(id);
        actionEl.setAttribute('aria-pressed', 'true');
        actionEl.setAttribute('aria-label', 'Remove saved listing');
        actionEl.classList.remove('bg-surface', 'text-ink');
        actionEl.classList.add('bg-primary', 'text-on-primary', 'is-saving');
        if (icon) {
          icon.classList.remove('icon-outlined');
          icon.classList.add('icon-filled');
        }
        setTimeout(() => actionEl.classList.remove('is-saving'), 440);
      }
      persistBookmarks();
      return;
    }

    if (action === 'view-item') {
      e.preventDefault();
      await openItemDetails(id);
      return;
    }

    try {
      if (action === 'edit-item') {
        await startEditItem(id, actionEl);
      } else if (action === 'resolve-item') {
        if (!window.confirm('Mark this item as RESOLVED?')) return;
        await apiRequest(`/items/${id}/resolve`, { method: 'PATCH' });
        if (state.currentView === 'detail') {
          await openItemDetails(id);
        } else {
          await loadMyListings();
        }
        refreshNotificationDot();
        showToast('Item marked as resolved.', 'success');
      } else if (action === 'delete-item') {
        if (!window.confirm('Delete this listing permanently?')) return;
        await apiRequest(`/items/${id}`, { method: 'DELETE' });
        showView('my-items');
        refreshNotificationDot();
        showToast('Item deleted successfully.', 'success');
      } else if (action === 'approve-claim') {
        if (!window.confirm('Approve this claim? The item will be marked as RESOLVED.')) return;
        await apiRequest(`/claims/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'APPROVED' })
        });
        await loadActivityView();
        showToast('Claim approved and item resolved.', 'success');
      } else if (action === 'reject-claim') {
        await apiRequest(`/claims/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'REJECTED' })
        });
        await loadActivityView();
        showToast('Claim rejected.', 'info');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Back button in Item Details
  document.getElementById('detail-back-btn').addEventListener('click', () => {
    showView(state.previousView || 'explore');
  });

  // Auth tabs & forms
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  tabLogin.addEventListener('click', () => {
    tabLogin.classList.add('is-active');
    tabRegister.classList.remove('is-active');
    loginForm.hidden = false;
    registerForm.hidden = true;
  });

  tabRegister.addEventListener('click', () => {
    tabRegister.classList.add('is-active');
    tabLogin.classList.remove('is-active');
    registerForm.hidden = false;
    loginForm.hidden = true;
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('login-email').value.trim(),
          password: document.getElementById('login-password').value
        })
      });
      saveSession(data.token, data.user);
      loginForm.reset();
      refreshNotificationDot();
      showView('explore');
      showToast('Logged in successfully.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('register-name').value.trim(),
          email: document.getElementById('register-email').value.trim(),
          studentId: document.getElementById('register-student-id').value.trim(),
          password: document.getElementById('register-password').value
        })
      });
      saveSession(data.token, data.user);
      registerForm.reset();
      refreshNotificationDot();
      showView('explore');
      showToast('Account created successfully.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('logout-btn').addEventListener('click', () => handleLogout(true));

  // Report / Edit item form submit
  document.getElementById('item-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('item-id').value;
    const submitBtn = document.getElementById('item-submit-btn');
    const prevText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-icon material-symbols-outlined text-[16px]" aria-hidden="true">progress_activity</span><span>Saving...</span>';

    const payload = {
      type: document.getElementById('item-type').value,
      title: document.getElementById('item-title').value.trim(),
      category: document.getElementById('item-category').value,
      location: document.getElementById('item-location').value.trim(),
      date: document.getElementById('item-date').value,
      imageUrl: document.getElementById('item-image-url').value.trim(),
      description: document.getElementById('item-description').value.trim()
    };

    try {
      if (editId) {
        await apiRequest(`/items/${editId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        await apiRequest('/items', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }
      resetItemForm();
      closeReportModal();
      showView('my-items');
      showToast(editId ? 'Listing updated successfully.' : 'Item reported successfully.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = prevText;
    }
  });

  // Claim form inside Item Details
  document.getElementById('detail-content').addEventListener('submit', async (e) => {
    if (e.target.id !== 'claim-form') return;
    e.preventDefault();
    const itemId = e.target.dataset.itemId;
    const message = document.getElementById('claim-message').value.trim();

    try {
      await apiRequest('/claims', {
        method: 'POST',
        body: JSON.stringify({ itemId, message })
      });
      e.target.reset();
      showToast('Claim submitted successfully.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Activity sub-tabs & refresh
  document.getElementById('tab-claims-received').addEventListener('click', () => switchActivityTab('received'));
  document.getElementById('tab-my-claims').addEventListener('click', () => switchActivityTab('my'));
  document.getElementById('refresh-activity-btn').addEventListener('click', loadActivityView);

  // Initialize
  document.getElementById('item-date').value = toInputDate(new Date().toISOString());
  updateSortUI();
  restoreSession();
})();
