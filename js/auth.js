const AUTH = (() => {
    const USERS_KEY   = 'folio_users';
    const SESSION_KEY = 'folio_session';

    const ROLES = {
        user:    { label: 'Ученик',        icon: '👤' },
        teacher: { label: 'Учитель',       icon: '📋' },
        admin:   { label: 'Администратор', icon: '🛡️' }
    };

    function seedUsers() {
        if (localStorage.getItem(USERS_KEY)) return;
        const users = [
            { id: 1, name: 'Администратор', email: 'admin@folio.me',  password: 'admin123', role: 'admin',   createdAt: '2025-09-01' },
            { id: 2, name: 'Данияр Ахметов', email: 'user@folio.me', password: 'user123',  role: 'user',    createdAt: '2025-09-05' },
            { id: 3, name: 'Учитель',        email: 'teacher@folio.me', password: 'teach123', role: 'teacher', createdAt: '2025-09-01' }
        ];
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }

    function getUsers()   { return JSON.parse(localStorage.getItem(USERS_KEY)   || '[]'); }
    function getSession() { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }

    function login(email, password) {
        const users = getUsers();
        const user = users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
        if (!user) return { success: false, error: 'Неверный email или пароль' };
        if (user.banned) return { success: false, error: `Аккаунт заблокирован${user.banReason ? ': ' + user.banReason : ''}` };
        const session = { id: user.id, name: user.name, email: user.email, role: user.role };
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        return { success: true, user: session };
    }

    function register(name, email, password) {
        const users = getUsers();
        if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
            return { success: false, error: 'Этот email уже занят' };
        }
        const newUser = { id: Date.now(), name, email, password, role: 'user', createdAt: new Date().toISOString().slice(0, 10) };
        users.push(newUser);
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        const session = { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role };
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        return { success: true, user: session };
    }

    function logout() {
        localStorage.removeItem(SESSION_KEY);
        window.location.hash = '#auth';
    }

    function isLoggedIn() { return !!getSession(); }
    function isAdmin()    { const s = getSession(); return s && s.role === 'admin'; }
    function isTeacher()  { const s = getSession(); return s && (s.role === 'teacher' || s.role === 'admin'); }
    function hasRole(role){ const s = getSession(); return s && s.role === role; }

    function updateUser(id, changes) {
        const users = getUsers();
        const idx = users.findIndex(u => u.id === id);
        if (idx === -1) return false;
        Object.assign(users[idx], changes);
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        const session = getSession();
        if (session && session.id === id) {
            Object.assign(session, changes);
            localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        }
        return true;
    }

    function deleteUser(id) {
        const users = getUsers().filter(u => u.id !== id);
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }

    function banUser(id, reason) {
        return updateUser(id, { banned: true, banReason: reason || '' });
    }

    function unbanUser(id) {
        return updateUser(id, { banned: false, banReason: '' });
    }

    return { ROLES, seedUsers, getUsers, getSession, login, register, logout, isLoggedIn, isAdmin, isTeacher, hasRole, updateUser, deleteUser, banUser, unbanUser };
})();
