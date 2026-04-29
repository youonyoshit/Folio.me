// Pages that require login
const AUTH_REQUIRED = ['profile', 'dashboard', 'upload'];
// Pages only for admins
const ADMIN_ONLY    = ['admin'];

async function goPage(hash) {
    const contentArea = document.getElementById('content-area');
    if (!contentArea) return;

    // Support sub-routes: #teacher/approved → pageId='teacher', subRoute='approved'
    const raw = hash.replace('#', '') || 'home';
    const slashIdx = raw.indexOf('/');
    const pageId   = slashIdx === -1 ? raw : raw.slice(0, slashIdx);
    const subRoute = slashIdx === -1 ? null : raw.slice(slashIdx + 1);

    // Auth guard
    if (AUTH_REQUIRED.includes(pageId) && !AUTH.isLoggedIn()) {
        window.location.hash = '#auth';
        return;
    }
    if (ADMIN_ONLY.includes(pageId) && !AUTH.isAdmin()) {
        window.location.hash = '#home';
        return;
    }
    // Redirect logged-in users away from auth page
    if (pageId === 'auth' && AUTH.isLoggedIn()) {
        window.location.hash = '#home';
        return;
    }

    // If same page already loaded, just handle sub-route switch
    if (contentArea.dataset.page === pageId && subRoute) {
        if (pageId === 'teacher') {
            const tabMap = { pending:'tt-pending', approved:'tt-approved', rejected:'tt-rejected', students:'tt-students', stats:'tt-stats', verify:'tt-verify' };
            const tabId = tabMap[subRoute];
            if (tabId) {
                const navItem = document.querySelector(`.dash-nav-item[data-stab="${tabId}"]`);
                if (navItem) setTeacherTab(navItem, tabId);
            }
        }
        return;
    }

    try {
        const response = await fetch(`pages/${pageId}.html`);
        if (!response.ok) throw new Error(`Не найден файл: pages/${pageId}.html`);

        const html = await response.text();
        contentArea.innerHTML = html;
        contentArea.dataset.page = pageId;

        // Run page-specific initializer
        if (pageId === 'admin')     initAdminPage();
        if (pageId === 'auth')      initAuthPage();
        if (pageId === 'home')      initHomePage();
        if (pageId === 'dashboard') initDashboardPage();
        if (pageId === 'profile')   initProfilePage();
        if (pageId === 'upload')    initUploadPage();
        if (pageId === 'teacher')   initTeacherPage(subRoute);
        if (pageId === 'settings')  initSettingsPage();
        if (pageId === 'work')      initWorkPage(subRoute);

        updateActiveTab(pageId);
        contentArea.querySelectorAll('.page').forEach(p => p.classList.add('on'));

        generateAvatars();

        colorizeBadges();
        initSettingsToggles();
        applyGlobalStates();

    } catch (err) {
        console.error("Ошибка загрузки:", err);
        contentArea.innerHTML = `<div style="padding:40px;text-align:center;"><h2 style="color:var(--danger)">Ошибка</h2><p>${err.message}</p></div>`;
    }
}

// ── HOME PAGE ─────────────────────────────────────────────────────────────────

function initHomePage() {
    renderHomeStats();
    renderHomeSidebar();
    renderWorksGrid('all');
}

function renderHomeStats() {
    const el = document.getElementById('hero-stats');
    if (!el) return;
    const stats = DATA.getStats();
    el.innerHTML = `
        <div class="stat"><div class="n">${stats.total}</div><div class="l">Публикаций</div></div>
        <div class="stat"><div class="n">${stats.authors}</div><div class="l">Авторов</div></div>
        <div class="stat"><div class="n">${stats.totalViews.toLocaleString('ru')}</div><div class="l">Просмотров</div></div>`;
}

function renderHomeSidebar() {
    const el = document.getElementById('home-sidebar');
    if (!el) return;
    const stats = DATA.getStats();
    const cats  = DATA.CATS;
    const catItems = Object.entries(stats.byCategory)
        .sort((a, b) => b[1] - a[1])
        .map(([key, count]) => {
            const cat = cats[key] || { label: key, icon: '📁' };
            return `<div class="sidebar-item" style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-radius:var(--radius);cursor:pointer;font-size:13px;color:var(--ink2)" onclick="setChip(null,'${key}')">
                <span>${cat.icon} ${cat.label}</span>
                <span style="font-size:12px;font-weight:700;color:var(--accent)">${count}</span>
            </div>`;
        }).join('');
    el.innerHTML = `
        <div class="sidebar-widget">
            <div class="sw-title">Категории</div>
            ${catItems || '<div style="color:var(--ink3);font-size:13px;padding:8px 0">Нет данных</div>'}
        </div>`;
}

function renderWorksGrid(category) {
    const el = document.getElementById('works-grid');
    if (!el) return;
    let works = DATA.getPublishedWorks();
    if (category && category !== 'all') {
        works = works.filter(w => w.category === category);
    }
    if (!works.length) {
        el.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:60px 20px;color:var(--ink3)"><div style="font-size:40px;margin-bottom:12px">📭</div><div style="font-size:16px;font-weight:600;margin-bottom:6px">Работ пока нет</div><div style="font-size:13px">Стань первым — загрузи свою работу!</div></div>';
        return;
    }
    el.innerHTML = works.map(createWorkCard).join('');
    applyGlobalStates();
    generateAvatars();
}

function createWorkCard(work) {
    const cat = DATA.CATS[work.category] || { label: work.category, cls: 'ct', icon: '📁' };
    const showUni = localStorage.getItem('show-uni') !== 'false';
    const ratingHtml = work.rating
        ? `<span style="color:#f59e0b;font-size:12px">★ ${work.rating}</span>`
        : '';
    return `<div class="pcard" onclick="window.location.hash='#work/${work.id}'" style="cursor:pointer">
        <div class="pcard-top">
            <span class="cbadge ${cat.cls}">${cat.icon} ${cat.label}</span>
            ${work.targetUniversity && showUni ? `<span class="uni-pill">🎓 ${work.targetUniversity}</span>` : ''}
        </div>
        <div class="pcard-title">${work.title}</div>
        <div class="pcard-desc">${work.description}</div>
        <div class="pcard-foot">
            <div style="display:flex;align-items:center;gap:6px">
                <div class="user-avatar ava" data-name="${work.authorName}" data-uid="${work.userId}" style="width:24px;height:24px;font-size:9px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:700;flex-shrink:0"></div>
                <span style="font-size:12px;color:var(--ink2)">${work.authorName}</span>
            </div>
            <div style="display:flex;gap:10px;align-items:center">
                ${ratingHtml}
                <span style="font-size:12px;color:var(--ink3)">👁 ${work.views || 0}</span>
            </div>
        </div>
    </div>`;
}

// ── CHIP FILTER ──
function setChip(element, category) {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('on'));
    if (element) {
        element.classList.add('on');
    } else {
        // Activate matching chip if no element passed (e.g. from sidebar)
        const chip = document.querySelector(`.chip[onclick*="'${category}'"]`);
        if (chip) chip.classList.add('on');
    }
    renderWorksGrid(category || 'all');
}

// ── DASHBOARD PAGE ────────────────────────────────────────────────────────────

function initDashboardPage() {
    // SPA tab switching
    document.querySelectorAll('.dash-nav-item[data-tab]').forEach(item => {
        item.addEventListener('click', () => {
            const tabId = item.getAttribute('data-tab');
            document.querySelectorAll('.dash-nav-item').forEach(n => n.classList.remove('on'));
            item.classList.add('on');
            document.querySelectorAll('.dash-main > div[id]').forEach(panel => {
                panel.style.display = panel.id === tabId ? '' : 'none';
            });
            if (tabId === 'dash-overview') renderDashOverview();
            if (tabId === 'dash-works')   renderDashWorks();
            if (tabId === 'dash-drafts')  renderDashDrafts();
            if (tabId === 'dash-achieve') renderDashAchieve();
            if (tabId === 'dash-docs')    renderDashDocs();
        });
    });
    renderDashOverview();
}

function renderDashOverview() {
    const session = AUTH.getSession();
    if (!session) return;

    const greetEl = document.getElementById('dash-greeting');
    const dateEl  = document.getElementById('dash-date');
    if (greetEl) {
        const h = new Date().getHours();
        const g = h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
        greetEl.innerText = `${g}, ${session.name.split(' ')[0]}!`;
    }
    if (dateEl) {
        dateEl.innerText = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    }

    const metricsEl = document.getElementById('dash-metrics');
    if (metricsEl) {
        const works     = DATA.getWorksByUser(session.id);
        const published = works.filter(w => w.status === 'published');
        const pending   = works.filter(w => w.status === 'pending');
        const drafts    = works.filter(w => w.status === 'draft');
        const views     = published.reduce((s, w) => s + (w.views || 0), 0);
        metricsEl.innerHTML = `
            <div class="metric"><div class="metric-label">Опубликовано</div><div class="metric-val">${published.length}</div><div class="metric-sub">работ</div></div>
            <div class="metric"><div class="metric-label">На проверке</div><div class="metric-val">${pending.length}</div><div class="metric-sub">ожидают</div></div>
            <div class="metric"><div class="metric-label">Черновиков</div><div class="metric-val">${drafts.length}</div><div class="metric-sub">не отправлено</div></div>
            <div class="metric"><div class="metric-label">Просмотров</div><div class="metric-val">${views}</div><div class="metric-sub">всего</div></div>`;
    }

    const recentEl = document.getElementById('dash-recent');
    if (recentEl) {
        const works = DATA.getWorksByUser(session.id).slice(0, 5);
        recentEl.innerHTML = works.length
            ? works.map(createDraftItem).join('')
            : '<div style="color:var(--ink3);font-size:14px;padding:20px 0">Работ пока нет. <a href="#upload" style="color:var(--accent)">Загрузи первую!</a></div>';
    }
}

function renderDashWorks() {
    const session = AUTH.getSession();
    const el = document.getElementById('dash-works-list');
    if (!el || !session) return;
    const works = DATA.getWorksByUser(session.id).filter(w => w.status === 'published');
    el.innerHTML = works.length
        ? works.map(createDraftItem).join('')
        : '<div style="color:var(--ink3);font-size:14px;padding:20px 0">Опубликованных работ нет.</div>';
}

function renderDashDrafts() {
    const session = AUTH.getSession();
    const el = document.getElementById('dash-drafts-list');
    if (!el || !session) return;
    const works = DATA.getWorksByUser(session.id).filter(w => w.status === 'draft' || w.status === 'pending');
    el.innerHTML = works.length
        ? works.map(createDraftItem).join('')
        : '<div style="color:var(--ink3);font-size:14px;padding:20px 0">Нет черновиков или работ на проверке.</div>';
}

function renderDashAchieve() {
    const session = AUTH.getSession();
    const el = document.getElementById('dash-achieve-list');
    if (!el || !session) return;
    const profile = DATA.getProfile(session.id);
    const items   = profile.achievements || [];
    el.innerHTML = items.length
        ? items.map((a, i) => `
            <div class="draft-item" style="display:flex;align-items:center;justify-content:space-between;gap:12px">
                <div style="display:flex;align-items:center;gap:12px">
                    <span style="font-size:28px">${a.icon || '🏅'}</span>
                    <div>
                        <div style="font-size:14px;font-weight:600">${a.title}</div>
                        <div style="font-size:12px;color:var(--ink3)">${a.year}${a.verified ? ' · <span style="color:#16a34a">✓ Подтверждено</span>' : ''}</div>
                    </div>
                </div>
                <button class="btn-xs" style="color:var(--danger);border-color:rgba(220,38,38,.3)" onclick="removeDashAchieve(${i})">✕</button>
            </div>`).join('')
        : '<div style="color:var(--ink3);font-size:14px;padding:20px 0">Достижений пока нет.</div>';
}

function renderDashDocs() {
    const session = AUTH.getSession();
    const el = document.getElementById('dash-docs-list');
    if (!el || !session) return;
    const profile = DATA.getProfile(session.id);
    const docs    = profile.documents || [];
    el.innerHTML = docs.length
        ? docs.map((d, i) => `
            <div class="draft-item" style="display:flex;align-items:center;justify-content:space-between;gap:12px">
                <div style="display:flex;align-items:center;gap:12px">
                    <span style="font-size:28px">${d.icon || '📄'}</span>
                    <div>
                        <div style="font-size:14px;font-weight:600">${d.name}</div>
                        <div style="font-size:12px;color:var(--ink3)">${d.type} · ${d.size}</div>
                    </div>
                </div>
                <button class="btn-xs" style="color:var(--danger);border-color:rgba(220,38,38,.3)" onclick="removeDashDoc(${i})">✕</button>
            </div>`).join('')
        : '<div style="color:var(--ink3);font-size:14px;padding:20px 0">Документов нет. <a href="#upload" style="color:var(--accent)">Загрузи первый!</a></div>';
}

function createDraftItem(work) {
    const cat = DATA.CATS[work.category] || { label: work.category, cls: 'ct', icon: '📁' };
    const statusMap = {
        published: { cls: 'st-pub',      label: '✓ Опубликовано' },
        pending:   { cls: 'st-review',   label: '⏳ На проверке' },
        draft:     { cls: 'st-draft',    label: '✏️ Черновик' },
        rejected:  { cls: 'st-rejected', label: '✗ Отклонено' }
    };
    const st = statusMap[work.status] || statusMap.draft;
    return `<div class="draft-item">
        <div class="draft-info">
            <div class="draft-title">${work.title}</div>
            <div class="draft-meta" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:4px">
                <span class="cbadge ${cat.cls}">${cat.icon} ${cat.label}</span>
                <span style="color:var(--ink3);font-size:12px">${work.year}</span>
                ${work.targetUniversity ? `<span class="uni-pill">🎓 ${work.targetUniversity}</span>` : ''}
            </div>
        </div>
        <div class="draft-actions">
            <span class="draft-status ${st.cls}">${st.label}</span>
            ${work.status === 'draft' ? `<button class="btn-xs" onclick="submitDraftWork(${work.id})">Отправить</button>` : ''}
            <button class="btn-xs" style="color:var(--danger);border-color:rgba(220,38,38,.3)" onclick="deleteDashWork(${work.id})">Удалить</button>
        </div>
    </div>`;
}

function submitDraftWork(id) {
    DATA.updateWork(id, { status: 'pending' });
    renderDashDrafts();
    renderDashOverview();
    showToast('Работа отправлена на проверку');
}

function deleteDashWork(id) {
    if (!confirm('Удалить работу? Это действие необратимо.')) return;
    DATA.deleteWork(id);
    renderDashOverview();
    renderDashWorks();
    renderDashDrafts();
    showToast('Работа удалена');
}

function addAchievement() {
    const title = prompt('Название достижения:');
    if (!title) return;
    const year = prompt('Год:', new Date().getFullYear().toString()) || String(new Date().getFullYear());
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.achievements = profile.achievements || [];
    profile.achievements.push({ title, year, verified: false, icon: '🏅' });
    DATA.saveProfile(profile);
    renderDashAchieve();
    showToast('Достижение добавлено');
}

function removeDashAchieve(index) {
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.achievements.splice(index, 1);
    DATA.saveProfile(profile);
    renderDashAchieve();
    showToast('Достижение удалено');
}

function removeDashDoc(index) {
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.documents.splice(index, 1);
    DATA.saveProfile(profile);
    renderDashDocs();
    showToast('Документ удалён');
}

// ── SOCIAL PLATFORMS ──────────────────────────────────────────────────────────

const SOCIAL = {
    github:    { label: 'GitHub',      icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>', color: '#24292e' },
    telegram:  { label: 'Telegram',    icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.12L7.17 13.816l-2.96-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.978.743z"/></svg>', color: '#0088cc' },
    vk:        { label: 'ВКонтакте',   icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.684 0H8.316C1.592 0 0 1.592 0 8.316v7.368C0 22.408 1.592 24 8.316 24h7.368C22.408 24 24 22.408 24 15.684V8.316C24 1.592 22.391 0 15.684 0zm3.692 17.123h-1.744c-.66 0-.864-.525-2.05-1.727-1.033-1-1.49-1.135-1.744-1.135-.356 0-.458.102-.458.593v1.575c0 .424-.135.678-1.253.678-1.846 0-3.896-1.118-5.335-3.202C5.59 11.492 5 9.038 5 8.56c0-.254.102-.491.593-.491h1.744c.44 0 .61.203.779.677.863 2.49 2.303 4.675 2.896 4.675.22 0 .322-.102.322-.66V9.93c-.068-1.186-.695-1.287-.695-1.71 0-.203.17-.407.44-.407h2.743c.372 0 .508.203.508.643v3.473c0 .372.17.508.271.508.22 0 .407-.136.813-.542 1.27-1.422 2.168-3.607 2.168-3.607.119-.254.322-.491.763-.491h1.744c.525 0 .643.27.525.643-.22 1.017-2.354 4.031-2.354 4.031-.186.305-.254.44 0 .78.186.254.796.78 1.202 1.253.745.847 1.32 1.558 1.473 2.05.17.491-.085.745-.576.745z"/></svg>', color: '#0077ff' },
    instagram: { label: 'Instagram',   icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg>', color: '#e1306c' },
    linkedin:  { label: 'LinkedIn',    icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>', color: '#0a66c2' },
    youtube:   { label: 'YouTube',     icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.495 6.205a3.007 3.007 0 0 0-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 0 0 .527 6.205a31.247 31.247 0 0 0-.522 5.805 31.247 31.247 0 0 0 .522 5.783 3.007 3.007 0 0 0 2.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 0 0 2.088-2.088 31.247 31.247 0 0 0 .5-5.783 31.247 31.247 0 0 0-.5-5.805zM9.609 15.601V8.408l6.264 3.602z"/></svg>', color: '#ff0000' },
    behance:   { label: 'Behance',     icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.938 4.503c.702 0 1.34.06 1.92.188.577.13 1.07.33 1.485.61.41.28.733.65.96 1.12.225.47.34 1.05.34 1.73 0 .74-.17 1.36-.507 1.86-.338.5-.837.9-1.502 1.22.906.26 1.576.72 2.022 1.37.448.66.665 1.45.665 2.36 0 .75-.13 1.39-.41 1.93-.28.55-.67 1-1.16 1.35-.48.348-1.05.6-1.69.767-.65.165-1.32.254-2.02.254H0V4.51h6.938zm-.34 5.64c.585 0 1.05-.14 1.406-.42.356-.28.53-.71.53-1.28 0-.32-.058-.59-.172-.8-.116-.22-.27-.4-.47-.53-.2-.14-.43-.23-.685-.28-.26-.05-.53-.08-.81-.08H3.19v3.38h3.41zm.17 5.86c.31 0 .6-.03.87-.09.27-.06.51-.16.71-.3.2-.14.36-.33.48-.56.12-.24.17-.54.17-.9 0-.72-.2-1.23-.6-1.55-.4-.31-.93-.47-1.59-.47H3.19v3.87h3.58zm8.782-7.21c-.89 0-1.57.25-2.05.73-.48.49-.75 1.16-.81 2.01h5.56c-.06-.87-.33-1.54-.8-2.01-.48-.48-1.12-.73-1.9-.73zm.17 8.27c.78 0 1.42-.2 1.92-.6.5-.4.82-1 .96-1.8h2.36c-.24 1.35-.79 2.37-1.67 3.07-.87.7-1.97 1.05-3.28 1.05-.9 0-1.71-.15-2.43-.46-.71-.31-1.32-.75-1.8-1.32-.49-.57-.86-1.25-1.11-2.04-.25-.79-.38-1.66-.38-2.6 0-.9.13-1.75.39-2.53.26-.78.63-1.46 1.12-2.04.49-.58 1.1-1.03 1.8-1.36.7-.33 1.5-.49 2.39-.49.98 0 1.83.19 2.56.57.73.38 1.34.89 1.81 1.53.48.64.83 1.38 1.04 2.22.22.84.3 1.72.26 2.64h-7.96c.04.95.29 1.68.76 2.2.47.52 1.14.76 1.97.76zm4.8-12.8h-5.6v1.42h5.6V4.27z"/></svg>', color: '#1769ff' },
    website:   { label: 'Сайт',        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>', color: '#6b7280' },
};

// ── PROFILE PAGE ──────────────────────────────────────────────────────────────

function initProfilePage() {
    const session = AUTH.getSession();
    if (!session) return;

    const profile  = DATA.getProfile(session.id);
    const allWorks = DATA.getWorksByUser(session.id);
    const pubWorks = allWorks.filter(w => w.status === 'published');

    // Avatar
    const avaEl = document.getElementById('profile-ava');
    if (avaEl) applyAvatar(avaEl, session.id, session.name);

    // Meta
    const metaEl = document.getElementById('profile-meta');
    if (metaEl) {
        const links = profile.links || [];
        const linkPills = links.map(l => {
            const s = SOCIAL[l.platform] || SOCIAL.website;
            return `<a href="${l.url}" target="_blank" rel="noopener" class="social-pill" style="--sc:${s.color}" title="${s.label}">${s.icon}<span>${l.label || s.label}</span></a>`;
        }).join('');
        metaEl.innerHTML = `
            <div class="profile-name">${session.name}</div>
            <div class="profile-role">${[profile.grade, profile.specialization].filter(Boolean).join(' · ') || '<span style="color:var(--ink3)">Профиль не заполнен</span>'}</div>
            <div class="profile-location">
                ${profile.city             ? `<span>📍 ${profile.city}</span>` : ''}
                ${profile.targetUniversity ? `<span class="uni-pill">🎓 ${profile.targetUniversity}</span>` : ''}
            </div>
            ${links.length ? `<div class="social-links">${linkPills}</div>` : ''}`;
    }

    // Actions
    const actEl = document.getElementById('profile-actions');
    if (actEl) {
        actEl.innerHTML = `<a href="#settings" class="btn-sm btn-ghost">⚙️ Настройки профиля</a>`;
    }

    // Works tab — all works with delete button
    const worksEl = document.getElementById('pt-works');
    if (worksEl) {
        worksEl.innerHTML = allWorks.length
            ? `<div style="display:flex;flex-direction:column;gap:10px">${allWorks.map(createProfileWorkItem).join('')}</div>`
            : `<div class="pt-empty"><div class="pt-empty-icon">📄</div><span>Работ пока нет</span><a href="#upload">Загрузить первую!</a></div>`;
    }

    // Achievements tab
    const achEl = document.getElementById('pt-achieve');
    if (achEl) {
        const items = profile.achievements || [];
        const verBadge = s => ({ verified: '<span class="verif-badge verified">✓ Подтверждено</span>', pending: '<span class="verif-badge pending">⏳ На проверке</span>', rejected: '<span class="verif-badge rejected">✕ Отклонено</span>' }[s] || '');
        const cardCls  = s => ({ verified: 'is-verified', pending: 'is-pending', rejected: 'is-rejected' }[s] || '');
        achEl.innerHTML = items.length
            ? `<div class="ach-grid">${items.map(a => `
                <div class="ach-card ${cardCls(a.status)}">
                    <div class="ach-icon">${a.icon || '🏅'}</div>
                    <div class="ach-title">${a.title}</div>
                    ${a.year ? `<div class="ach-year">${a.year}</div>` : ''}
                    ${verBadge(a.status)}
                    ${a.verifierNote && a.status === 'rejected' ? `<div class="ach-note">✕ ${a.verifierNote}</div>` : ''}
                </div>`).join('')}</div>`
            : `<div class="pt-empty"><div class="pt-empty-icon">🏅</div><span>Достижений пока нет</span><a href="#settings">Добавить в настройках</a></div>`;
    }

    // Docs tab
    const docsEl = document.getElementById('pt-docs');
    if (docsEl) {
        const docs = profile.documents || [];
        docsEl.innerHTML = docs.length
            ? `<div class="doc-list">${docs.map(d => `
                <div class="doc-item">
                    <div class="doc-icon">${d.icon || '📄'}</div>
                    <div class="doc-info">
                        <div class="doc-name">${d.name}</div>
                        <div class="doc-meta">${[d.type, d.size].filter(Boolean).join(' · ')}</div>
                    </div>
                </div>`).join('')}</div>`
            : `<div class="pt-empty"><div class="pt-empty-icon">📂</div><span>Документов нет</span><a href="#settings">Добавить в настройках</a></div>`;
    }

    // Essays tab
    const essayEl = document.getElementById('pt-essay');
    if (essayEl) {
        const essays = allWorks.filter(w => w.status === 'published' && w.sections && w.sections.includes('essays'));
        essayEl.innerHTML = essays.length
            ? `<div class="card-grid">${essays.map(createWorkCard).join('')}</div>`
            : `<div class="pt-empty"><div class="pt-empty-icon">✍️</div><span>Эссе нет</span><a href="#upload">Загрузить работу</a></div>`;
        generateAvatars();
    }

    // Skills tab
    const skillsEl = document.getElementById('pt-skills');
    if (skillsEl) {
        const skills = profile.skills || [];
        const fillCls = s => ({ verified: 'vf', pending: 'pf' }[s] || 'df');
        skillsEl.innerHTML = skills.length
            ? `<div class="skill-list">${skills.map(s => `
                <div class="skill-item">
                    <div class="skill-header">
                        <div class="skill-name">${s.name}${{ verified: ' <span class="verif-badge verified">✓</span>', pending: ' <span class="verif-badge pending">⏳</span>' }[s.status] || ''}</div>
                        <div class="skill-level">${s.level}%</div>
                    </div>
                    <div class="skill-track"><div class="skill-fill ${fillCls(s.status)}" style="width:${s.level}%"></div></div>
                </div>`).join('')}
                <div style="margin-top:8px"><a href="#settings" class="btn-sm btn-ghost">⚙️ Редактировать</a></div>
            </div>`
            : `<div class="pt-empty"><div class="pt-empty-icon">⚡</div><span>Навыков пока нет</span><a href="#settings">Добавить в настройках</a></div>`;
    }

    // About tab
    const aboutEl = document.getElementById('pt-about');
    if (aboutEl) {
        const fields = [
            { label: 'Класс', val: profile.grade },
            { label: 'Специализация', val: profile.specialization },
            { label: 'Город', val: profile.city },
            { label: 'ВУЗ', val: profile.targetUniversity }
        ].filter(f => f.val);
        aboutEl.innerHTML = `
            <div class="about-card">
                ${profile.bio
                    ? `<div class="about-bio">${profile.bio}</div>`
                    : `<div style="color:var(--ink3);font-size:14px;margin-bottom:20px">Биография не заполнена.</div>`}
                ${fields.length ? `
                    <div class="about-divider"></div>
                    <div class="about-fields">
                        ${fields.map(f => `<div><div class="about-field-label">${f.label}</div><div class="about-field-val">${f.val}</div></div>`).join('')}
                    </div>` : ''}
                <div style="margin-top:${fields.length || profile.bio ? '20px' : '0'}"><a href="#settings" class="btn-sm btn-ghost">⚙️ Редактировать профиль</a></div>
            </div>`;
    }

    // Comments tab
    const commentsEl = document.getElementById('pt-comments');
    if (commentsEl) renderProfileComments(session.id, commentsEl);

    // Sidebar
    const sidebarEl = document.getElementById('profile-sidebar');
    if (sidebarEl) {
        const links = profile.links || [];
        const linksWidget = links.length ? `
            <div class="sidebar-widget" style="margin-bottom:16px">
                <div class="sw-title">Ссылки</div>
                <div class="sidebar-links">
                    ${links.map(l => {
                        const s = SOCIAL[l.platform] || SOCIAL.website;
                        return `<a href="${l.url}" target="_blank" rel="noopener" class="sidebar-link" style="--sc:${s.color}">
                            <span class="sidebar-link-icon">${s.icon}</span>
                            <span class="sidebar-link-text">${l.label || s.label}</span>
                            <span class="sidebar-link-arrow">↗</span>
                        </a>`;
                    }).join('')}
                </div>
            </div>` : '';
        sidebarEl.innerHTML = `
            <div class="sidebar-widget" style="margin-bottom:16px">
                <div class="sw-title">Статистика</div>
                <div class="profile-stats-list">
                    <div class="pstat"><span>📄</span><span>Опубликовано</span><b>${pubWorks.length}</b></div>
                    <div class="pstat"><span>📁</span><span>Всего работ</span><b>${allWorks.length}</b></div>
                    <div class="pstat"><span>🏅</span><span>Достижений</span><b>${(profile.achievements||[]).length}</b></div>
                    <div class="pstat"><span>⚡</span><span>Навыков</span><b>${(profile.skills||[]).length}</b></div>
                </div>
            </div>
            ${linksWidget}`;
    }
}

function renderProfileComments(userId, el) {
    if (!el) return;
    const comments = DATA.getComments('profile', userId);
    const session  = AUTH.getSession();
    const users    = AUTH.getUsers();
    el.innerHTML = `
        <div>
            ${comments.length
                ? `<div class="pc-thread">${comments.map(c => {
                    const u = users.find(u => u.id === c.userId);
                    const avaColor = _avaColor(c.authorName);
                    const avaText  = _avaInitials(c.authorName);
                    return `<div class="pc-item">
                        <div class="pc-ava" style="background:${avaColor}">${avaText}</div>
                        <div class="pc-body">
                            <div class="pc-header">
                                <span class="pc-author">${c.authorName}</span>
                                <span class="pc-date">${c.createdAt}</span>
                                ${session && (session.id === c.userId || session.role === 'admin') ? `<button class="btn-xs" style="color:var(--danger);border-color:rgba(220,38,38,.3);margin-left:auto" onclick="removeComment(${c.id},'profile',${userId})">✕</button>` : ''}
                            </div>
                            <div class="pc-text">${c.text}</div>
                        </div>
                    </div>`;
                }).join('')}</div>`
                : `<div class="pt-empty" style="padding:40px 0"><div class="pt-empty-icon">💬</div><span>Комментариев пока нет</span></div>`}
            ${session
                ? `<div class="pc-form">
                    <div class="pc-form-ava" style="background:${_avaColor(session.name)}">${_avaInitials(session.name)}</div>
                    <input id="profile-comment-input" type="text" placeholder="Написать комментарий..." style="flex:1;padding:9px 14px;border:1px solid var(--line2);border-radius:var(--radius);background:var(--white);color:var(--ink);font-size:13px">
                    <button class="btn-sm btn-solid" onclick="postProfileComment(${userId})">Отправить</button>
                </div>`
                : `<div style="color:var(--ink3);font-size:13px;padding-top:16px;border-top:1px solid var(--line);margin-top:4px"><a href="#auth" style="color:var(--accent)">Войдите</a>, чтобы оставить комментарий.</div>`}
        </div>`;
}

function postProfileComment(userId) {
    const input   = document.getElementById('profile-comment-input');
    const text    = input?.value.trim();
    if (!text) return;
    const session = AUTH.getSession();
    if (!session) return;
    DATA.addComment({ userId: session.id, authorName: session.name, targetType: 'profile', targetId: userId, text });
    input.value = '';
    const el = document.getElementById('pt-comments');
    if (el) renderProfileComments(userId, el);
    showToast('Комментарий добавлен');
}

function removeComment(id, targetType, targetId) {
    DATA.deleteComment(id);
    if (targetType === 'profile') {
        const el = document.getElementById('pt-comments');
        if (el) renderProfileComments(targetId, el);
    } else {
        renderWorkComments(targetId);
    }
}

function renderWorkComments(workId) {
    const el = document.getElementById(`work-comments-${workId}`);
    if (!el) return;
    const comments = DATA.getComments('work', workId);
    const session  = AUTH.getSession();
    el.innerHTML = `
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)">
            ${comments.map(c => `
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:8px;font-size:13px">
                    <div><span style="font-weight:600">${c.authorName}</span> <span style="color:var(--ink3)">${c.createdAt}</span><br>${c.text}</div>
                    ${session && (session.id === c.userId || session.role === 'admin') ? `<button class="btn-xs" style="color:var(--danger);border-color:rgba(220,38,38,.3);flex-shrink:0" onclick="removeComment(${c.id},'work',${workId})">✕</button>` : ''}
                </div>`).join('')}
            ${session ? `
                <div style="display:flex;gap:6px;margin-top:8px">
                    <input id="wc-input-${workId}" type="text" placeholder="Комментарий..." style="flex:1;padding:6px 10px;border:1px solid var(--line2);border-radius:var(--radius);background:var(--white);color:var(--ink);font-size:12px">
                    <button class="btn-xs" onclick="postWorkComment(${workId})">→</button>
                </div>` : ''}
        </div>`;
}

function postWorkComment(workId) {
    const input = document.getElementById(`wc-input-${workId}`);
    const text  = input?.value.trim();
    if (!text) return;
    const session = AUTH.getSession();
    if (!session) return;
    DATA.addComment({ userId: session.id, authorName: session.name, targetType: 'work', targetId: workId, text });
    input.value = '';
    renderWorkComments(workId);
}

function createProfileWorkItem(work) {
    const cat = DATA.CATS[work.category] || { label: work.category, cls: 'ct', icon: '📁' };
    const statusMap = {
        published: { cls: 'st-pub',      label: '✓ Опубликовано' },
        pending:   { cls: 'st-review',   label: '⏳ На проверке' },
        draft:     { cls: 'st-draft',    label: '✏️ Черновик' },
        rejected:  { cls: 'st-rejected', label: '✗ Отклонено' }
    };
    const st = statusMap[work.status] || statusMap.draft;
    const commentCount = DATA.getComments('work', work.id).length;
    return `<div class="draft-item" style="flex-direction:column;align-items:stretch">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px">
            <div class="draft-info">
                <div class="draft-title">${work.title}</div>
                <div class="draft-meta" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:4px">
                    <span class="cbadge ${cat.cls}">${cat.icon} ${cat.label}</span>
                    <span class="draft-status ${st.cls}">${st.label}</span>
                    <span style="color:var(--ink3);font-size:12px">${work.year}</span>
                </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0">
                <button class="btn-xs" onclick="toggleWorkComments(${work.id})">💬 ${commentCount}</button>
                <button class="btn-xs" style="color:var(--danger);border-color:rgba(220,38,38,.3)" onclick="deleteProfileWork(${work.id})">Удалить</button>
            </div>
        </div>
        <div id="work-comments-${work.id}" style="display:none"></div>
    </div>`;
}

function toggleWorkComments(workId) {
    const el = document.getElementById(`work-comments-${workId}`);
    if (!el) return;
    if (el.style.display === 'none') {
        el.style.display = 'block';
        renderWorkComments(workId);
    } else {
        el.style.display = 'none';
    }
}

function deleteProfileWork(id) {
    if (!confirm('Удалить работу? Это действие необратимо.')) return;
    DATA.deleteWork(id);
    initProfilePage();
    showToast('Работа удалена');
}

// ── PROFILE TABS ──
function setPTab(element, tabId) {
    document.querySelectorAll('.ptab').forEach(t => t.classList.remove('on'));
    element.classList.add('on');
    document.querySelectorAll('[id^="pt-"]').forEach(p => p.style.display = 'none');
    const target = document.getElementById(tabId);
    if (target) target.style.display = '';
}

// ── UPLOAD PAGE ───────────────────────────────────────────────────────────────

function initUploadPage() {
    // Form is static — no dynamic init needed
}

function submitWork() {
    _doSubmitWork('pending');
}

function saveDraft() {
    _doSubmitWork('draft');
}

function _doSubmitWork(status) {
    const title = document.getElementById('work-title')?.value.trim();
    const desc  = document.getElementById('work-desc')?.value.trim();
    const errEl = document.getElementById('upload-error');

    if (errEl) errEl.style.display = 'none';

    if (!title) {
        if (errEl) { errEl.innerText = 'Заполни название работы'; errEl.style.display = 'block'; }
        else showToast('Заполни название работы');
        return;
    }
    if (status === 'pending' && !desc) {
        if (errEl) { errEl.innerText = 'Заполни описание работы'; errEl.style.display = 'block'; }
        else showToast('Заполни описание работы');
        return;
    }

    const session = AUTH.getSession();
    if (!session) { window.location.hash = '#auth'; return; }

    const catEl    = document.querySelector('.cat-opt.on');
    const category = catEl ? catEl.getAttribute('data-cat') : 'tech';

    const sections = [];
    document.querySelectorAll('.schk.on').forEach(s => sections.push(s.getAttribute('data-section')));

    const work = {
        id: Date.now(),
        userId: session.id,
        authorName: session.name,
        authorGrade: '',
        title,
        description: desc || '',
        content: document.getElementById('work-content')?.value.trim() || '',
        category,
        year: document.getElementById('work-year')?.value || '2024–25',
        targetUniversity: document.getElementById('work-uni')?.value.trim() || '',
        sections: sections.length ? sections : ['works'],
        status,
        rating: null,
        views: 0,
        createdAt: new Date().toISOString().slice(0, 10),
        updatedAt: new Date().toISOString().slice(0, 10)
    };

    DATA.addWork(work);

    if (status === 'pending') {
        const formEl    = document.getElementById('upload-form');
        const successEl = document.getElementById('upload-success');
        if (formEl)    formEl.style.display    = 'none';
        if (successEl) successEl.style.display = 'block';
    } else {
        showToast('Черновик сохранён');
        window.location.hash = '#dashboard';
    }
}

// ── TEACHER PAGE ──────────────────────────────────────────────────────────────

const TEACHER_TAB_ROUTES = {
    'tt-pending':  'pending',
    'tt-approved': 'approved',
    'tt-rejected': 'rejected',
    'tt-students': 'students',
    'tt-stats':    'stats',
    'tt-verify':   'verify'
};

function setTeacherTab(el, tabId) {
    document.querySelectorAll('.dash-nav-item[data-stab]').forEach(i => i.classList.remove('on'));
    el.classList.add('on');
    document.querySelectorAll('#page-teacher .teacher-main > div[id^="tt-"]').forEach(p => p.style.display = 'none');
    const panel = document.getElementById(tabId);
    if (panel) panel.style.display = '';

    // Update hash without triggering full page reload
    const route = TEACHER_TAB_ROUTES[tabId] || 'pending';
    history.replaceState(null, '', `#teacher/${route}`);

    // Lazy-render tab content
    if (tabId === 'tt-pending')  renderTeacherPending();
    if (tabId === 'tt-approved') renderTeacherApproved();
    if (tabId === 'tt-rejected') renderTeacherRejected();
    if (tabId === 'tt-students') renderTeacherStudents();
    if (tabId === 'tt-stats')    renderTeacherPanelStats();
    if (tabId === 'tt-verify')   renderTeacherVerification();
}

function initTeacherPage(subRoute) {
    updateTeacherBadge();
    renderTeacherPending();

    // Activate sub-route tab if provided
    if (subRoute) {
        const tabMap = { pending:'tt-pending', approved:'tt-approved', rejected:'tt-rejected', students:'tt-students', stats:'tt-stats', verify:'tt-verify' };
        const tabId = tabMap[subRoute];
        if (tabId) {
            const navItem = document.querySelector(`.dash-nav-item[data-stab="${tabId}"]`);
            if (navItem) {
                setTimeout(() => setTeacherTab(navItem, tabId), 0);
                return;
            }
        }
    }
    // Default: show pending tab
    const defaultNav = document.querySelector('.dash-nav-item[data-stab="tt-pending"]');
    if (defaultNav) defaultNav.classList.add('on');
    updateVerifyBadge();
}

function updateTeacherBadge() {
    const badge = document.getElementById('tt-badge-pending');
    if (!badge) return;
    const count = DATA.getPendingWorks().length;
    badge.textContent = count > 0 ? count : '';
    badge.style.display = count > 0 ? 'inline-flex' : 'none';
}

// ── STAR RATING ───────────────────────────────────────────────────────────────

function _starPickerHtml(inputId, current) {
    const val = current || 0;
    return `<div class="star-picker" id="${inputId}-picker"
        onmouseleave="_starHover('${inputId}', 0)">
        ${[1,2,3,4,5].map(n => `<span class="star${n <= val ? ' on' : ''}" data-val="${n}"
            onmouseover="_starHover('${inputId}',${n})"
            onclick="setStarRating('${inputId}',${n})">★</span>`).join('')}
        <span class="star-val" id="${inputId}-val">${val > 0 ? val.toFixed(1) : '—'}</span>
        <input type="hidden" id="${inputId}" value="${val}">
    </div>`;
}

function _starHover(inputId, hoverVal) {
    const picker = document.getElementById(inputId + '-picker');
    if (!picker) return;
    const saved = parseFloat(document.getElementById(inputId)?.value) || 0;
    picker.querySelectorAll('.star').forEach(s => {
        const n = +s.dataset.val;
        s.classList.toggle('on', hoverVal > 0 ? n <= hoverVal : n <= saved);
    });
}

function setStarRating(inputId, val) {
    document.getElementById(inputId).value = val;
    const valEl = document.getElementById(inputId + '-val');
    if (valEl) valEl.textContent = val.toFixed(1);
    _starHover(inputId, 0); // reset hover, show saved state
}

function setWorkRating(workId) {
    const val = parseFloat(document.getElementById(`rating-${workId}`)?.value);
    if (!val || val < 1 || val > 5) { showToast('Выбери рейтинг от 1 до 5'); return; }
    DATA.updateWork(workId, { rating: val });
    showToast(`Рейтинг ${val.toFixed(1)} сохранён`);
    // Refresh UI if on work page
    const inner = document.getElementById('work-page-inner');
    if (inner) initWorkPage(workId);
}

function _teacherWorkCard(w, actions) {
    const cat = DATA.CATS[w.category] || { label: w.category, cls: 'ct', icon: '📁' };
    const ini = w.authorName.trim().split(/\s+/).map(n => n[0]).join('').toUpperCase().slice(0, 2);
    let h = 0; for (let i = 0; i < w.authorName.length; i++) h = w.authorName.charCodeAt(i) + ((h << 5) - h);
    const bg = `hsl(${Math.abs(h) % 360},55%,42%)`;
    return `<div class="review-item">
        <div class="review-body">
            <div class="review-top">
                <div class="ava" style="background:${bg};color:#fff;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0">${ini}</div>
                <div style="flex:1;min-width:0">
                    <div class="review-title">${w.title}</div>
                    <div class="review-author">${w.authorName} · ${w.authorGrade || 'Ученик'}</div>
                </div>
                <div class="review-date">${w.createdAt || ''}</div>
            </div>
            <div class="review-preview">${w.description || ''}</div>
            <div class="review-tags">
                <span class="cbadge ${cat.cls}">${cat.icon} ${cat.label}</span>
                ${(w.sections || []).map(s => `<span class="ptag">${DATA.SECTION_LABELS[s] || s}</span>`).join('')}
            </div>
            ${actions}
        </div>
    </div>`;
}

function renderTeacherPending() {
    const el = document.getElementById('tt-pending-list');
    const subEl = document.getElementById('tt-pending-sub');
    if (!el) return;
    const works = DATA.getPendingWorks();
    if (subEl) subEl.textContent = works.length
        ? `${works.length} ${works.length === 1 ? 'работа ожидает' : works.length < 5 ? 'работы ожидают' : 'работ ожидают'} проверки`
        : 'Нет работ на проверке';
    if (!works.length) {
        el.innerHTML = '<div class="teacher-empty"><div class="teacher-empty-icon">✅</div><div>Все работы проверены!</div></div>';
        return;
    }
    el.innerHTML = works.map(w => _teacherWorkCard(w, `
        <textarea class="comment-box" id="tcomment-${w.id}" rows="2" placeholder="Комментарий для ученика (необязательно)..."></textarea>
        <div class="review-actions" style="flex-wrap:wrap;gap:10px">
            ${_starPickerHtml(`rating-${w.id}`, w.rating)}
            <div style="display:flex;gap:8px;margin-left:auto">
                <button class="btn-sm btn-solid" style="background:var(--success);border:none" onclick="approveWork(${w.id})">✓ Одобрить</button>
                <button class="btn-sm" style="background:var(--danger-bg);color:var(--danger);border:1px solid rgba(220,38,38,.2)" onclick="rejectWork(${w.id})">✗ Отклонить</button>
            </div>
        </div>`
    )).join('');
    updateTeacherBadge();
}

function renderTeacherApproved() {
    const el = document.getElementById('tt-approved-list');
    const subEl = document.getElementById('tt-approved-sub');
    if (!el) return;
    const works = DATA.getPublishedWorks();
    if (subEl) subEl.textContent = `${works.length} опубликованных работ`;
    if (!works.length) {
        el.innerHTML = '<div class="teacher-empty"><div class="teacher-empty-icon">📭</div><div>Нет одобренных работ</div></div>';
        return;
    }
    el.innerHTML = works.map(w => _teacherWorkCard(w, `
        <div class="review-actions" style="flex-wrap:wrap;gap:10px">
            ${_starPickerHtml(`rating-${w.id}`, w.rating)}
            <div style="display:flex;gap:8px;margin-left:auto">
                <button class="btn-sm btn-solid" onclick="setWorkRating(${w.id})">Сохранить рейтинг</button>
                <button class="btn-sm" style="background:var(--danger-bg);color:var(--danger);border:1px solid rgba(220,38,38,.2)" onclick="revokeWork(${w.id})">↩ Отозвать</button>
            </div>
        </div>`
    )).join('');
}

function renderTeacherRejected() {
    const el = document.getElementById('tt-rejected-list');
    const subEl = document.getElementById('tt-rejected-sub');
    if (!el) return;
    const works = DATA.getWorks().filter(w => w.status === 'rejected');
    if (subEl) subEl.textContent = `${works.length} отклонённых работ`;
    if (!works.length) {
        el.innerHTML = '<div class="teacher-empty"><div class="teacher-empty-icon">📭</div><div>Нет отклонённых работ</div></div>';
        return;
    }
    el.innerHTML = works.map(w => _teacherWorkCard(w, `
        <div class="review-actions">
            <button class="btn-sm btn-solid" style="background:var(--success);border:none" onclick="approveWork(${w.id})">✓ Одобрить</button>
            <button class="btn-sm" onclick="returnWorkToPending(${w.id})">↩ Вернуть на проверку</button>
        </div>`
    )).join('');
}

function renderTeacherStudents() {
    const el = document.getElementById('tt-students-list');
    const subEl = document.getElementById('tt-students-sub');
    if (!el) return;
    const students = AUTH.getUsers().filter(u => u.role === 'user');
    if (subEl) subEl.textContent = `${students.length} учеников`;
    if (!students.length) {
        el.innerHTML = '<div class="teacher-empty"><div class="teacher-empty-icon">👥</div><div>Нет зарегистрированных учеников</div></div>';
        return;
    }
    el.innerHTML = `<div class="students-grid">${students.map(u => {
        const works = DATA.getWorksByUser(u.id);
        const pub   = works.filter(w => w.status === 'published').length;
        const pend  = works.filter(w => w.status === 'pending').length;
        const ini   = u.name.trim().split(/\s+/).map(n => n[0]).join('').toUpperCase().slice(0, 2);
        let h = 0; for (let i = 0; i < u.name.length; i++) h = u.name.charCodeAt(i) + ((h << 5) - h);
        const bg = `hsl(${Math.abs(h) % 360},55%,42%)`;
        const profile = DATA.getProfile(u.id);
        return `<div class="student-card">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
                <div style="background:${bg};color:#fff;width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;flex-shrink:0">${ini}</div>
                <div>
                    <div style="font-weight:600;font-size:14px">${u.name}</div>
                    <div style="font-size:12px;color:var(--ink3)">${profile.grade || 'Класс не указан'} · ${profile.city || ''}</div>
                </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
                <span class="draft-status st-pub">Опубликовано: ${pub}</span>
                ${pend ? `<span class="draft-status st-review">На проверке: ${pend}</span>` : ''}
            </div>
            ${profile.specialization ? `<div style="margin-top:8px;font-size:12px;color:var(--ink2)">${profile.specialization}</div>` : ''}
        </div>`;
    }).join('')}</div>`;
}

function renderTeacherPanelStats() {
    const el = document.getElementById('tt-stats-content');
    if (!el) return;
    const allWorks = DATA.getWorks();
    const published = allWorks.filter(w => w.status === 'published');
    const pending   = allWorks.filter(w => w.status === 'pending');
    const rejected  = allWorks.filter(w => w.status === 'rejected');
    const students  = AUTH.getUsers().filter(u => u.role === 'user');
    const totalViews = published.reduce((s, w) => s + (w.views || 0), 0);

    // Category breakdown
    const byCat = {};
    allWorks.forEach(w => { byCat[w.category] = (byCat[w.category] || 0) + 1; });
    const catRows = Object.entries(byCat).sort((a,b) => b[1]-a[1]).map(([k, n]) => {
        const cat = DATA.CATS[k] || { label: k, icon: '📁' };
        const pct = allWorks.length ? Math.round(n / allWorks.length * 100) : 0;
        return `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border)">
            <span style="min-width:120px;font-size:13px">${cat.icon} ${cat.label}</span>
            <div style="flex:1;background:var(--bg2);border-radius:4px;height:8px;overflow:hidden">
                <div style="width:${pct}%;background:var(--accent);height:100%;border-radius:4px"></div>
            </div>
            <span style="font-size:12px;color:var(--ink3);min-width:32px;text-align:right">${n}</span>
        </div>`;
    }).join('');

    el.innerHTML = `
        <div class="metrics-grid" style="margin-bottom:24px">
            <div class="metric"><div class="metric-label">Всего работ</div><div class="metric-val">${allWorks.length}</div></div>
            <div class="metric"><div class="metric-label">Опубликовано</div><div class="metric-val" style="color:var(--success)">${published.length}</div></div>
            <div class="metric"><div class="metric-label">На проверке</div><div class="metric-val" style="color:var(--warning)">${pending.length}</div></div>
            <div class="metric"><div class="metric-label">Отклонено</div><div class="metric-val" style="color:var(--danger)">${rejected.length}</div></div>
            <div class="metric"><div class="metric-label">Учеников</div><div class="metric-val">${students.length}</div></div>
            <div class="metric"><div class="metric-label">Просмотров</div><div class="metric-val">${totalViews.toLocaleString('ru')}</div></div>
        </div>
        <div class="dash-card" style="margin-bottom:16px">
            <div style="font-weight:600;margin-bottom:12px;font-size:14px">По категориям</div>
            ${catRows || '<div style="color:var(--ink3);font-size:13px">Нет данных</div>'}
        </div>`;
}

function approveWork(id) {
    const commentEl = document.getElementById(`tcomment-${id}`);
    const comment   = commentEl ? commentEl.value.trim() : '';
    const ratingEl  = document.getElementById(`rating-${id}`);
    const rating    = ratingEl ? parseFloat(ratingEl.value) || null : null;
    DATA.updateWork(id, { status: 'published', rating, views: 0, teacherComment: comment || undefined });
    renderTeacherPending();
    // Refresh other tabs if visible
    if (document.getElementById('tt-approved') && document.getElementById('tt-approved').style.display !== 'none') renderTeacherApproved();
    updateTeacherBadge();
    showToast('Работа одобрена и опубликована');
}

function rejectWork(id) {
    const commentEl = document.getElementById(`tcomment-${id}`);
    const comment = commentEl ? commentEl.value.trim() : '';
    DATA.updateWork(id, { status: 'rejected', teacherComment: comment || undefined });
    renderTeacherPending();
    if (document.getElementById('tt-rejected') && document.getElementById('tt-rejected').style.display !== 'none') renderTeacherRejected();
    updateTeacherBadge();
    showToast('Работа отклонена');
}

function revokeWork(id) {
    DATA.updateWork(id, { status: 'pending' });
    renderTeacherApproved();
    updateTeacherBadge();
    showToast('Работа возвращена на проверку');
}

function returnWorkToPending(id) {
    DATA.updateWork(id, { status: 'pending' });
    renderTeacherRejected();
    updateTeacherBadge();
    showToast('Работа возвращена на проверку');
}

function updateVerifyBadge() {
    const badge = document.getElementById('tt-badge-verify');
    if (!badge) return;
    const count = DATA.getVerificationQueue().filter(v => v.item.status === 'pending').length;
    badge.textContent  = count > 0 ? count : '';
    badge.style.display = count > 0 ? 'inline-flex' : 'none';
}

function renderTeacherVerification() {
    const el = document.getElementById('tt-verify-list');
    if (!el) return;
    const all     = DATA.getVerificationQueue();
    const pending = all.filter(v => v.item.status === 'pending');
    const done    = all.filter(v => v.item.status === 'verified' || v.item.status === 'rejected');
    updateVerifyBadge();

    if (!pending.length && !done.length) {
        el.innerHTML = '<div class="teacher-empty"><div class="teacher-empty-icon">🛡</div><div>Нет заявок на верификацию</div></div>';
        return;
    }

    const typeLabel = { achievement: '🏅 Достижение', skill: '⚡ Навык' };

    const renderGroup = (items, title) => {
        if (!items.length) return '';
        return `<div style="font-size:11px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:var(--ink3);margin:16px 0 8px">${title}</div>` +
        items.map(({ userId, type, index, item }) => {
            const users  = AUTH.getUsers();
            const user   = users.find(u => u.id === userId) || { name: 'Неизвестный' };
            const profile = DATA.getProfile(userId);
            const ini    = user.name.trim().split(/\s+/).map(n => n[0]).join('').toUpperCase().slice(0, 2);
            let h = 0; for (let i = 0; i < user.name.length; i++) h = user.name.charCodeAt(i) + ((h << 5) - h);
            const bg     = `hsl(${Math.abs(h) % 360},55%,42%)`;
            const label  = type === 'achievement' ? item.title : item.name;
            const detail = type === 'achievement' ? item.year : `${item.level}%`;
            const docs   = item.documents || [];
            const statusInfo = { pending: { cls:'st-review', label:'На проверке' }, verified: { cls:'st-pub', label:'Подтверждено' }, rejected: { cls:'st-rejected', label:'Отклонено' } }[item.status] || { cls:'st-draft', label:'' };

            return `<div class="review-item">
                <div class="review-body">
                    <div class="review-top">
                        <div class="ava" style="background:${bg};color:#fff;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0">${ini}</div>
                        <div style="flex:1;min-width:0">
                            <div class="review-title">${label || '—'} <span style="color:var(--ink3);font-weight:400;font-size:12px">${detail}</span></div>
                            <div class="review-author">${user.name} · ${profile.grade || 'Ученик'}</div>
                        </div>
                        <span class="draft-status ${statusInfo.cls}">${statusInfo.label}</span>
                        <div class="review-date">${item.submittedAt || ''}</div>
                    </div>
                    <div style="margin:8px 0 4px">
                        <span class="ptag">${typeLabel[type] || type}</span>
                    </div>
                    ${docs.length ? `<div class="verif-docs-row" style="margin-bottom:12px">
                        ${docs.map(d => {
                            const isImg = d.type && d.type.startsWith('image/');
                            return `<a class="verif-doc-chip" ${d.dataUrl ? `href="${d.dataUrl}" target="_blank"` : ''} style="cursor:${d.dataUrl?'pointer':'default'}">
                                ${isImg && d.dataUrl ? `<img src="${d.dataUrl}" style="width:20px;height:20px;object-fit:cover;border-radius:3px">` : '<span>📄</span>'}
                                <span class="verif-doc-name">${d.name}</span>
                                <span style="color:var(--ink3);font-size:10px">${d.size}</span>
                            </a>`;
                        }).join('')}
                    </div>` : `<div style="font-size:12px;color:var(--ink3);margin-bottom:12px">Документов не прикреплено</div>`}
                    ${item.status === 'pending' ? `
                    <textarea class="comment-box" id="verifnote-${userId}-${type}-${index}" rows="2" placeholder="Комментарий для ученика (необязательно)..."></textarea>
                    <div class="review-actions">
                        <button class="btn-sm btn-solid" style="background:var(--success);border:none" onclick="teacherVerify(${userId},'${type}',${index},true)">✓ Подтвердить</button>
                        <button class="btn-sm" style="background:var(--danger-bg);color:var(--danger);border:1px solid rgba(220,38,38,.2)" onclick="teacherVerify(${userId},'${type}',${index},false)">✗ Отклонить</button>
                    </div>` : ''}
                </div>
            </div>`;
        }).join('');
    };

    el.innerHTML = renderGroup(pending, 'Ожидают проверки') + renderGroup(done, 'Проверенные');
}

function teacherVerify(userId, type, index, approve) {
    const noteEl = document.getElementById(`verifnote-${userId}-${type}-${index}`);
    const note   = noteEl ? noteEl.value.trim() : '';
    DATA.updateVerificationItem(userId, type, index, {
        status:       approve ? 'verified' : 'rejected',
        verifierNote: note,
        verifiedAt:   new Date().toISOString().slice(0, 10)
    });
    renderTeacherVerification();
    showToast(approve ? 'Подтверждено' : 'Отклонено');
}

// ── WORK PAGE ─────────────────────────────────────────────────────────────────

function initWorkPage(workId) {
    const el = document.getElementById('work-page-inner');
    if (!el) return;

    const id   = parseInt(workId);
    const work = DATA.getWorks().find(w => w.id === id);

    if (!work) {
        el.innerHTML = `<div class="work-not-found">
            <div style="font-size:48px;margin-bottom:16px">🔍</div>
            <div style="font-size:18px;font-weight:600;margin-bottom:8px">Работа не найдена</div>
            <div style="color:var(--ink3);margin-bottom:24px">Возможно, она была удалена</div>
            <button class="btn-sm btn-ghost" onclick="history.back()">← Назад</button>
        </div>`;
        return;
    }

    // Increment view count (only for published)
    if (work.status === 'published') {
        DATA.updateWork(id, { views: (work.views || 0) + 1 });
        work.views = (work.views || 0) + 1;
    }

    const cat      = DATA.CATS[work.category] || { label: work.category, cls: 'ct', icon: '📁' };
    const session  = AUTH.getSession();
    const isOwner  = session && session.id === work.userId;
    const isTeacher = AUTH.isTeacher();
    const profile  = DATA.getProfile(work.userId);

    const statusMap = {
        published: { label: 'Опубликовано', cls: 'st-pub' },
        pending:   { label: 'На проверке',  cls: 'st-review' },
        draft:     { label: 'Черновик',      cls: 'st-draft' },
        rejected:  { label: 'Отклонено',     cls: 'st-rejected' }
    };
    const st = statusMap[work.status] || statusMap.draft;

    const sectionLabels = { works: '📁 Проекты', achievements: '🏅 Достижения', essays: '✍️ Эссе', documents: '📄 Документы' };
    const sectionTags = (work.sections || []).map(s => `<span class="ptag">${sectionLabels[s] || s}</span>`).join('');

    const comments = DATA.getComments('work', id);

    el.innerHTML = `
        <div class="work-page">

            <div class="work-page-main">
                <div class="work-back">
                    <button class="btn-back" onclick="history.back()">← Назад</button>
                    <span class="draft-status ${st.cls}">${st.label}</span>
                </div>

                <div class="work-hero">
                    <div class="work-hero-badges">
                        <span class="cbadge ${cat.cls}">${cat.icon} ${cat.label}</span>
                        ${work.targetUniversity ? `<span class="uni-pill">🎓 ${work.targetUniversity}</span>` : ''}
                    </div>
                    <h1 class="work-title">${work.title}</h1>
                    <div class="work-author-row">
                        <div class="user-avatar ava work-author-ava" data-name="${work.authorName}" data-uid="${work.userId}"></div>
                        <div>
                            <div style="font-weight:600;font-size:14px">${work.authorName}</div>
                            <div style="font-size:12px;color:var(--ink3)">${work.authorGrade || profile.grade || 'Ученик'}${work.year ? ' · ' + work.year : ''}</div>
                        </div>
                        ${sectionTags ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-left:auto">${sectionTags}</div>` : ''}
                    </div>
                </div>

                <div class="work-body-card">
                    <div class="work-section-label">Описание</div>
                    <p class="work-description">${work.description}</p>
                    ${work.content ? `
                        <div class="work-section-label" style="margin-top:24px">Подробнее</div>
                        <div class="work-content">${work.content.replace(/\n/g, '<br>')}</div>
                    ` : ''}
                </div>

                ${work.teacherComment ? `
                    <div class="work-teacher-comment">
                        <div style="font-size:12px;font-weight:600;color:var(--ink3);margin-bottom:6px">💬 Комментарий учителя</div>
                        <div style="font-size:14px;line-height:1.7">${work.teacherComment}</div>
                    </div>
                ` : ''}

                <div class="work-body-card" id="work-comments-section">
                    <div class="work-section-label">Комментарии <span style="color:var(--ink3);font-weight:400">(${comments.length})</span></div>
                    <div id="work-comments-list"></div>
                    ${session ? `
                        <div class="work-comment-form">
                            <div class="user-avatar ava work-comment-ava" data-name="${session.name}" data-uid="${session.id}"></div>
                            <div style="flex:1;display:flex;flex-direction:column;gap:8px">
                                <textarea id="work-comment-input" rows="2" placeholder="Написать комментарий..." class="comment-box" style="margin:0"></textarea>
                                <button class="btn-sm btn-solid" style="align-self:flex-end" onclick="postWorkPageComment(${id})">Отправить</button>
                            </div>
                        </div>
                    ` : `<div style="font-size:13px;color:var(--ink3);margin-top:8px"><a href="#auth" style="color:var(--accent)">Войдите</a>, чтобы оставить комментарий.</div>`}
                </div>
            </div>

            <aside class="work-page-sidebar">
                <div class="sidebar-widget">
                    <div class="sw-title">Об авторе</div>
                    <div style="display:flex;flex-direction:column;align-items:center;text-align:center;padding:8px 0 16px">
                        <div class="user-avatar ava work-sidebar-ava" data-name="${work.authorName}" data-uid="${work.userId}"></div>
                        <div style="font-weight:600;margin-top:10px">${work.authorName}</div>
                        <div style="font-size:12px;color:var(--ink3);margin-top:2px">${profile.grade || ''}${profile.city ? ' · ' + profile.city : ''}</div>
                        ${profile.specialization ? `<div style="font-size:12px;color:var(--ink2);margin-top:4px">${profile.specialization}</div>` : ''}
                        <button class="btn-sm btn-ghost" style="margin-top:14px;width:100%" onclick="window.location.hash='#profile'">Перейти в профиль</button>
                    </div>
                </div>

                <div class="sidebar-widget">
                    <div class="sw-title">Статистика</div>
                    <div class="profile-stats-list">
                        <div class="pstat"><span>👁</span><span>Просмотры</span><b>${work.views}</b></div>
                        ${work.rating ? `<div class="pstat"><span>★</span><span>Рейтинг</span><b style="color:#f59e0b">${work.rating}</b></div>` : ''}
                        <div class="pstat"><span>📅</span><span>Дата</span><b>${work.createdAt || '—'}</b></div>
                        <div class="pstat"><span>💬</span><span>Комментарии</span><b>${comments.length}</b></div>
                    </div>
                </div>

                ${isTeacher ? `
                <div class="sidebar-widget">
                    <div class="sw-title">Рейтинг</div>
                    ${_starPickerHtml(`rating-${id}`, work.rating)}
                    <button class="btn-sm btn-solid" style="width:100%;margin-top:10px" onclick="setWorkRatingFromPage(${id})">Сохранить</button>
                </div>` : ''}

                ${isOwner || isTeacher ? `
                <div class="sidebar-widget">
                    <div class="sw-title">Управление</div>
                    <div style="display:flex;flex-direction:column;gap:8px">
                        ${isOwner ? `<button class="btn-sm btn-ghost" style="width:100%" onclick="window.location.hash='#dashboard'">← Мои работы</button>` : ''}
                        ${isTeacher && work.status === 'pending' ? `
                            <button class="btn-sm btn-solid" style="background:var(--success);border:none;width:100%" onclick="approveWorkFromPage(${id})">✓ Одобрить</button>
                            <button class="btn-sm btn-ghost" style="color:var(--danger);border-color:rgba(220,38,38,.3);width:100%" onclick="rejectWorkFromPage(${id})">✗ Отклонить</button>
                        ` : ''}
                        ${isTeacher && work.status === 'published' ? `
                            <button class="btn-sm btn-ghost" style="color:var(--danger);border-color:rgba(220,38,38,.3);width:100%" onclick="revokeWorkFromPage(${id})">↩ Отозвать</button>
                        ` : ''}
                        ${isOwner && work.status !== 'published' ? `<button class="btn-sm btn-ghost" style="color:var(--danger);border-color:rgba(220,38,38,.3);width:100%" onclick="deleteWorkFromPage(${id})">Удалить работу</button>` : ''}
                    </div>
                </div>` : ''}
            </aside>

        </div>`;

    renderWorkPageComments(id);
    generateAvatars();
}

function renderWorkPageComments(workId) {
    const el = document.getElementById('work-comments-list');
    if (!el) return;
    const comments = DATA.getComments('work', workId);
    const session  = AUTH.getSession();
    if (!comments.length) {
        el.innerHTML = '<div style="color:var(--ink3);font-size:14px;padding:8px 0 16px">Комментариев пока нет.</div>';
        return;
    }
    el.innerHTML = comments.map(c => `
        <div class="work-comment">
            <div class="user-avatar ava work-comment-ava" data-name="${c.authorName}" data-uid="${c.userId}"></div>
            <div style="flex:1;min-width:0">
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                    <span style="font-weight:600;font-size:13px">${c.authorName}</span>
                    <span style="font-size:11px;color:var(--ink3)">${c.createdAt}</span>
                    ${session && (session.id === c.userId || AUTH.isAdmin()) ? `<button class="btn-xs" style="color:var(--danger);border-color:rgba(220,38,38,.3);margin-left:auto" onclick="deleteWorkPageComment(${c.id},${workId})">✕</button>` : ''}
                </div>
                <div style="font-size:14px;line-height:1.6">${c.text}</div>
            </div>
        </div>`).join('');
    generateAvatars();
}

function postWorkPageComment(workId) {
    const input   = document.getElementById('work-comment-input');
    const text    = input?.value.trim();
    if (!text) return;
    const session = AUTH.getSession();
    if (!session) return;
    DATA.addComment({ userId: session.id, authorName: session.name, targetType: 'work', targetId: workId, text });
    input.value = '';
    renderWorkPageComments(workId);
    // Update comment count in header
    const comments = DATA.getComments('work', workId);
    const labelEl = document.querySelector('#work-comments-section .work-section-label');
    if (labelEl) labelEl.innerHTML = `Комментарии <span style="color:var(--ink3);font-weight:400">(${comments.length})</span>`;
    const statEl = document.querySelector('.pstat b[data-comment]');
    showToast('Комментарий добавлен');
}

function deleteWorkPageComment(commentId, workId) {
    DATA.deleteComment(commentId);
    renderWorkPageComments(workId);
}

function setWorkRatingFromPage(id) {
    const val = parseFloat(document.getElementById(`rating-${id}`)?.value);
    if (!val || val < 1 || val > 5) { showToast('Выбери рейтинг от 1 до 5'); return; }
    DATA.updateWork(id, { rating: val });
    showToast(`Рейтинг ${val.toFixed(1)} сохранён`);
    initWorkPage(id);
}

function approveWorkFromPage(id) {
    const ratingEl = document.getElementById(`rating-${id}`);
    const rating   = ratingEl ? parseFloat(ratingEl.value) || null : null;
    DATA.updateWork(id, { status: 'published', rating });
    showToast('Работа одобрена');
    initWorkPage(id);
}

function revokeWorkFromPage(id) {
    DATA.updateWork(id, { status: 'pending' });
    showToast('Работа возвращена на проверку');
    initWorkPage(id);
}

function rejectWorkFromPage(id) {
    DATA.updateWork(id, { status: 'rejected' });
    showToast('Работа отклонена');
    initWorkPage(id);
}

function deleteWorkFromPage(id) {
    if (!confirm('Удалить работу?')) return;
    DATA.deleteWork(id);
    history.back();
}

// ── SETTINGS PAGE ─────────────────────────────────────────────────────────────

function initSettingsPage() {
    // SPA tab switching
    document.querySelectorAll('.sn-item[data-stab]').forEach(item => {
        item.addEventListener('click', () => {
            const tabId = item.getAttribute('data-stab');
            document.querySelectorAll('.sn-item[data-stab]').forEach(n => n.classList.remove('on'));
            item.classList.add('on');
            document.querySelectorAll('.settings-main > div[id]').forEach(panel => {
                panel.style.display = panel.id === tabId ? '' : 'none';
            });
            if (tabId === 'st-profile') renderSettingsProfile();
        });
    });
    syncSettingsUI();
}

function _spInput(style='') {
    return `padding:6px 10px;font-size:13px;border:1px solid var(--line2);border-radius:var(--radius);background:var(--white);color:var(--ink);${style}`;
}

function _spVerifyItem(type, index, item, opts) {
    const status = item.status || 'none';
    const docs   = item.documents || [];
    const statusInfo = {
        none:     { label: '',              cls: '',          icon: '' },
        pending:  { label: 'На проверке',   cls: 'st-review', icon: '⏳' },
        verified: { label: 'Подтверждено',  cls: 'st-pub',    icon: '✓' },
        rejected: { label: 'Отклонено',     cls: 'st-rejected',icon: '✕' }
    }[status] || { label: '', cls: '', icon: '' };

    const canSubmit = status === 'none' || status === 'rejected';
    const isPending = status === 'pending';
    const isVerified = status === 'verified';

    const docsHtml = docs.map((d, di) => {
        const isImg = d.type && d.type.startsWith('image/');
        return `<div class="verif-doc-chip">
            ${isImg && d.dataUrl ? `<img src="${d.dataUrl}" style="width:20px;height:20px;object-fit:cover;border-radius:3px;flex-shrink:0">` : '<span style="font-size:14px">📄</span>'}
            <span class="verif-doc-name">${d.name}</span>
            <span style="color:var(--ink3);font-size:10px">${d.size}</span>
            ${!isVerified ? `<button onclick="removeVerifDoc('${type}',${index},${di})" style="background:none;border:none;cursor:pointer;color:var(--ink3);padding:0;line-height:1;font-size:12px">✕</button>` : ''}
        </div>`;
    }).join('');

    return `<div class="sp-verify-item" id="sp-${type}-${index}">
        <div class="sp-verify-top">
            ${opts.fields}
            ${statusInfo.label ? `<span class="draft-status ${statusInfo.cls}" style="flex-shrink:0">${statusInfo.icon} ${statusInfo.label}</span>` : ''}
            ${opts.removeBtn}
        </div>
        <div class="sp-verify-docs">
            <div class="verif-docs-row" id="verif-docs-${type}-${index}">${docsHtml}</div>
            ${!isVerified ? `<label class="verif-upload-btn">
                📎 Добавить документ
                <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif" style="display:none" onchange="addVerifDoc(event,'${type}',${index})">
            </label>` : ''}
        </div>
        ${item.verifierNote ? `<div class="verif-teacher-note"><span style="font-weight:600">${status === 'rejected' ? '✕' : '💬'} Учитель:</span> ${item.verifierNote}</div>` : ''}
        <div class="sp-verify-footer">
            ${canSubmit ? `<button class="btn-xs" onclick="submitVerifItem('${type}',${index})" ${docs.length === 0 ? '' : ''}>
                ${status === 'rejected' ? '↩ Отправить повторно' : '📤 Отправить на проверку'}
            </button>` : ''}
            ${isPending ? `<span style="font-size:12px;color:var(--ink3)">⏳ Ожидает проверки учителя</span>
                <button class="btn-xs" onclick="cancelVerifItem('${type}',${index})">Отозвать</button>` : ''}
            ${isVerified ? `<span style="font-size:12px;color:var(--success);font-weight:600">✓ Подтверждено учителем</span>` : ''}
        </div>
    </div>`;
}

function renderSettingsProfile() {
    const el = document.getElementById('st-profile-form');
    if (!el) return;
    const session = AUTH.getSession();
    if (!session) {
        el.innerHTML = '<div style="color:var(--ink3);padding:20px 0">Войдите, чтобы редактировать профиль.</div>';
        return;
    }
    const profile = DATA.getProfile(session.id);
    const skills  = profile.skills || [];
    const links   = profile.links  || [];

    // Build avatar preview HTML
    const avaHtml = profile.avatar
        ? `<img src="${profile.avatar}" class="sp-ava-img" alt="avatar">`
        : `<div class="sp-ava-initials">${_avaInitials(session.name)}</div>`;

    el.innerHTML = `
        <div class="settings-card">
            <div class="settings-card-header">Фото профиля</div>
            <div class="settings-card-body">
                <div class="sp-ava-wrap">
                    <div class="sp-ava" id="sp-ava-preview" style="${profile.avatar ? '' : `background:${_avaColor(session.name)}`}" onclick="document.getElementById('sp-ava-input').click()">
                        ${avaHtml}
                        <div class="sp-ava-overlay">Изменить</div>
                    </div>
                    <div class="sp-ava-actions">
                        <input type="file" id="sp-ava-input" accept="image/*" style="display:none" onchange="handleAvatarUpload(event)">
                        <button class="btn-sm btn-ghost" onclick="document.getElementById('sp-ava-input').click()">Загрузить фото</button>
                        ${profile.avatar ? `<button class="btn-sm btn-ghost" style="color:var(--danger);border-color:rgba(220,38,38,.3)" onclick="removeAvatar()">Удалить</button>` : ''}
                        <div style="font-size:12px;color:var(--ink3);margin-top:4px">JPG, PNG или GIF · до 2 МБ</div>
                    </div>
                </div>
            </div>
        </div>

        <div class="settings-card">
            <div class="settings-card-header">Основная информация</div>
            <div class="settings-card-body" style="display:flex;flex-direction:column;gap:12px">
                <div class="field" style="margin:0"><label>Имя и фамилия</label><input id="sp-name"  type="text" value="${session.name}" placeholder="Алибек Сатов"></div>
                <div class="field" style="margin:0"><label>Класс</label><input id="sp-grade" type="text" value="${profile.grade||''}" placeholder="11 класс"></div>
                <div class="field" style="margin:0"><label>Специализация</label><input id="sp-spec"  type="text" value="${profile.specialization||''}" placeholder="ИТ и математика"></div>
                <div class="field-row" style="margin:0">
                    <div class="field" style="margin:0"><label>Город</label><input id="sp-city" type="text" value="${profile.city||''}" placeholder="Алматы"></div>
                    <div class="field" style="margin:0"><label>Целевой вуз</label><input id="sp-uni"  type="text" value="${profile.targetUniversity||''}" placeholder="MIT, NU..."></div>
                </div>
                <div class="field" style="margin:0"><label>О себе</label><textarea id="sp-bio" rows="4" placeholder="Расскажи о себе...">${profile.bio||''}</textarea></div>
            </div>
        </div>

        <div class="settings-card">
            <div class="settings-card-header">Ссылки на ресурсы</div>
            <div class="settings-card-body">
                <div id="sp-links" style="display:flex;flex-direction:column;gap:10px;margin-bottom:12px">
                    ${links.map((l, i) => `
                        <div class="sp-link-row" data-idx="${i}">
                            <select onchange="updateSpLink(${i},'platform',this.value)" style="${_spInput('width:130px;flex-shrink:0')}">
                                ${Object.entries(SOCIAL).map(([k,v]) => `<option value="${k}"${l.platform===k?' selected':''}>${v.label}</option>`).join('')}
                            </select>
                            <input type="text" value="${l.url||''}" onchange="updateSpLink(${i},'url',this.value)" placeholder="https://..." style="${_spInput('flex:1;min-width:0')}">
                            <input type="text" value="${l.label||''}" onchange="updateSpLink(${i},'label',this.value)" placeholder="Подпись (необяз.)" style="${_spInput('width:130px;flex-shrink:0')}">
                            <button class="btn-xs" onclick="removeSpLink(${i})" style="color:var(--danger);border-color:rgba(220,38,38,.3);flex-shrink:0">✕</button>
                        </div>`).join('')}
                </div>
                <button class="btn-xs" onclick="addSpLink()">+ Добавить ссылку</button>
            </div>
        </div>

        <div class="settings-card">
            <div class="settings-card-header">Навыки</div>
            <div class="settings-card-body">
                <div id="sp-skills" style="display:flex;flex-direction:column;gap:12px;margin-bottom:12px">
                    ${skills.map((s, i) => _spVerifyItem('skill', i, s, {
                        fields: `
                            <input type="text" value="${s.name}" onchange="updateSpSkill(${i},'name',this.value)" placeholder="Название навыка" style="${_spInput('flex:1')}">
                            <input type="number" value="${s.level}" onchange="updateSpSkill(${i},'level',+this.value)" min="0" max="100" style="${_spInput('width:64px;flex-shrink:0')}">`,
                        removeBtn: `<button class="btn-xs" onclick="removeSpSkill(${i})" style="color:var(--danger);border-color:rgba(220,38,38,.3);flex-shrink:0">✕</button>`
                    })).join('')}
                </div>
                <button class="btn-xs" onclick="addSpSkill()">+ Добавить навык</button>
            </div>
        </div>

        <div class="settings-card">
            <div class="settings-card-header">Достижения</div>
            <div class="settings-card-body">
                <div id="sp-achievements" style="display:flex;flex-direction:column;gap:12px;margin-bottom:12px">
                    ${(profile.achievements||[]).map((a, i) => _spVerifyItem('achieve', i, a, {
                        fields: `
                            <input type="text" value="${a.icon||'🏅'}" onchange="updateSpAchieve(${i},'icon',this.value)" placeholder="🏅" style="${_spInput('width:48px;text-align:center;flex-shrink:0')}">
                            <input type="text" value="${a.title||''}" onchange="updateSpAchieve(${i},'title',this.value)" placeholder="Название награды" style="${_spInput('flex:1')}">
                            <input type="text" value="${a.year||''}" onchange="updateSpAchieve(${i},'year',this.value)" placeholder="Год" style="${_spInput('width:80px;flex-shrink:0')}">`,
                        removeBtn: `<button class="btn-xs" onclick="removeSpAchieve(${i})" style="color:var(--danger);border-color:rgba(220,38,38,.3);flex-shrink:0">✕</button>`
                    })).join('')}
                </div>
                <button class="btn-xs" onclick="addSpAchieve()">+ Добавить достижение</button>
            </div>
        </div>

        <div class="settings-card">
            <div class="settings-card-header">Документы</div>
            <div class="settings-card-body">
                <div id="sp-docs" style="display:flex;flex-direction:column;gap:10px;margin-bottom:12px">
                    ${(profile.documents||[]).map((d, i) => `
                        <div class="sp-achieve-row">
                            <input type="text" value="${d.icon||'📄'}" onchange="updateSpDoc(${i},'icon',this.value)" placeholder="📄" style="${_spInput('width:48px;text-align:center')}">
                            <input type="text" value="${d.name||''}" onchange="updateSpDoc(${i},'name',this.value)" placeholder="Название документа" style="${_spInput('flex:1')}">
                            <input type="text" value="${d.type||''}" onchange="updateSpDoc(${i},'type',this.value)" placeholder="Тип (PDF...)" style="${_spInput('width:90px')}">
                            <input type="text" value="${d.size||''}" onchange="updateSpDoc(${i},'size',this.value)" placeholder="Размер" style="${_spInput('width:80px')}">
                            <button class="btn-xs" onclick="removeSpDoc(${i})" style="color:var(--danger);border-color:rgba(220,38,38,.3);flex-shrink:0">✕</button>
                        </div>`).join('')}
                </div>
                <button class="btn-xs" onclick="addSpDoc()">+ Добавить документ</button>
            </div>
        </div>

        <div class="settings-footer">
            <button class="btn-sm btn-ghost" onclick="renderSettingsProfile()">Отменить</button>
            <button class="btn-sm btn-solid" onclick="saveSettingsProfile()">Сохранить профиль</button>
        </div>`;
}

function updateSpLink(index, field, value) {
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.links = profile.links || [];
    if (profile.links[index]) {
        profile.links[index][field] = value;
        DATA.saveProfile(profile);
    }
}

function removeSpLink(index) {
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.links = profile.links || [];
    profile.links.splice(index, 1);
    DATA.saveProfile(profile);
    renderSettingsProfile();
}

function addSpLink() {
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.links = profile.links || [];
    profile.links.push({ platform: 'github', url: '', label: '' });
    DATA.saveProfile(profile);
    renderSettingsProfile();
    // Focus the new URL input
    setTimeout(() => {
        const rows = document.querySelectorAll('.sp-link-row');
        if (rows.length) {
            const lastUrl = rows[rows.length - 1].querySelector('input[type="text"]');
            if (lastUrl) lastUrl.focus();
        }
    }, 50);
}

function updateSpSkill(index, field, value) {
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);
    if (profile.skills && profile.skills[index]) {
        if (field === 'level') value = Math.min(100, Math.max(0, value));
        profile.skills[index][field] = value;
        DATA.saveProfile(profile);
    }
}

function removeSpSkill(index) {
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.skills.splice(index, 1);
    DATA.saveProfile(profile);
    renderSettingsProfile();
}

function addSpSkill() {
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.skills = profile.skills || [];
    profile.skills.push({ id: Date.now(), name: '', level: 80, status: 'none', documents: [], verifierNote: '' });
    DATA.saveProfile(profile);
    renderSettingsProfile();
    setTimeout(() => {
        const rows = document.querySelectorAll('#sp-skills .sp-verify-item');
        if (rows.length) rows[rows.length-1].querySelector('input[type="text"]')?.focus();
    }, 50);
}

function handleAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast('Файл слишком большой. Максимум 2 МБ'); return; }
    const reader = new FileReader();
    reader.onload = e => {
        const session = AUTH.getSession();
        if (!session) return;
        const profile = DATA.getProfile(session.id);
        profile.avatar = e.target.result;
        DATA.saveProfile(profile);
        renderSettingsProfile();
        // Refresh all visible avatars
        document.querySelectorAll(`.user-avatar[data-uid="${session.id}"], .ava[data-uid="${session.id}"]`).forEach(el => {
            delete el.dataset.avaSet;
            applyAvatar(el, session.id, session.name);
        });
        const profileAva = document.getElementById('profile-ava');
        if (profileAva) applyAvatar(profileAva, session.id, session.name);
        showToast('Фото профиля обновлено');
    };
    reader.readAsDataURL(file);
}

function removeAvatar() {
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.avatar = '';
    DATA.saveProfile(profile);
    renderSettingsProfile();
    document.querySelectorAll(`.user-avatar[data-uid="${session.id}"], .ava[data-uid="${session.id}"]`).forEach(el => {
        delete el.dataset.avaSet;
        applyAvatar(el, session.id, session.name);
    });
    const profileAva = document.getElementById('profile-ava');
    if (profileAva) applyAvatar(profileAva, session.id, session.name);
    showToast('Фото удалено');
}

// Achievements CRUD
function updateSpAchieve(index, field, value) {
    const session = AUTH.getSession(); if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.achievements = profile.achievements || [];
    if (profile.achievements[index]) { profile.achievements[index][field] = value; DATA.saveProfile(profile); }
}
function removeSpAchieve(index) {
    const session = AUTH.getSession(); if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.achievements = profile.achievements || [];
    profile.achievements.splice(index, 1);
    DATA.saveProfile(profile); renderSettingsProfile();
}
function addSpAchieve() {
    const session = AUTH.getSession(); if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.achievements = profile.achievements || [];
    profile.achievements.push({ id: Date.now(), icon: '🏅', title: '', year: new Date().getFullYear().toString(), status: 'none', documents: [], verifierNote: '' });
    DATA.saveProfile(profile); renderSettingsProfile();
    setTimeout(() => { const rows = document.querySelectorAll('.sp-achieve-row'); if (rows.length) rows[rows.length-1].querySelector('input[placeholder="Название награды"]')?.focus(); }, 50);
}

// Documents CRUD
function updateSpDoc(index, field, value) {
    const session = AUTH.getSession(); if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.documents = profile.documents || [];
    if (profile.documents[index]) { profile.documents[index][field] = value; DATA.saveProfile(profile); }
}
function removeSpDoc(index) {
    const session = AUTH.getSession(); if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.documents = profile.documents || [];
    profile.documents.splice(index, 1);
    DATA.saveProfile(profile); renderSettingsProfile();
}
function addSpDoc() {
    const session = AUTH.getSession(); if (!session) return;
    const profile = DATA.getProfile(session.id);
    profile.documents = profile.documents || [];
    profile.documents.push({ icon: '📄', name: '', type: 'PDF', size: '' });
    DATA.saveProfile(profile); renderSettingsProfile();
    setTimeout(() => { const rows = document.querySelectorAll('.sp-achieve-row'); if (rows.length) rows[rows.length-1].querySelector('input[placeholder="Название документа"]')?.focus(); }, 50);
}

// ── VERIFICATION ITEM FUNCTIONS ───────────────────────────────────────────────

const MAX_VERIF_DOC_SIZE = 1 * 1024 * 1024; // 1 MB
const MAX_VERIF_DOCS     = 5;

function addVerifDoc(event, type, index) {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > MAX_VERIF_DOC_SIZE) { showToast('Файл слишком большой. Максимум 1 МБ'); return; }
    const session = AUTH.getSession(); if (!session) return;
    const profile = DATA.getProfile(session.id);
    const arr     = type === 'achievement' ? profile.achievements : profile.skills;
    if (!arr || !arr[index]) return;
    arr[index].documents = arr[index].documents || [];
    if (arr[index].documents.length >= MAX_VERIF_DOCS) { showToast(`Максимум ${MAX_VERIF_DOCS} документов`); return; }

    const size = file.size < 1048576
        ? Math.round(file.size / 1024) + ' КБ'
        : (file.size / 1048576).toFixed(1) + ' МБ';

    const reader = new FileReader();
    reader.onload = e => {
        arr[index].documents.push({ name: file.name, size, type: file.type, dataUrl: e.target.result });
        DATA.saveProfile(profile);
        renderSettingsProfile();
        showToast('Документ добавлен');
    };
    reader.readAsDataURL(file);
}

function removeVerifDoc(type, index, docIndex) {
    const session = AUTH.getSession(); if (!session) return;
    const profile = DATA.getProfile(session.id);
    const arr     = type === 'achievement' ? profile.achievements : profile.skills;
    if (!arr || !arr[index]) return;
    arr[index].documents = arr[index].documents || [];
    arr[index].documents.splice(docIndex, 1);
    DATA.saveProfile(profile);
    renderSettingsProfile();
}

function submitVerifItem(type, index) {
    const session = AUTH.getSession(); if (!session) return;
    const profile = DATA.getProfile(session.id);
    const arr     = type === 'achievement' ? profile.achievements : profile.skills;
    if (!arr || !arr[index]) return;
    if (!arr[index].title && !arr[index].name) { showToast('Сначала заполни название'); return; }
    arr[index].status      = 'pending';
    arr[index].verifierNote = '';
    arr[index].submittedAt  = new Date().toISOString().slice(0, 10);
    DATA.saveProfile(profile);
    renderSettingsProfile();
    showToast('Отправлено на проверку');
}

function cancelVerifItem(type, index) {
    const session = AUTH.getSession(); if (!session) return;
    const profile = DATA.getProfile(session.id);
    const arr     = type === 'achievement' ? profile.achievements : profile.skills;
    if (!arr || !arr[index]) return;
    arr[index].status = 'none';
    DATA.saveProfile(profile);
    renderSettingsProfile();
    showToast('Заявка отозвана');
}

function saveSettingsProfile() {
    const session = AUTH.getSession();
    if (!session) return;
    const profile = DATA.getProfile(session.id);

    const newName = document.getElementById('sp-name')?.value.trim();
    if (newName && newName !== session.name) {
        AUTH.updateUser(session.id, { name: newName });
        renderNavRight();
    }

    profile.grade            = document.getElementById('sp-grade')?.value.trim() || '';
    profile.specialization   = document.getElementById('sp-spec')?.value.trim()  || '';
    profile.city             = document.getElementById('sp-city')?.value.trim()  || '';
    profile.targetUniversity = document.getElementById('sp-uni')?.value.trim()   || '';
    profile.bio              = document.getElementById('sp-bio')?.value.trim()   || '';

    // Sync link rows (platform is saved live via onchange; sync url+label on Save)
    document.querySelectorAll('.sp-link-row').forEach((row, i) => {
        if (!profile.links[i]) return;
        const inputs = row.querySelectorAll('input[type="text"]');
        if (inputs[0]) profile.links[i].url   = inputs[0].value.trim();
        if (inputs[1]) profile.links[i].label = inputs[1].value.trim();
    });
    // Remove empty links
    profile.links = (profile.links || []).filter(l => l.url);

    DATA.saveProfile(profile);
    showToast('Профиль сохранён');
}

// ── SETTINGS ──────────────────────────────────────────────────────────────────

function applySetting(type, value) {
    if (type === 'roundness') {
        document.body.classList.remove('round-sharp', 'round-soft', 'round-full');
        document.body.classList.add(`round-${value}`);
        localStorage.setItem('roundness', value);
    }
    syncSettingsUI();
}

function initSettingsToggles() {
    document.querySelectorAll('.toggle').forEach(toggle => {
        const row = toggle.closest('.toggle-row');
        if (!row) return;
        const labelText = row.querySelector('.toggle-label').innerText;
        const settingKey = getSettingKey(labelText);
        const isActive = localStorage.getItem(settingKey) === 'true';
        toggle.classList.toggle('on', isActive);
        toggle.onclick = () => {
            const newState = toggle.classList.toggle('on');
            localStorage.setItem(settingKey, newState);
            applySingleEffect(labelText, newState);
        };
    });
    syncSettingsUI();
}

function syncSettingsUI() {
    const currentRound = localStorage.getItem('roundness') || 'soft';
    document.querySelectorAll('.rp').forEach(r => {
        const isMatch = r.getAttribute('onclick')?.includes(`'${currentRound}'`);
        r.classList.toggle('on', !!isMatch);
    });
}

function getSettingKey(label) {
    if (label.includes('Показывать целевой')) return 'show-uni';
    if (label.includes('Анимации'))          return 'animations';
    return 'misc';
}

function applySingleEffect(label, isActive) {
    if (label.includes('Анимации'))       document.body.classList.toggle('no-animations', !isActive);
    if (label.includes('Показывать целевой')) {
        document.querySelectorAll('.uni-pill').forEach(p => p.style.display = isActive ? 'flex' : 'none');
    }
}

function applyGlobalStates() {
    const round = localStorage.getItem('roundness') || 'soft';
    document.body.classList.remove('round-sharp', 'round-soft', 'round-full');
    document.body.classList.add(`round-${round}`);
    const anims = localStorage.getItem('animations') !== 'false';
    document.body.classList.toggle('no-animations', !anims);
    const showUni = localStorage.getItem('show-uni') !== 'false';
    document.querySelectorAll('.uni-pill').forEach(p => p.style.display = showUni ? 'flex' : 'none');
}

function resetSettings() {
    ['roundness', 'show-uni', 'animations']
        .forEach(k => localStorage.removeItem(k));
    applyGlobalStates();
    initSettingsToggles();
    showToast('Настройки сброшены');
}

function saveSettings() {
    showToast('Настройки сохранены');
}


// ── GRAPHICS & UI ─────────────────────────────────────────────────────────────

function colorizeBadges() {
    document.querySelectorAll('.cbadge').forEach(badge => {
        const text = badge.innerText.toLowerCase().trim();
        badge.classList.remove('tag-tech', 'tag-science', 'tag-art', 'tag-essay', 'tag-social');
        if (text.includes('техно') || text.includes('it') || text.includes('прогр')) badge.classList.add('tag-tech');
        else if (text.includes('наук'))                  badge.classList.add('tag-science');
        else if (text.includes('искус') || text.includes('дизайн')) badge.classList.add('tag-art');
        else if (text.includes('соц')  || text.includes('волонт'))  badge.classList.add('tag-social');
    });
}

// ── AVATAR HELPERS ────────────────────────────────────────────────────────────

function _avaInitials(name) {
    return name.trim().split(/\s+/).map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';
}
function _avaColor(name) {
    let h = 0; for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
    return `hsl(${Math.abs(h) % 360},55%,42%)`;
}

// Apply avatar to a DOM element (sets bg-image or initials+color)
function applyAvatar(el, userId, name) {
    const profile = userId ? DATA.getProfile(+userId) : null;
    if (profile && profile.avatar) {
        el.style.backgroundImage = `url(${profile.avatar})`;
        el.style.backgroundSize  = 'cover';
        el.style.backgroundPosition = 'center';
        el.style.backgroundColor = 'transparent';
        el.innerText = '';
    } else {
        el.style.backgroundImage = '';
        el.style.backgroundSize  = '';
        el.style.backgroundPosition = '';
        el.style.backgroundColor = _avaColor(name || 'U');
        el.innerText = _avaInitials(name || 'U');
    }
}

function generateAvatars() {
    document.querySelectorAll('.user-avatar, .ava').forEach(el => {
        if (el.dataset.avaSet) return; // already processed
        const name   = el.getAttribute('data-name') || el.innerText || 'U';
        const userId = el.getAttribute('data-uid');
        applyAvatar(el, userId, name);
        el.dataset.avaSet = '1';
    });
}

function updateActiveTab(pageId) {
    document.querySelectorAll('.ntab').forEach(t => {
        const href = t.getAttribute('href') || '';
        t.classList.toggle('on', href === '#' + pageId);
    });
}

function renderNavRight() {
    const navRight  = document.getElementById('nav-right');
    const adminTab  = document.getElementById('nav-admin');
    if (!navRight) return;

    const session = AUTH.getSession();
    if (adminTab) {
        if (AUTH.isAdmin()) {
            adminTab.style.removeProperty('display');
        } else {
            adminTab.style.display = 'none';
        }
    }

    if (!session) {
        navRight.innerHTML = `<a href="#auth" class="btn-sm btn-solid" style="text-decoration:none">Войти</a>`;
    } else {
        const roleLabel = { admin: '🛡️ Администратор', teacher: '📋 Учитель', user: '👤 Ученик' }[session.role] || '👤 Пользователь';
        navRight.innerHTML = `
            <div style="display:flex;align-items:center;gap:10px">
                <div style="text-align:right;line-height:1.3">
                    <div style="font-size:13px;font-weight:600">${session.name}</div>
                    <div style="font-size:11px;color:var(--ink3)">${roleLabel}</div>
                </div>
                <div class="nav-ava user-avatar ava" data-uid="${session.id}" data-name="${session.name}" style="width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;cursor:pointer;flex-shrink:0"></div>
                <button class="btn-sm btn-ghost" onclick="AUTH.logout()">Выйти</button>
            </div>`;
    }
}

// ── TOAST ─────────────────────────────────────────────────────────────────────

function showToast(message) {
    let toast = document.getElementById('global-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'global-toast';
        toast.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:var(--ink);color:#fff;padding:12px 24px;border-radius:var(--radius-lg);font-size:14px;z-index:9999;opacity:0;transition:opacity 0.3s;pointer-events:none;white-space:nowrap';
        document.body.appendChild(toast);
    }
    toast.innerText = message;
    toast.style.opacity = '1';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.style.opacity = '0'; }, 3000);
}

// ── UPLOAD: CATEGORY / DRAG-DROP / CHECKLIST ──────────────────────────────────

function setCat(element) {
    document.querySelectorAll('.cat-opt').forEach(c => c.classList.remove('on'));
    element.classList.add('on');
}

function handleDrag(event, isOver) {
    event.preventDefault();
    const zone = document.getElementById('dropZone');
    if (zone) zone.classList.toggle('drag-over', isOver);
}

function handleDrop(event) {
    event.preventDefault();
    const zone = document.getElementById('dropZone');
    if (zone) zone.classList.remove('drag-over');
    addFiles(event.dataTransfer.files);
}

// Allowed MIME types and their display icons
const ALLOWED_FILE_TYPES = {
    'application/pdf':                                          { icon: '📕', label: 'PDF' },
    'application/msword':                                       { icon: '📝', label: 'DOC' },
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { icon: '📝', label: 'DOCX' },
    'application/vnd.ms-powerpoint':                           { icon: '📊', label: 'PPT' },
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': { icon: '📊', label: 'PPTX' },
    'application/vnd.ms-excel':                                { icon: '📈', label: 'XLS' },
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { icon: '📈', label: 'XLSX' },
    'image/jpeg':  { icon: '🖼', label: 'JPG' },
    'image/png':   { icon: '🖼', label: 'PNG' },
    'image/gif':   { icon: '🖼', label: 'GIF' },
    'image/webp':  { icon: '🖼', label: 'WEBP' },
    'application/zip':              { icon: '🗜', label: 'ZIP' },
    'application/x-zip-compressed': { icon: '🗜', label: 'ZIP' },
    'text/plain':  { icon: '📄', label: 'TXT' },
};
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 МБ

function addFiles(files) {
    const fileList = document.getElementById('fileList');
    if (!fileList) return;
    Array.from(files).forEach(file => {
        // Type check
        if (!ALLOWED_FILE_TYPES[file.type]) {
            showToast(`Файл «${file.name}» — недопустимый тип (${file.type || 'неизвестный'})`);
            return;
        }
        // Size check
        if (file.size > MAX_FILE_SIZE) {
            showToast(`Файл «${file.name}» слишком большой. Максимум 50 МБ`);
            return;
        }
        const typeInfo = ALLOWED_FILE_TYPES[file.type];
        const size = file.size < 1048576
            ? Math.round(file.size / 1024) + ' КБ'
            : (file.size / 1048576).toFixed(1) + ' МБ';
        const item = document.createElement('div');
        item.className = 'file-item';
        item.innerHTML = `<span>${typeInfo.icon}</span><span class="file-item-name">${file.name}</span><span style="color:var(--ink3);font-size:11px">${size}</span><span class="file-remove" onclick="this.parentElement.remove()">✕</span>`;
        fileList.appendChild(item);
    });
}

function toggleSchk(element) {
    element.classList.toggle('on');
}

// ── AUTH PAGE ─────────────────────────────────────────────────────────────────

function initAuthPage() {}

function switchAuthTab(tab, el) {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('on'));
    el.classList.add('on');
    document.getElementById('auth-login').style.display    = tab === 'login'    ? 'block' : 'none';
    document.getElementById('auth-register').style.display = tab === 'register' ? 'block' : 'none';
}

function doLogin() {
    const email = document.getElementById('login-email').value.trim();
    const pass  = document.getElementById('login-pass').value;
    const errEl = document.getElementById('login-error');
    errEl.style.display = 'none';
    if (!email || !pass) { errEl.innerText = 'Заполни все поля'; errEl.style.display = 'block'; return; }
    const result = AUTH.login(email, pass);
    if (result.success) { renderNavRight(); window.location.hash = '#home'; }
    else { errEl.innerText = result.error; errEl.style.display = 'block'; }
}

function doRegister() {
    const name  = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const pass  = document.getElementById('reg-pass').value;
    const pass2 = document.getElementById('reg-pass2').value;
    const errEl = document.getElementById('reg-error');
    errEl.style.display = 'none';
    if (!name || !email || !pass) { errEl.innerText = 'Заполни все поля'; errEl.style.display = 'block'; return; }
    if (pass.length < 6)          { errEl.innerText = 'Пароль минимум 6 символов'; errEl.style.display = 'block'; return; }
    if (pass !== pass2)           { errEl.innerText = 'Пароли не совпадают'; errEl.style.display = 'block'; return; }
    const result = AUTH.register(name, email, pass);
    if (result.success) { renderNavRight(); window.location.hash = '#home'; }
    else { errEl.innerText = result.error; errEl.style.display = 'block'; }
}

// ── ADMIN PAGE ────────────────────────────────────────────────────────────────

function setAdminTab(el, tabId) {
    document.querySelectorAll('.dash-nav-item[data-stab]').forEach(i => i.classList.remove('on'));
    el.classList.add('on');
    document.querySelectorAll('#page-admin .teacher-main > div[id^="at-"]').forEach(p => p.style.display = 'none');
    const panel = document.getElementById(tabId);
    if (panel) panel.style.display = '';
    if (tabId === 'at-users')   renderAdminUsers();
    if (tabId === 'at-content') renderAdminContent();
    if (tabId === 'at-stats')   renderAdminStats();
    if (tabId === 'at-system')  renderAdminSystem();
}

function initAdminPage() {
    if (!AUTH.isAdmin()) {
        const main = document.querySelector('.teacher-main');
        if (main) main.innerHTML = '<div style="padding:60px;text-align:center;color:var(--danger)"><div style="font-size:32px;margin-bottom:12px">🚫</div><b>Доступ запрещён</b></div>';
        return;
    }
    renderAdminUsers();
}

// ── Users tab ─────────────────────────────────────────────────────────────────

function renderAdminUsers(filter) {
    const allUsers = AUTH.getUsers();
    const query    = (filter ?? document.getElementById('at-user-search')?.value ?? '').toLowerCase();
    const users    = query ? allUsers.filter(u => u.name.toLowerCase().includes(query) || u.email.toLowerCase().includes(query)) : allUsers;
    const me       = AUTH.getSession();
    const subEl    = document.getElementById('at-users-sub');
    if (subEl) subEl.textContent = `${allUsers.length} пользователей · ${allUsers.filter(u=>u.banned).length} заблокировано`;
    const roleStyle = { user: 'st-pub', teacher: 'st-review', admin: 'st-draft' };
    const el = document.getElementById('at-users-table');
    if (!el) return;
    el.innerHTML = users.length ? users.map(u => {
        const profile  = DATA.getProfile(u.id);
        const works    = DATA.getWorksByUser(u.id);
        const isMe     = u.id === me.id;
        const roleInfo = AUTH.ROLES[u.role] || { label: u.role, icon: '👤' };
        return `<div class="admin-user-row${u.banned ? ' banned' : ''}">
            <div class="admin-user-info">
                <div class="user-avatar ava" data-uid="${u.id}" data-name="${u.name}" style="width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:700;flex-shrink:0"></div>
                <div>
                    <div style="font-size:13px;font-weight:600">${u.name}${isMe ? ' <span style="font-size:10px;color:var(--ink3)">(вы)</span>' : ''}${u.banned ? ' <span style="font-size:10px;color:var(--danger);font-weight:700">🚫 Заблокирован</span>' : ''}</div>
                    <div style="font-size:12px;color:var(--ink3)">${u.email}</div>
                    <div style="font-size:11px;color:var(--ink3);margin-top:1px">Зарегистрирован: ${u.createdAt}${profile.city ? ' · ' + profile.city : ''} · Работ: ${works.length}</div>
                    ${u.banned && u.banReason ? `<div style="font-size:11px;color:var(--danger);margin-top:2px">Причина: ${u.banReason}</div>` : ''}
                </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <span class="draft-status ${roleStyle[u.role] || 'st-pub'}">${roleInfo.icon} ${roleInfo.label}</span>
                ${!isMe ? `
                    <select class="btn-xs" onchange="adminSetRole(${u.id},this.value)" style="cursor:pointer">
                        ${Object.entries(AUTH.ROLES).map(([r,info]) => `<option value="${r}" ${u.role===r?'selected':''}>${info.icon} ${info.label}</option>`).join('')}
                    </select>
                    ${u.banned
                        ? `<button class="btn-xs" style="color:var(--success);border-color:rgba(22,163,74,.3)" onclick="adminUnban(${u.id})">✓ Разблокировать</button>`
                        : `<button class="btn-xs" style="color:var(--warning);border-color:rgba(245,158,11,.3)" onclick="adminBan(${u.id})">🚫 Заблокировать</button>`}
                    <button class="btn-xs" style="color:var(--danger);border-color:rgba(220,38,38,.3)" onclick="adminRemoveUser(${u.id})">Удалить</button>
                ` : ''}
            </div>
        </div>`;
    }).join('') : '<div style="padding:32px;text-align:center;color:var(--ink3)">Пользователи не найдены</div>';
    generateAvatars();
}

function adminFilterUsers() {
    renderAdminUsers();
}

function adminShowCreateUser() {
    const form = document.getElementById('at-create-user-form');
    if (form) form.style.display = form.style.display === 'none' ? '' : 'none';
}
function adminHideCreateUser() {
    const form = document.getElementById('at-create-user-form');
    if (form) form.style.display = 'none';
}

function adminCreateUser() {
    const name  = document.getElementById('cu-name')?.value.trim();
    const email = document.getElementById('cu-email')?.value.trim();
    const pass  = document.getElementById('cu-pass')?.value;
    const role  = document.getElementById('cu-role')?.value || 'user';
    const errEl = document.getElementById('cu-error');
    errEl.style.display = 'none';
    if (!name || !email || !pass) { errEl.innerText = 'Заполни все поля'; errEl.style.display = 'block'; return; }
    if (pass.length < 6) { errEl.innerText = 'Пароль минимум 6 символов'; errEl.style.display = 'block'; return; }
    const result = AUTH.register(name, email, pass);
    if (!result.success) { errEl.innerText = result.error; errEl.style.display = 'block'; return; }
    AUTH.updateUser(result.user.id, { role });
    adminHideCreateUser();
    ['cu-name','cu-email','cu-pass'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    renderAdminUsers();
    showToast(`Пользователь создан: ${name}`);
}

function adminSetRole(id, role) {
    AUTH.updateUser(id, { role });
    renderAdminUsers();
    const roleInfo = AUTH.ROLES[role] || { label: role };
    showToast(`Роль изменена: ${roleInfo.label}`);
}

function adminBan(id) {
    const reason = prompt('Причина блокировки (необязательно):') ?? '';
    if (reason === null) return; // cancelled
    AUTH.banUser(id, reason);
    renderAdminUsers();
    showToast('Пользователь заблокирован');
}

function adminUnban(id) {
    AUTH.unbanUser(id);
    renderAdminUsers();
    showToast('Пользователь разблокирован');
}

function adminRemoveUser(id) {
    if (!confirm('Удалить пользователя? Это действие необратимо.')) return;
    AUTH.deleteUser(id);
    renderAdminUsers();
    showToast('Пользователь удалён');
}

// ── Content tab ───────────────────────────────────────────────────────────────

function renderAdminContent() {
    const el     = document.getElementById('at-content-list');
    if (!el) return;
    const filter = document.getElementById('at-content-filter')?.value || 'all';
    const works  = filter === 'all' ? DATA.getWorks() : DATA.getWorks().filter(w => w.status === filter);
    const statusMap = { published: 'st-pub', pending: 'st-review', draft: 'st-draft', rejected: 'st-rejected' };
    const statusLabel = { published: 'Опубликовано', pending: 'На проверке', draft: 'Черновик', rejected: 'Отклонено' };
    el.innerHTML = works.length ? works.map(w => {
        const cat = DATA.CATS[w.category] || { label: w.category, icon: '📁', cls: 'ct' };
        return `<div class="admin-user-row">
            <div class="admin-user-info" style="flex:1;min-width:0">
                <span class="cbadge ${cat.cls}" style="flex-shrink:0">${cat.icon}</span>
                <div style="min-width:0">
                    <div style="font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${w.title}</div>
                    <div style="font-size:12px;color:var(--ink3)">${w.authorName} · ${w.createdAt}</div>
                </div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;flex-shrink:0">
                <span class="draft-status ${statusMap[w.status]||'st-draft'}">${statusLabel[w.status]||w.status}</span>
                <button class="btn-xs" onclick="window.location.hash='#work/${w.id}'">Открыть</button>
                <button class="btn-xs" style="color:var(--danger);border-color:rgba(220,38,38,.3)" onclick="adminDeleteWork(${w.id})">Удалить</button>
            </div>
        </div>`;
    }).join('') : '<div style="padding:32px;text-align:center;color:var(--ink3)">Нет работ</div>';
}

function adminDeleteWork(id) {
    if (!confirm('Удалить работу?')) return;
    DATA.deleteWork(id);
    renderAdminContent();
    showToast('Работа удалена');
}

// ── Stats tab ─────────────────────────────────────────────────────────────────

function renderAdminStats() {
    const el = document.getElementById('at-stats-content');
    if (!el) return;
    const users    = AUTH.getUsers();
    const allWorks = DATA.getWorks();
    const pub      = allWorks.filter(w => w.status === 'published');
    const pend     = allWorks.filter(w => w.status === 'pending');
    const rej      = allWorks.filter(w => w.status === 'rejected');
    const draft    = allWorks.filter(w => w.status === 'draft');
    const views    = pub.reduce((s,w) => s + (w.views||0), 0);
    const comments = JSON.parse(localStorage.getItem('folio_comments') || '[]').length;
    const byCat    = {};
    allWorks.forEach(w => { byCat[w.category] = (byCat[w.category]||0) + 1; });
    const catRows = Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([k,n]) => {
        const cat = DATA.CATS[k]||{label:k,icon:'📁'};
        const pct = allWorks.length ? Math.round(n/allWorks.length*100) : 0;
        return `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)">
            <span style="min-width:130px;font-size:13px">${cat.icon} ${cat.label}</span>
            <div style="flex:1;background:var(--bg2);border-radius:4px;height:8px;overflow:hidden"><div style="width:${pct}%;background:var(--accent);height:100%;border-radius:4px"></div></div>
            <span style="font-size:12px;color:var(--ink3);min-width:32px;text-align:right">${n}</span>
        </div>`;
    }).join('');
    const topAuthors = Object.entries(allWorks.reduce((acc,w) => { acc[w.authorName] = (acc[w.authorName]||0)+1; return acc; }, {}))
        .sort((a,b)=>b[1]-a[1]).slice(0,5);
    el.innerHTML = `
        <div class="metrics-grid" style="margin-bottom:20px">
            <div class="metric"><div class="metric-label">Пользователей</div><div class="metric-val">${users.length}</div></div>
            <div class="metric"><div class="metric-label">Учеников</div><div class="metric-val">${users.filter(u=>u.role==='user').length}</div></div>
            <div class="metric"><div class="metric-label">Учителей</div><div class="metric-val">${users.filter(u=>u.role==='teacher').length}</div></div>
            <div class="metric"><div class="metric-label">Заблокировано</div><div class="metric-val" style="color:var(--danger)">${users.filter(u=>u.banned).length}</div></div>
            <div class="metric"><div class="metric-label">Всего работ</div><div class="metric-val">${allWorks.length}</div></div>
            <div class="metric"><div class="metric-label">Опубликовано</div><div class="metric-val" style="color:var(--success)">${pub.length}</div></div>
            <div class="metric"><div class="metric-label">На проверке</div><div class="metric-val" style="color:var(--warning)">${pend.length}</div></div>
            <div class="metric"><div class="metric-label">Просмотров</div><div class="metric-val">${views.toLocaleString('ru')}</div></div>
            <div class="metric"><div class="metric-label">Комментариев</div><div class="metric-val">${comments}</div></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;flex-wrap:wrap">
            <div class="dash-card"><div style="font-weight:600;margin-bottom:12px;font-size:14px">По категориям</div>${catRows||'<div style="color:var(--ink3);font-size:13px">Нет данных</div>'}</div>
            <div class="dash-card"><div style="font-weight:600;margin-bottom:12px;font-size:14px">Топ авторов</div>${topAuthors.map(([name,count]) => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line);font-size:13px"><span>${name}</span><b>${count}</b></div>`).join('')||'<div style="color:var(--ink3);font-size:13px">Нет данных</div>'}</div>
        </div>`;
}

// ── System tab ────────────────────────────────────────────────────────────────

function renderAdminSystem() {
    const el = document.getElementById('at-system-content');
    if (!el) return;
    const usersSize    = (localStorage.getItem('folio_users')    || '').length;
    const worksSize    = (localStorage.getItem('folio_works')    || '').length;
    const profilesSize = (localStorage.getItem('folio_profiles') || '').length;
    const commentsSize = (localStorage.getItem('folio_comments') || '').length;
    const totalKb      = ((usersSize + worksSize + profilesSize + commentsSize) / 1024).toFixed(1);
    el.innerHTML = `
        <div class="settings-card" style="margin-bottom:16px">
            <div class="settings-card-header">Хранилище данных</div>
            <div class="settings-card-body">
                <div class="profile-stats-list">
                    <div class="pstat"><span>👥</span><span>Пользователи</span><b>${(usersSize/1024).toFixed(1)} КБ</b></div>
                    <div class="pstat"><span>📁</span><span>Работы</span><b>${(worksSize/1024).toFixed(1)} КБ</b></div>
                    <div class="pstat"><span>👤</span><span>Профили</span><b>${(profilesSize/1024).toFixed(1)} КБ</b></div>
                    <div class="pstat"><span>💬</span><span>Комментарии</span><b>${(commentsSize/1024).toFixed(1)} КБ</b></div>
                    <div class="pstat" style="border-top:1px solid var(--line);padding-top:8px;margin-top:4px"><span>📦</span><span><b>Итого</b></span><b>${totalKb} КБ</b></div>
                </div>
            </div>
        </div>
        <div class="settings-card">
            <div class="settings-card-header">Опасная зона</div>
            <div class="settings-card-body" style="display:flex;flex-direction:column;gap:10px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
                    <div><div style="font-weight:600;font-size:13px">Удалить все работы</div><div style="font-size:12px;color:var(--ink3)">Безвозвратно удалит все работы пользователей</div></div>
                    <button class="btn-sm btn-ghost" style="color:var(--danger);border-color:rgba(220,38,38,.3);flex-shrink:0" onclick="adminClearWorks()">Очистить работы</button>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
                    <div><div style="font-weight:600;font-size:13px">Удалить все комментарии</div><div style="font-size:12px;color:var(--ink3)">Очистит все комментарии на платформе</div></div>
                    <button class="btn-sm btn-ghost" style="color:var(--danger);border-color:rgba(220,38,38,.3);flex-shrink:0" onclick="adminClearComments()">Очистить комментарии</button>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
                    <div><div style="font-weight:600;font-size:13px">Сбросить все данные</div><div style="font-size:12px;color:var(--ink3)">Полный сброс: пользователи, работы, профили, комментарии</div></div>
                    <button class="btn-sm btn-ghost" style="color:var(--danger);border-color:rgba(220,38,38,.3);flex-shrink:0" onclick="adminFullReset()">Сбросить всё</button>
                </div>
            </div>
        </div>`;
}

function adminClearWorks() {
    if (!confirm('Удалить все работы? Это действие необратимо.')) return;
    localStorage.removeItem('folio_works');
    renderAdminSystem();
    showToast('Все работы удалены');
}
function adminClearComments() {
    if (!confirm('Удалить все комментарии?')) return;
    localStorage.removeItem('folio_comments');
    renderAdminSystem();
    showToast('Все комментарии удалены');
}
function adminFullReset() {
    if (!confirm('Сбросить ВСЕ данные платформы? Это необратимо!')) return;
    if (!confirm('Вы уверены? Все пользователи, работы и профили будут удалены.')) return;
    ['folio_users','folio_works','folio_profiles','folio_comments','folio_session'].forEach(k => localStorage.removeItem(k));
    showToast('Данные сброшены. Перезагрузка...');
    setTimeout(() => window.location.reload(), 1000);
}

// Legacy stubs (kept for backward compat with old HTML)
function showCreateAdmin() { adminShowCreateUser(); }
function createAdmin() { adminCreateUser(); }
function renderAdminMetrics() {}
function renderUsersTable() {}

// ── BOOTSTRAP ─────────────────────────────────────────────────────────────────

window.addEventListener('hashchange', () => goPage(window.location.hash));

document.addEventListener('DOMContentLoaded', () => {
    AUTH.seedUsers();
    DATA.seed();
    applyGlobalStates();
    renderNavRight();
    const initialHash = window.location.hash || '#home';
    goPage(initialHash);
});
