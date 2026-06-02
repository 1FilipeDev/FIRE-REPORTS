// ============================================================
//  db.js  –  Banco de dados simulado via localStorage
// ============================================================

const DB = {

  // ---------- USUÁRIOS ----------
  getUsers() {
    return JSON.parse(localStorage.getItem('qmd_users') || '[]');
  },

  saveUsers(users) {
    localStorage.setItem('qmd_users', JSON.stringify(users));
  },

  createUser({ name, email, cpf, password }) {
    const users = this.getUsers();
    if (users.find(u => u.email === email)) return { ok: false, msg: 'E-mail já cadastrado.' };
    if (users.find(u => u.cpf === cpf))   return { ok: false, msg: 'CPF já cadastrado.' };
    const user = {
      id: crypto.randomUUID(),
      name, email, cpf,
      password: btoa(password),   // ofuscação simples (não é hash real)
      createdAt: new Date().toISOString(),
      reports: []
    };
    users.push(user);
    this.saveUsers(users);
    return { ok: true, user };
  },

  loginUser(email, password) {
    const users = this.getUsers();
    const user  = users.find(u => u.email === email && u.password === btoa(password));
    if (!user) return { ok: false, msg: 'E-mail ou senha incorretos.' };
    // salva sessão
    localStorage.setItem('qmd_session', JSON.stringify({ id: user.id, name: user.name, email: user.email }));
    return { ok: true, user };
  },

  logout() {
    localStorage.removeItem('qmd_session');
  },

  getSession() {
    return JSON.parse(localStorage.getItem('qmd_session') || 'null');
  },

  getUserById(id) {
    return this.getUsers().find(u => u.id === id) || null;
  },

  // ---------- DENÚNCIAS ----------
  getReports() {
    return JSON.parse(localStorage.getItem('qmd_reports') || '[]');
  },

  saveReports(reports) {
    localStorage.setItem('qmd_reports', JSON.stringify(reports));
  },

  addReport({ lat, lng, level, category, info, photoBase64, userId, userName }) {
    const reports = this.getReports();
    const report = {
      id: crypto.randomUUID(),
      lat, lng, level, category,
      info: info || '',
      photoBase64: photoBase64 || null,
      userId: userId || 'anonimo',
      userName: userName || 'Anônimo',
      createdAt: new Date().toISOString()
    };
    reports.push(report);
    this.saveReports(reports);
    return report;
  },

  getReportsByLevel(level) {
    return this.getReports().filter(r => r.level === level);
  }
};
