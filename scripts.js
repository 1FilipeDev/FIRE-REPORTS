// ============================================================
//  scripts.js  –  Lógica principal do mapa (index.html)
// ============================================================

// ── MAPA ────────────────────────────────────────────────────
const map = L.map('map', { zoomControl: false }).setView([-16.67, -49.25], 13);

// Controle de zoom em posição melhor
L.control.zoom({ position: 'bottomleft' }).addTo(map);

const lightMap = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap'
});
const darkMap  = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
  attribution: '© CartoDB'
});

lightMap.addTo(map);

// Aplica tema salvo no mapa
if (localStorage.getItem('theme') === 'dark') {
  map.removeLayer(lightMap);
  darkMap.addTo(map);
}

// Atualiza mapa quando tema muda (evento do auth.js)
document.addEventListener('themeChanged', (e) => {
  if (e.detail.dark) {
    map.removeLayer(lightMap);
    darkMap.addTo(map);
  } else {
    map.removeLayer(darkMap);
    lightMap.addTo(map);
  }
});

// ── VARIÁVEIS ────────────────────────────────────────────────
let userCoordinates = null;
let selectedMarker  = null;
let allMarkers      = []; // { marker, circle, level, report }
let activeFilter    = 'all';

// ── CORES ────────────────────────────────────────────────────
function getColor(level) {
  if (level === '3') return '#ff3b30';
  if (level === '2') return '#ff9500';
  return '#ffd60a';
}

// ── ADICIONAR MARCADOR ───────────────────────────────────────
function addMarkerToMap(report) {
  const { lat, lng, level, category, info, userName, createdAt, photoBase64 } = report;
  const color     = getColor(level);
  const intensity = level === '3' ? 0.9 : level === '2' ? 0.6 : 0.35;
  const levelLabel= { '1': 'Baixo 🟡', '2': 'Médio 🟠', '3': 'Alto 🔴' }[level] || level;

  let popupContent = `
    <div style="font-family:'Inter',sans-serif;min-width:160px">
      <div style="font-weight:700;font-size:13px;margin-bottom:6px;color:${color}">🔥 ${levelLabel}</div>
      <div style="font-size:12px;margin-bottom:3px"><b>Local:</b> ${category}</div>
      <div style="font-size:12px;margin-bottom:3px"><b>Descrição:</b> ${info || 'Nenhuma'}</div>
      <div style="font-size:11px;color:#888;margin-bottom:4px">Por ${userName} · ${new Date(createdAt).toLocaleDateString('pt-BR')}</div>
      ${photoBase64 ? `<img src="${photoBase64}" style="max-width:140px;border-radius:6px;margin-top:4px">` : ''}
    </div>
  `;

  const circle = L.circle([lat, lng], {
    radius: 350,
    color, fillColor: color,
    fillOpacity: intensity * 0.25,
    weight: 0
  }).addTo(map);

  const marker = L.circleMarker([lat, lng], {
    radius: 9,
    color, fillColor: color,
    fillOpacity: intensity,
    weight: 2
  }).addTo(map).bindPopup(popupContent);

  allMarkers.push({ marker, circle, level, id: report.id });
  applyFilter(activeFilter);
  updateHUD();
}

// ── FILTRO ───────────────────────────────────────────────────
function applyFilter(filter) {
  activeFilter = filter;
  allMarkers.forEach(({ marker, circle, level }) => {
    const show = filter === 'all' || level === filter;
    if (show) {
      if (!map.hasLayer(marker)) map.addLayer(marker);
      if (!map.hasLayer(circle)) map.addLayer(circle);
    } else {
      if (map.hasLayer(marker)) map.removeLayer(marker);
      if (map.hasLayer(circle)) map.removeLayer(circle);
    }
  });
}

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', function() {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    this.classList.add('active');
    applyFilter(this.dataset.filter);
  });
});

// ── HUD ──────────────────────────────────────────────────────
function updateHUD() {
  const reports = DB.getReports();
  document.getElementById('countAlto').textContent  = reports.filter(r => r.level === '3').length;
  document.getElementById('countMedio').textContent = reports.filter(r => r.level === '2').length;
  document.getElementById('countBaixo').textContent = reports.filter(r => r.level === '1').length;
  document.getElementById('countTotal').textContent = reports.length;
}

// ── CARREGAR DENÚNCIAS SALVAS ────────────────────────────────
function loadSavedReports() {
  DB.getReports().forEach(r => addMarkerToMap(r));
}

// ── LEGENDA ──────────────────────────────────────────────────
const legend = L.control({ position: 'bottomright' });
legend.onAdd = function() {
  const div = L.DomUtil.create('div');
  div.innerHTML = `
    <div style="background:rgba(15,15,15,0.85);backdrop-filter:blur(8px);padding:12px 14px;border-radius:10px;color:#fff;font-family:'Inter',sans-serif;font-size:12px;border:1px solid #333;min-width:120px">
      <div style="font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#aaa;margin-bottom:8px">Nível</div>
      <div style="margin-bottom:4px"><span style="color:#ff3b30;font-size:16px">●</span> Alto</div>
      <div style="margin-bottom:4px"><span style="color:#ff9500;font-size:16px">●</span> Médio</div>
      <div><span style="color:#ffd60a;font-size:16px">●</span> Baixo</div>
    </div>
  `;
  return div;
};
legend.addTo(map);

// ── FORMULÁRIO ───────────────────────────────────────────────
document.getElementById('reportForm').addEventListener('submit', function(e) {
  e.preventDefault();

  const location  = document.getElementById('location').value;
  const level     = document.querySelector('input[name="level"]:checked').value;
  const category  = document.getElementById('category').value;
  const info      = document.getElementById('additionalInfo').value;
  const photoFile = document.getElementById('photo').files[0] || null;

  // Valida localização antes de checar sessão
  if (!userCoordinates && !location.trim()) {
    showToast('⚠️ Informe ou selecione uma localização.', 'warning');
    return;
  }

  // Só bloqueia no ENVIO, não na busca
  const session = DB.getSession();
  if (!session) {
    showToast('⚠️ Faça login para registrar uma denúncia.', 'warning');
    setTimeout(() => window.location.href = 'login.html', 1500);
    return;
  }

  const saveReport = (coords, photoBase64) => {
    const report = DB.addReport({
      lat: coords.lat,
      lng: coords.lng,
      level, category, info, photoBase64,
      userId: session.id,
      userName: session.name
    });

    addMarkerToMap(report);
    map.setView([coords.lat, coords.lng], 14);

    // Remove marker de seleção
    if (selectedMarker) { map.removeLayer(selectedMarker); selectedMarker = null; }
    userCoordinates = null;

    this.reset();
    document.getElementById('photoName').textContent = '';
    showToast('✅ Denúncia registrada com sucesso!', 'success');
  };

  const processPhoto = (callback) => {
    if (photoFile) {
      const reader = new FileReader();
      reader.onload = (ev) => callback(ev.target.result);
      reader.readAsDataURL(photoFile);
    } else {
      callback(null);
    }
  };

  if (userCoordinates) {
    processPhoto(photo => saveReport(userCoordinates, photo));
  } else {
    geocodeLocation(location, (coords) => {
      processPhoto(photo => saveReport(coords, photo));
    });
  }
});

// Categoria "outros"
document.getElementById('category').addEventListener('change', function() {
  document.getElementById('otherCategoryGroup').style.display =
    this.value === 'outros' ? 'block' : 'none';
});

// Preview nome da foto
document.getElementById('photo').addEventListener('change', function() {
  const nameEl = document.getElementById('photoName');
  nameEl.textContent = this.files[0] ? '📎 ' + this.files[0].name : '';
});

// ── GEOLOCALIZAÇÃO ───────────────────────────────────────────
document.getElementById('useLocation').addEventListener('click', function() {
  if (!navigator.geolocation) {
    showToast('Geolocalização não suportada neste navegador.', 'error');
    return;
  }

  this.textContent = '⏳';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      userCoordinates = { lat, lng };
      document.getElementById('location').value = `Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`;
      map.setView([lat, lng], 15);
      this.textContent = '📍';
      showToast('📍 Localização obtida!', 'success');

      // Verificar queimadas próximas
      checkNearby(lat, lng);
    },
    () => {
      showToast('Não foi possível obter sua localização.', 'error');
      this.textContent = '📍';
    }
  );
});

// ── CLIQUE NO MAPA ───────────────────────────────────────────
map.on('click', function(e) {
  const { lat, lng } = e.latlng;
  userCoordinates = { lat, lng };
  document.getElementById('location').value = `Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`;

  if (selectedMarker) map.removeLayer(selectedMarker);
  selectedMarker = L.marker([lat, lng])
    .addTo(map)
    .bindPopup('<small>📍 Local selecionado</small>')
    .openPopup();
});

// ── GEOCODE ──────────────────────────────────────────────────
function geocodeLocation(location, callback) {
  if (/^\d{5}-?\d{3}$/.test(location)) {
    fetch(`https://viacep.com.br/ws/${location.replace('-', '')}/json/`)
      .then(r => r.json())
      .then(data => {
        if (data.erro) { showToast('CEP inválido.', 'error'); return; }
        const addr = `${data.logradouro}, ${data.localidade}, ${data.uf}`;
        fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(addr)}`)
          .then(r => r.json())
          .then(res => {
            if (res.length > 0) callback({ lat: parseFloat(res[0].lat), lng: parseFloat(res[0].lon) });
            else showToast('CEP não encontrado no mapa.', 'error');
          });
      });
  } else {
    fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(location)}`)
      .then(r => r.json())
      .then(data => {
        if (data.length > 0) callback({ lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) });
        else showToast('Endereço não encontrado.', 'error');
      });
  }
}

// ── HAVERSINE – queimadas próximas ───────────────────────────
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function checkNearby(userLat, userLng) {
  const RADIUS_KM = 5;
  const reports   = DB.getReports();
  const nearby    = reports.filter(r => haversine(userLat, userLng, r.lat, r.lng) <= RADIUS_KM);

  if (nearby.length > 0) {
    const highs = nearby.filter(r => r.level === '3').length;
    const msg   = highs > 0
      ? `🚨 ${highs} queimada(s) de ALTO risco a menos de ${RADIUS_KM}km de você!`
      : `⚠️ ${nearby.length} queimada(s) registrada(s) a menos de ${RADIUS_KM}km de você.`;
    showToast(msg, highs > 0 ? 'error' : 'warning', 6000);
  }
}

// ── INICIALIZAÇÃO ────────────────────────────────────────────
loadSavedReports();
