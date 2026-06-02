// ============================================================
//  auth.js  –  Utilitários compartilhados entre páginas
// ============================================================

// ── TOAST ───────────────────────────────────────────────────
function showToast(msg, type = 'info', duration = 3500) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ── MENU LATERAL ────────────────────────────────────────────
function initMenu() {
  const menuBtn     = document.getElementById('menuToggle');
  const sideMenu    = document.getElementById('sideMenu');
  const overlay     = document.getElementById('menuOverlay');
  const logoutBtn   = document.getElementById('logoutBtn');
  const navLogin    = document.getElementById('navLogin');
  const navRegister = document.getElementById('navRegister');
  const userInfoEl  = document.getElementById('menuUserInfo');

  if (!menuBtn || !sideMenu) return;

  // Abre/fecha
  menuBtn.addEventListener('click', () => {
    sideMenu.classList.toggle('open');
    overlay.classList.toggle('active');
  });

  overlay.addEventListener('click', () => {
    sideMenu.classList.remove('open');
    overlay.classList.remove('active');
  });

  // Sessão
  const session = DB.getSession();
  if (session) {
    // Mostra avatar com inicial
    userInfoEl.innerHTML = `
      <div class="avatar">${session.name.charAt(0).toUpperCase()}</div>
      <div class="side-menu-user-info">
        <div class="name">${session.name}</div>
        <div class="email">${session.email}</div>
      </div>
    `;
    // Oculta links de login/cadastro, mostra botão de sair
    if (navLogin)    navLogin.style.display    = 'none';
    if (navRegister) navRegister.style.display = 'none';
    if (logoutBtn)   logoutBtn.style.display   = 'block';
  } else {
    userInfoEl.innerHTML = `
      <div class="avatar">👤</div>
      <div class="side-menu-user-info">
        <div class="name">Visitante</div>
        <div class="email">Faça login para denunciar</div>
      </div>
    `;
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      DB.logout();
      window.location.href = 'login.html';
    });
  }
}

// ── TEMA ────────────────────────────────────────────────────
function initTheme() {
  const btn = document.getElementById('themeToggle');
  if (!btn) return;

  if (localStorage.getItem('theme') === 'dark') {
    document.body.classList.add('dark-mode');
    btn.textContent = '☀️';
  }

  btn.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    btn.textContent = isDark ? '☀️' : '🌙';

    // Notifica o scripts.js sobre mudança de tema (para o mapa)
    document.dispatchEvent(new CustomEvent('themeChanged', { detail: { dark: isDark } }));
  });
}

// Inicializa ao carregar
document.addEventListener('DOMContentLoaded', () => {
  initMenu();
  initTheme();
});
