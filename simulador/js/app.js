import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const state = {
  plantas: [],
  atual: null,
  modo: 'morfologia',
  cena: null,
  camera: null,
  renderer: null,
  controls: null,
  grupo: null,
  anima: null,
};

async function carregar() {
  const resp = await fetch('data/plantas.json');
  state.plantas = (await resp.json()).plantas;
  montarLista();
  init3D();
  selecionar(state.plantas[0].id);
}

function montarLista() {
  const el = document.getElementById('lista-plantas');
  el.innerHTML = '';
  for (const p of state.plantas) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'planta-btn';
    b.dataset.id = p.id;
    b.setAttribute('role', 'option');
    b.innerHTML = `<strong>${p.nome}</strong><em>${p.cientifico}</em><span class="regiao-tag">${p.regiao}</span>`;
    b.addEventListener('click', () => selecionar(p.id));
    el.appendChild(b);
  }
}

function selecionar(id) {
  const p = state.plantas.find((x) => x.id === id);
  if (!p) return;
  state.atual = p;
  document.querySelectorAll('.planta-btn').forEach((b) => {
    b.classList.toggle('ativo', b.dataset.id === id);
  });
  montarFicha(p);
  montarSugestoes(p);
  desenhar();
}

function montarFicha(p) {
  document.getElementById('ficha-conteudo').innerHTML = `
    <h3>${p.nome}</h3>
    <p class="cientifico">${p.cientifico} · ${p.familia}</p>
    <dl>
      <dt>Composto bioativo</dt><dd>${p.composto}</dd>
      <dt>Função orgânica</dt><dd>${p.funcao}</dd>
      <dt>Fórmula</dt><dd>${p.formula}</dd>
      <dt>Experimento</dt><dd>${p.experimento}</dd>
      <dt>Uso tradicional</dt><dd>${p.cultura.uso}</dd>
    </dl>`;
}

function montarSugestoes(p) {
  const box = document.getElementById('sugestoes');
  box.innerHTML = '';
  const bases = [
    `Como ${p.nome.toLowerCase()} age no organismo?`,
    `Qual a história de ${p.nome.toLowerCase()}?`,
    `Qual a função orgânica de ${p.nome.toLowerCase()}?`,
  ];
  for (const t of bases) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sugestao';
    b.textContent = t;
    b.addEventListener('click', () => perguntar(t));
    box.appendChild(b);
  }
}

/* ---------- Assistente IA (conteúdo pré-gerado) ---------- */
function normalizar(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function responder(pergunta) {
  const q = normalizar(pergunta);
  const p = state.atual;
  if (!p) return 'Selecione uma planta primeiro.';

  let melhor = null;
  let melhorScore = 0;
  const banco = [
    ...p.perguntas.map((x) => ({ ...x, id: p.id })),
    ...state.plantas.filter((o) => o.id !== p.id).flatMap((o) =>
      o.perguntas.map((x) => ({ ...x, id: o.id }))
    ),
  ];
  for (const item of banco) {
    let score = 0;
    for (const termo of item.q) {
      if (q.includes(normalizar(termo))) score += termo.length > 4 ? 3 : 2;
    }
    if (item.id === p.id) score += 1;
    if (score > melhorScore) { melhorScore = score; melhor = item; }
  }
  if (melhor && melhorScore >= 2) return melhor.a;

  if (/seguran|cuidado|perigo|ingest/.test(q)) {
    return 'Em sala de aula, os extratos servem apenas para testes qualitativos: não ingerir. Use luvas e óculos; o reagente de Dragendorff deve ser manipulado pelo professor ou sob supervisão.';
  }
  if (/quimica|funcao|organi|grupo/.test(q) && !melhor) {
    return `No roteiro, ${p.nome} é usado para identificar ${p.funcao.toLowerCase()} — ${p.composto}. Compare com outras plantas da lista usando os testes de FeCl₃ (fenóis) e Dragendorff (alcaloides).`;
  }
  return `Não tenho uma resposta pronta para essa pergunta sobre ${p.nome}. Tente perguntar sobre: ação no organismo, história/cultura, função orgânica ou experimento. Você também pode consultar o roteiro no repositório GitHub.`;
}

function perguntar(texto) {
  const hist = document.getElementById('chat-historico');
  const u = document.createElement('div');
  u.className = 'msg usuario';
  u.textContent = texto;
  hist.appendChild(u);

  const a = document.createElement('div');
  a.className = 'msg ia';
  a.innerHTML = `<span class="rotulo">Assistente de IA</span>${responder(texto)}`;
  hist.appendChild(a);
  hist.scrollTop = hist.scrollHeight;
  document.getElementById('input-chat').value = '';
}

/* ---------- Three.js ---------- */
function init3D() {
  const canvas = document.getElementById('cena3d');
  const palco = canvas.parentElement;
  const w = palco.clientWidth;
  const h = palco.clientHeight;

  state.cena = new THREE.Scene();
  state.cena.background = new THREE.Color(0xd8ebe0);

  state.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
  state.camera.position.set(0, 2.2, 7);

  state.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  state.renderer.setSize(w, h);
  state.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  state.controls = new OrbitControls(state.camera, state.renderer.domElement);
  state.controls.enableDamping = true;
  state.controls.minDistance = 3;
  state.controls.maxDistance = 14;
  state.controls.target.set(0, 1.5, 0);

  const luz = new THREE.DirectionalLight(0xffffff, 1.4);
  luz.position.set(5, 8, 5);
  state.cena.add(luz);
  state.cena.add(new THREE.AmbientLight(0xffffff, 0.55));

  const chao = new THREE.Mesh(
    new THREE.CircleGeometry(5, 48),
    new THREE.MeshStandardMaterial({ color: 0xb7d4c4, roughness: 1 })
  );
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = -0.02;
  state.cena.add(chao);

  state.grupo = new THREE.Group();
  state.cena.add(state.grupo);

  window.addEventListener('resize', onResize);
  animate();
}

function onResize() {
  const palco = document.getElementById('cena3d').parentElement;
  const w = palco.clientWidth;
  const h = palco.clientHeight;
  state.camera.aspect = w / h;
  state.camera.updateProjectionMatrix();
  state.renderer.setSize(w, h);
}

function animate() {
  state.anima = requestAnimationFrame(animate);
  if (state.grupo) state.grupo.rotation.y += 0.003;
  state.controls.update();
  state.renderer.render(state.cena, state.camera);
}

function limpar() {
  while (state.grupo.children.length) {
    const o = state.grupo.children.pop();
    o.traverse?.((n) => {
      n.geometry?.dispose?.();
      if (n.material) {
        if (Array.isArray(n.material)) n.material.forEach((m) => m.dispose());
        else n.material.dispose();
      }
    });
  }
}

function desenhar() {
  limpar();
  const p = state.atual;
  if (!p) return;
  const modo = state.modo;
  document.getElementById('overlay-info').hidden = true;

  if (modo === 'morfologia') desenharPlanta(p);
  else if (modo === 'molecula') desenharMolecula(p);
  else if (modo === 'organismo') desenharOrganismo(p);
  else desenharCultura(p);

  atualizarLegenda(p, modo);
}

function mat(cor) {
  return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.75, metalness: 0.05 });
}

function desenharPlanta(p) {
  const cor = new THREE.Color(p.cor);
  const corFlor = new THREE.Color(p.flor);
  const g = state.grupo;

  const vaso = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.5, 0.8, 24), mat(0x8d6e63));
  vaso.position.y = 0.4;
  g.add(vaso);

  const terra = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 24), mat(0x4e342e));
  terra.position.y = 0.82;
  g.add(terra);

  const tipo = p.tipo;
  const altura = tipo === 'arvore' ? 3.2 : tipo === 'arvoreta' ? 2.4 : tipo === 'cipó' ? 2.8 : 1.9;

  const tronco = new THREE.Mesh(
    new THREE.CylinderGeometry(tipo === 'erba' ? 0.06 : 0.14, tipo === 'erba' ? 0.09 : 0.2, altura, 12),
    mat(tipo === 'erba' ? 0x558b2f : 0x5d4037)
  );
  tronco.position.y = 0.85 + altura / 2;
  g.add(tronco);

  const nFolhas = tipo === 'erba' ? 10 : 14;
  for (let i = 0; i < nFolhas; i++) {
    const folha = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), mat(cor.getHex()));
    folha.scale.set(1.4, 0.35, 0.9);
    const ang = (i / nFolhas) * Math.PI * 2;
    const raio = tipo === 'erba' ? 0.35 + (i % 3) * 0.12 : 0.55 + (i % 4) * 0.1;
    const y = 1.1 + (i / nFolhas) * altura * 0.85;
    folha.position.set(Math.cos(ang) * raio, y, Math.sin(ang) * raio);
    folha.rotation.y = ang;
    folha.rotation.z = 0.35;
    g.add(folha);
  }

  const nFlores = tipo === 'erba' ? 5 : 6;
  for (let i = 0; i < nFlores; i++) {
    const flor = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(corFlor.getHex()));
    const ang = (i / nFlores) * Math.PI * 2 + 0.4;
    flor.position.set(Math.cos(ang) * 0.45, 0.85 + altura + (i % 2) * 0.2, Math.sin(ang) * 0.45);
    g.add(flor);
    const miolo = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0xf9a825));
    miolo.position.copy(flor.position);
    g.add(miolo);
  }

  state.camera.position.set(0, 2.6, 6.5);
  state.controls.target.set(0, 2, 0);
}

function desenharMolecula(p) {
  const g = state.grupo;
  const cores = [0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa];
  const n = p.molecula.centros + 2;
  const pos = [];

  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    const raio = 1.4 + (i % 2) * 0.35;
    pos.push(new THREE.Vector3(Math.cos(ang) * raio, Math.sin(ang) * raio * 0.7 + 2, Math.sin(ang) * 0.5));
  }

  const raios = [0.42, 0.34, 0.38, 0.3, 0.36];
  for (let i = 0; i < n; i++) {
    const esfera = new THREE.Mesh(
      new THREE.SphereGeometry(raios[i % raios.length], 20, 16),
      mat(cores[i % cores.length])
    );
    esfera.position.copy(pos[i]);
    g.add(esfera);
    if (i > 0) adicionarLigacao(g, pos[i - 1], pos[i], 0xa5d6a7);
  }
  adicionarLigacao(g, pos[n - 1], pos[0], 0xa5d6a7);

  if (n > 3) adicionarLigacao(g, pos[0], pos[2], 0x90a4ae);

  const destaque = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xff7043, transparent: true, opacity: 0.45 })
  );
  destaque.position.copy(pos[0]);
  g.add(destaque);

  const info = document.getElementById('overlay-info');
  info.hidden = false;
  info.textContent = `Destaque: ${p.molecula.destaque} · Grupos: ${p.molecula.grupos.join(', ')} · Fórmula: ${p.formula}`;

  state.camera.position.set(0, 2.2, 6);
  state.controls.target.set(0, 2, 0);
}

function adicionarLigacao(g, a, b, cor) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const cil = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 8), mat(cor));
  cil.position.copy(a).add(dir.clone().multiplyScalar(0.5));
  cil.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  g.add(cil);
}

function desenharOrganismo(p) {
  const g = state.grupo;
  const pele = 0x5c6bc0;

  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), mat(pele));
  cabeca.position.y = 4.1;
  g.add(cabeca);

  const tronco = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 1.4, 8, 16), mat(pele));
  tronco.position.y = 2.7;
  g.add(tronco);

  const pernaE = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.1, 6, 12), mat(pele));
  pernaE.position.set(-0.28, 1.1, 0);
  g.add(pernaE);
  const pernaD = pernaE.clone();
  pernaD.position.x = 0.28;
  g.add(pernaD);

  const orgaos = [
    { y: 3.3, r: 0.32, cor: 0xef5350, rot: 'Coração / circulação' },
    { y: 2.7, r: 0.38, cor: 0x66bb6a, rot: 'Fígado / metabolismo' },
    { y: 2.2, r: 0.34, cor: 0xffa726, rot: 'Estômago e intestino (via oral)' },
    { y: 4.1, r: 0.3, cor: 0xab47bc, rot: 'Sistema nervoso' },
  ];
  for (const o of orgaos) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(o.r, 16, 12),
      new THREE.MeshStandardMaterial({ color: o.cor, transparent: true, opacity: 0.75 })
    );
    m.position.set(0, o.y, 0.15);
    g.add(m);
  }

  const etapas = p.acao.etapas;
  const info = document.getElementById('overlay-info');
  info.hidden = false;
  info.textContent = `${p.acao.via} → ${p.acao.alvo} · ${etapas.join(' → ')} · ${p.acao.resumo}`;

  const legenda = document.getElementById('legenda');
  legenda.innerHTML = `<strong>Ação no organismo</strong><br/>${p.acao.resumo}`;

  state.camera.position.set(0, 3, 7);
  state.controls.target.set(0, 2.6, 0);
}

function desenharCultura(p) {
  const g = state.grupo;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.35, 32), mat(0x6d4c41));
  base.position.y = 0.2;
  g.add(base);

  const livro = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 1.1), mat(0x8d6e63));
  livro.position.y = 0.5;
  g.add(livro);

  const pagina = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.0), mat(0xfff8e1));
  pagina.position.y = 0.65;
  g.add(pagina);

  const xicara = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.45, 20), mat(0xffffff));
  xicara.position.set(1.4, 0.6, 0.3);
  g.add(xicara);
  const cabo = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 8, 20), mat(0xffffff));
  cabo.position.set(1.75, 0.65, 0.3);
  g.add(cabo);

  const info = document.getElementById('overlay-info');
  info.hidden = false;
  info.textContent = `${p.cultura.historico} Uso: ${p.cultura.uso} Etnobotânica: ${p.cultura.etnobotanica}`;

  const legenda = document.getElementById('legenda');
  legenda.innerHTML = `<strong>História e cultura</strong><br/>${p.cultura.historico}<br/><em>${p.cultura.etnobotanica}</em>`;

  state.camera.position.set(0, 2.5, 5.5);
  state.controls.target.set(0, 0.8, 0);
}

function atualizarLegenda(p, modo) {
  const legenda = document.getElementById('legenda');
  if (modo === 'morfologia') {
    legenda.innerHTML = `<strong>${p.nome}</strong> (<em>${p.cientifico}</em>) · ${p.familia}<br/>${p.regiao}<br/>Gire a cena com o mouse; aproxime com a rolagem.`;
  } else if (modo === 'molecula') {
    legenda.innerHTML = `<strong>${p.composto}</strong> · Função: ${p.funcao} · ${p.formula}<br/>Esferas e barras representam átomos e ligações de forma simplificada.`;
  } else if (modo === 'cultura') {
    /* já definido */
  } else {
    /* já definido em desenharOrganismo */
  }
}

/* ---------- Eventos ---------- */
document.querySelectorAll('.modo').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.modo').forEach((b) => b.classList.remove('ativo'));
    btn.classList.add('ativo');
    state.modo = btn.dataset.modo;
    desenhar();
  });
});

document.getElementById('form-chat').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = document.getElementById('input-chat').value.trim();
  if (v) perguntar(v);
});

carregar();
