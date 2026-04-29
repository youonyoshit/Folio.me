const DATA = (() => {
    const WORKS_KEY    = 'folio_works';
    const PROFILES_KEY = 'folio_profiles';

    const CATS = {
        tech:        { label: 'Технологии', cls: 'ct',   icon: '💻' },
        science:     { label: 'Наука',      cls: 'cs',   icon: '🔬' },
        art:         { label: 'Искусство',  cls: 'ca',   icon: '🎨' },
        essay:       { label: 'Эссе',       cls: 'ce',   icon: '✍️'  },
        social:      { label: 'Соцпроект',  cls: 'cso',  icon: '🤝' },
        achievement: { label: 'Достижение', cls: 'cach', icon: '🏅' }
    };

    const SECTION_LABELS = {
        works: 'Проект', achievements: 'Достижения',
        documents: 'Документы', essays: 'Эссе'
    };

    // ── SEED / MIGRATION ──────────────────────────────────────────────────────
    function seed() {
        // Clear legacy fake works (ids 1001–1006) if they exist in localStorage
        const works = getWorks();
        const fakeIds = new Set([1001, 1002, 1003, 1004, 1005, 1006]);
        const hasFake = works.some(w => fakeIds.has(w.id));
        if (hasFake) {
            _save(works.filter(w => !fakeIds.has(w.id)));
        }
        // Clear legacy fake profiles (userId 2 seeded profile with skills/achievements)
        const profiles = getProfiles();
        const fakeProfiles = profiles.filter(p => p.userId === 2 && Array.isArray(p.skills) && p.skills.length > 0 && p.skills[0].name === 'Python');
        if (fakeProfiles.length) {
            _saveProf(profiles.filter(p => !(p.userId === 2 && Array.isArray(p.skills) && p.skills.length > 0 && p.skills[0].name === 'Python')));
        }
    }

    // ── WORKS ─────────────────────────────────────────────────────────────────
    function getWorks()          { return JSON.parse(localStorage.getItem(WORKS_KEY) || '[]'); }
    function _save(works)        { localStorage.setItem(WORKS_KEY, JSON.stringify(works)); }
    function getPublishedWorks() { return getWorks().filter(w => w.status === 'published'); }
    function getWorksByUser(uid) { return getWorks().filter(w => w.userId === uid); }
    function getPendingWorks()   { return getWorks().filter(w => w.status === 'pending'); }

    function addWork(work) {
        const works = getWorks();
        works.unshift(work);
        _save(works);
        return work;
    }

    function updateWork(id, changes) {
        const works = getWorks();
        const i = works.findIndex(w => w.id === id);
        if (i === -1) return false;
        Object.assign(works[i], changes, { updatedAt: new Date().toISOString().slice(0, 10) });
        _save(works);
        return true;
    }

    function deleteWork(id) { _save(getWorks().filter(w => w.id !== id)); }

    // ── PROFILES ──────────────────────────────────────────────────────────────
    function getProfiles()    { return JSON.parse(localStorage.getItem(PROFILES_KEY) || '[]'); }
    function _saveProf(list)  { localStorage.setItem(PROFILES_KEY, JSON.stringify(list)); }

    function getProfile(userId) {
        return getProfiles().find(p => p.userId === userId) || {
            userId, grade: '', specialization: '', targetUniversity: '',
            city: '', bio: '', avatar: '', skills: [], achievements: [], documents: [], links: []
        };
    }

    function saveProfile(profile) {
        const list = getProfiles();
        const i = list.findIndex(p => p.userId === profile.userId);
        if (i === -1) list.push(profile); else list[i] = profile;
        _saveProf(list);
    }

    // ── STATS ─────────────────────────────────────────────────────────────────
    function getStats() {
        const pub = getPublishedWorks();
        const byCategory = {};
        pub.forEach(w => { byCategory[w.category] = (byCategory[w.category] || 0) + 1; });
        const authors = [...new Set(pub.map(w => w.userId))].length;
        const totalViews = pub.reduce((s, w) => s + (w.views || 0), 0);
        return { total: pub.length, byCategory, authors, totalViews };
    }

    // ── COMMENTS ──────────────────────────────────────────────────────────────
    // comment: { id, userId, authorName, targetType:'work'|'profile', targetId, text, createdAt }
    const COMMENTS_KEY = 'folio_comments';
    function getComments(targetType, targetId) {
        const all = JSON.parse(localStorage.getItem(COMMENTS_KEY) || '[]');
        return all.filter(c => c.targetType === targetType && c.targetId === targetId);
    }
    function addComment(comment) {
        const all = JSON.parse(localStorage.getItem(COMMENTS_KEY) || '[]');
        comment.id = Date.now();
        comment.createdAt = new Date().toISOString().slice(0, 10);
        all.push(comment);
        localStorage.setItem(COMMENTS_KEY, JSON.stringify(all));
        return comment;
    }
    function deleteComment(id) {
        const all = JSON.parse(localStorage.getItem(COMMENTS_KEY) || '[]');
        localStorage.setItem(COMMENTS_KEY, JSON.stringify(all.filter(c => c.id !== id)));
    }

    // ── VERIFICATION HELPERS ──────────────────────────────────────────────────────
    // Collect all pending verification items (achievements + skills) across all profiles
    function getVerificationQueue() {
        const items = [];
        getProfiles().forEach(profile => {
            (profile.achievements || []).forEach((a, i) => {
                if (a.status === 'pending' || a.status === 'verified' || a.status === 'rejected') {
                    items.push({ userId: profile.userId, type: 'achievement', index: i, item: a });
                }
            });
            (profile.skills || []).forEach((s, i) => {
                if (s.status === 'pending' || s.status === 'verified' || s.status === 'rejected') {
                    items.push({ userId: profile.userId, type: 'skill', index: i, item: s });
                }
            });
        });
        return items;
    }

    function updateVerificationItem(userId, type, index, changes) {
        const profile = getProfile(userId);
        const arr = type === 'achievement' ? profile.achievements : profile.skills;
        if (!arr || !arr[index]) return false;
        Object.assign(arr[index], changes);
        saveProfile(profile);
        return true;
    }

    return {
        CATS, SECTION_LABELS, seed,
        getWorks, getPublishedWorks, getWorksByUser, getPendingWorks,
        addWork, updateWork, deleteWork,
        getProfile, saveProfile, getStats,
        getComments, addComment, deleteComment,
        getVerificationQueue, updateVerificationItem
    };
})();
