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

/* ---------- Áudio (Web Speech API — voz pt-BR) ---------- */
const audio = { ligado: true };

function vozPtBR() {
  if (!('speechSynthesis' in window)) return null;
  const vs = window.speechSynthesis.getVoices();
  return vs.find((v) => /^pt[-_]BR/i.test(v.lang)) || vs.find((v) => /^pt/i.test(v.lang)) || null;
}

function falar(...textos) {
  if (!audio.ligado || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  for (const t of textos) {
    if (!t) continue;
    const u = new SpeechSynthesisUtterance(t);
    u.lang = 'pt-BR';
    u.rate = 1;
    u.pitch = 1;
    const v = vozPtBR();
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  }
}

function tipoPlanta(p) {
  const h = p.visual?.habito || '';
  const mapa = { erva: 'erva', arbusto: 'arbusto', arvore: 'árvore', cipó: 'cipó' };
  return mapa[h] || p.tipo;
}

function falarPlanta(p) {
  falar(
    `${p.nome}. Tipo de planta: ${tipoPlanta(p)}. Família ${p.familia}. ` +
    `Composto bioativo: ${p.composto}. Função orgânica: ${p.funcao}. Fórmula: ${p.formula}.`
  );
}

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
    b.addEventListener('click', () => selecionar(p.id, { falar: true }));
    el.appendChild(b);
  }
}

function selecionar(id, opts = {}) {
  const p = state.plantas.find((x) => x.id === id);
  if (!p) return;
  state.atual = p;
  document.querySelectorAll('.planta-btn').forEach((b) => {
    b.classList.toggle('ativo', b.dataset.id === id);
  });
  montarFicha(p);
  montarSugestoes(p);
  desenhar();
  if (opts.falar) falarPlanta(p);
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
  const resposta = responder(texto);
  const hist = document.getElementById('chat-historico');
  const u = document.createElement('div');
  u.className = 'msg usuario';
  u.textContent = texto;
  hist.appendChild(u);

  const a = document.createElement('div');
  a.className = 'msg ia';
  a.innerHTML = `<span class="rotulo">Assistente de IA</span>${resposta}`;
  hist.appendChild(a);
  hist.scrollTop = hist.scrollHeight;
  document.getElementById('input-chat').value = '';
  falar(texto, resposta);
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

function folhaMesh(tipo, corHex) {
  const m = mat(corHex);
  if (tipo === 'grossa') {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), m);
    mesh.scale.set(1.3, 0.55, 1.0);
    return mesh;
  }
  if (tipo === 'lanceolada' || tipo === 'fina') {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), m);
    mesh.scale.set(1.8, 0.22, 0.55);
    return mesh;
  }
  if (tipo === 'pinada') {
    const grp = new THREE.Group();
    const rachis = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6), mat(0x558b2f));
    rachis.rotation.z = Math.PI / 2;
    grp.add(rachis);
    for (let i = 0; i < 4; i++) {
      for (const lado of [-1, 1]) {
        const leaflet = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), m);
        leaflet.scale.set(1.4, 0.3, 0.7);
        leaflet.position.set(-0.2 + i * 0.12, lado * 0.07, 0);
        leaflet.rotation.z = lado * 0.5;
        grp.add(leaflet);
      }
    }
    return grp;
  }
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), m);
  mesh.scale.set(1.4, 0.3, 0.9);
  return mesh;
}

function florMesh(tipo, corHex) {
  const grp = new THREE.Group();
  if (tipo === 'discoidal') {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const petala = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(corHex));
      petala.scale.set(1.6, 0.25, 0.7);
      const ang = (i / n) * Math.PI * 2;
      petala.position.set(Math.cos(ang) * 0.14, 0, Math.sin(ang) * 0.14);
      petala.rotation.y = ang;
      grp.add(petala);
    }
    const disco = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat(0xf9a825));
    disco.position.y = 0.03;
    disco.scale.y = 0.6;
    grp.add(disco);
  } else if (tipo === 'umbela') {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const pedunculo = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 6), mat(0x558b2f));
      pedunculo.position.set(Math.cos(ang) * 0.12, -0.15, Math.sin(ang) * 0.12);
      pedunculo.rotation.z = Math.cos(ang) * 0.5;
      pedunculo.rotation.x = Math.sin(ang) * 0.5;
      grp.add(pedunculo);
      const florinha = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(corHex));
      florinha.position.set(Math.cos(ang) * 0.28, 0.02, Math.sin(ang) * 0.28);
      grp.add(florinha);
    }
    const centro = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(corHex));
    grp.add(centro);
  } else if (tipo === 'globular') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat(corHex));
    grp.add(core);
    for (let i = 0; i < 12; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(corHex));
      const phi = Math.acos(1 - 2 * (i + 0.5) / 12);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      puff.position.set(
        0.12 * Math.sin(phi) * Math.cos(theta),
        0.12 * Math.cos(phi),
        0.12 * Math.sin(phi) * Math.sin(theta)
      );
      grp.add(puff);
    }
  } else if (tipo === 'tubular') {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const tubo = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.12, 4, 8), mat(corHex));
      const ang = (i / n) * Math.PI * 2;
      tubo.position.set(Math.cos(ang) * 0.1, 0.05, Math.sin(ang) * 0.1);
      tubo.rotation.z = Math.cos(ang) * 0.7;
      tubo.rotation.x = Math.sin(ang) * 0.7;
      grp.add(tubo);
    }
  } else if (tipo === 'panicula') {
    const offsets = [
      [0, 0, 0], [0.12, 0.1, 0.05], [-0.1, 0.08, -0.06],
      [0.05, -0.08, 0.12], [-0.08, 0.14, 0.1], [0.1, -0.05, -0.1],
      [-0.12, 0.02, 0.08], [0.02, 0.16, -0.1],
    ];
    for (const [ox, oy, oz] of offsets) {
      const ramo = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(corHex));
      ramo.position.set(ox, oy, oz);
      grp.add(ramo);
    }
  } else {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const flo = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(corHex));
      flo.position.set(i % 2 ? 0.04 : -0.04, i * 0.07, 0);
      grp.add(flo);
    }
  }
  return grp;
}

function adicionarEspinhos(g, yBase, altura, troncoR) {
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const y = yBase + 0.3 + (i % 4) * (altura / 5);
    const espinho = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 6), mat(0x4e342e));
    espinho.position.set(Math.cos(ang) * troncoR, y, Math.sin(ang) * troncoR);
    espinho.rotation.z = -Math.cos(ang) * Math.PI / 2;
    espinho.rotation.x = Math.sin(ang) * Math.PI / 2;
    g.add(espinho);
  }
}

function adicionarFrutos(g, tipo) {
  if (tipo === 'goiaba') {
    const posicoes = [[0.4, 2.0, 0.2], [-0.3, 2.3, -0.2], [0.1, 1.7, 0.4]];
    for (const [x, y, z] of posicoes) {
      const fruto = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mat(0x8bc34a));
      fruto.position.set(x, y, z);
      g.add(fruto);
      const boca = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), mat(0x558b2f));
      boca.position.set(x, y + 0.16, z);
      g.add(boca);
    }
  } else if (tipo === 'caju') {
    const posicoes = [[0.5, 2.1, 0.1], [-0.4, 2.4, 0.3], [0.2, 1.8, -0.3]];
    for (const [x, y, z] of posicoes) {
      const pedunculo = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mat(0xe53935));
      pedunculo.scale.set(1, 1.2, 1);
      pedunculo.position.set(x, y, z);
      g.add(pedunculo);
      const castanha = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat(0x5d4037));
      castanha.scale.set(0.9, 1.2, 0.7);
      castanha.position.set(x + 0.08, y - 0.18, z);
      castanha.rotation.z = 0.5;
      g.add(castanha);
    }
  }
}

function criarErva(g, o) {
  const yBase = 0.85;
  const nTalos = 3 + Math.round(o.abertura);
  for (let t = 0; t < nTalos; t++) {
    const ang = (t / nTalos) * Math.PI * 2;
    const h = (1.0 + (t % 3) * 0.25) * o.escala;
    const talo = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, h, 8), mat(0x558b2f));
    const x = Math.cos(ang) * 0.15 * o.abertura;
    const z = Math.sin(ang) * 0.15 * o.abertura;
    talo.position.set(x, yBase + h / 2, z);
    g.add(talo);

    const nPares = o.folhaTipo === 'grossa' ? 3 : 4;
    for (let i = 0; i < nPares; i++) {
      const y = yBase + 0.2 * o.escala + (i / nPares) * h * 0.7;
      for (const lado of [-1, 1]) {
        const folha = folhaMesh(o.folhaTipo, o.corFolha);
        folha.position.set(x + lado * 0.15, y, z);
        folha.rotation.y = ang + lado * Math.PI / 2;
        folha.rotation.z = 0.4;
        g.add(folha);
      }
    }

    const flor = florMesh(o.florTipo, o.corFlor);
    flor.position.set(x, yBase + h, z);
    g.add(flor);
  }
}

function criarArbusto(g, o) {
  const yBase = 0.85;
  const h = 1.8 * o.escala;
  const troncoCor = o.troncoTipo === 'torto' ? 0x5d4037 : o.troncoTipo === 'claro' ? 0x8d6e63 : 0x558b2f;
  const troncoR = o.troncoTipo === 'torto' ? 0.14 : 0.1;

  const tronco = new THREE.Mesh(
    new THREE.CylinderGeometry(troncoR * 0.7, troncoR, h, 12),
    mat(troncoCor)
  );
  tronco.position.set(o.troncoTipo === 'torto' ? 0.08 : 0, yBase + h / 2, 0);
  if (o.troncoTipo === 'torto') tronco.rotation.z = 0.18;
  g.add(tronco);

  if (o.espinhos) adicionarEspinhos(g, yBase, h, troncoR);

  const nRamos = 5 + Math.round(o.abertura * 2);
  for (let i = 0; i < nRamos; i++) {
    const ang = (i / nRamos) * Math.PI * 2;
    const raio = 0.3 + (i % 3) * 0.12 * o.abertura;
    const y = yBase + 0.5 * o.escala + (i / nRamos) * h * 0.8;
    const folha = folhaMesh(o.folhaTipo, o.corFolha);
    folha.position.set(Math.cos(ang) * raio + (o.troncoTipo === 'torto' ? 0.1 : 0), y, Math.sin(ang) * raio);
    folha.rotation.y = ang;
    folha.rotation.z = 0.35;
    g.add(folha);

    if (i % 2 === 0) {
      const flor = florMesh(o.florTipo, o.corFlor);
      flor.position.set(Math.cos(ang) * raio * 0.7, yBase + h + (i % 3) * 0.12, Math.sin(ang) * raio * 0.7);
      g.add(flor);
    }
  }

  const topo = florMesh(o.florTipo, o.corFlor);
  topo.position.set(o.troncoTipo === 'torto' ? 0.15 : 0, yBase + h + 0.1, 0);
  g.add(topo);
}

function criarArvore(g, o) {
  const yBase = 0.85;
  const h = 2.6 * o.escala;
  const troncoCor = o.troncoTipo === 'claro' ? 0xa1887f : o.troncoTipo === 'verde' ? 0x558b2f : 0x5d4037;
  const tronco = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.22, h, 12),
    mat(troncoCor)
  );
  tronco.position.y = yBase + h / 2;
  g.add(tronco);

  const nCopa = 4 + Math.round(o.abertura * 2);
  const copaY = yBase + h;
  for (let i = 0; i < nCopa; i++) {
    const ang = (i / nCopa) * Math.PI * 2;
    const raio = 0.45 + (i % 3) * 0.18 * o.abertura;
    const y = copaY - 0.3 + (i % 3) * 0.25;
    const folha = folhaMesh(o.folhaTipo, o.corFolha);
    folha.position.set(Math.cos(ang) * raio, y, Math.sin(ang) * raio);
    folha.rotation.y = ang;
    folha.rotation.z = 0.3;
    g.add(folha);

    const matorrao = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), mat(o.corFolha));
    matorrao.position.set(Math.cos(ang) * raio * 0.6, y + 0.15, Math.sin(ang) * raio * 0.6);
    matorrao.scale.set(1.2, 0.8, 1.2);
    g.add(matorrao);
  }

  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.5;
    const flor = florMesh(o.florTipo, o.corFlor);
    flor.position.set(Math.cos(ang) * 0.5, copaY + 0.2, Math.sin(ang) * 0.5);
    g.add(flor);
  }

  if (o.fruto) adicionarFrutos(g, o.fruto);
}

function criarCipo(g, o) {
  const pts = [];
  const nPts = 40;
  for (let i = 0; i <= nPts; i++) {
    const t = i / nPts;
    const ang = t * Math.PI * 4;
    const raio = 0.25 + t * 0.15;
    pts.push(new THREE.Vector3(
      Math.cos(ang) * raio,
      0.85 + t * 2.4 * o.escala,
      Math.sin(ang) * raio
    ));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.05, 8), mat(0x4a7c3f));
  g.add(tube);

  for (let i = 5; i < 35; i += 4) {
    const pt = curve.getPoint(i / nPts);
    const folha = folhaMesh(o.folhaTipo, o.corFolha);
    folha.position.copy(pt).add(new THREE.Vector3(0.15, 0.05, 0));
    folha.rotation.y = i;
    g.add(folha);
  }

  const topo = curve.getPoint(1);
  for (let i = 0; i < 5; i++) {
    const flor = florMesh(o.florTipo, o.corFlor);
    flor.position.set(
      topo.x + Math.cos(i * 1.3) * 0.2,
      topo.y - 0.1 + (i % 3) * 0.15,
      topo.z + Math.sin(i * 1.3) * 0.2
    );
    g.add(flor);
  }
}

function desenharPlanta(p) {
  const corFolha = new THREE.Color(p.cor);
  const corFlor = new THREE.Color(p.flor);
  const g = state.grupo;
  const v = p.visual || {};
  const habito = v.habito || (p.tipo === 'cipó' ? 'cipó' : p.tipo === 'arvore' ? 'arvore' : p.tipo === 'arvoreta' ? 'arbusto' : 'erva');
  const opts = {
    corFolha: corFolha.getHex(),
    corFlor: corFlor.getHex(),
    folhaTipo: v.folha || 'oval',
    florTipo: v.flor || 'globular',
    fruto: v.fruto || null,
    troncoTipo: v.tronco || (habito === 'erva' || habito === 'cipó' ? 'verde' : 'ereto'),
    espinhos: !!v.espinhos,
    escala: v.altura || 1,
    abertura: v.abertura || 1,
  };

  const vaso = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.5, 0.8, 24), mat(0x8d6e63));
  vaso.position.y = 0.4;
  g.add(vaso);

  const terra = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 24), mat(0x4e342e));
  terra.position.y = 0.82;
  g.add(terra);

  if (habito === 'cipó') criarCipo(g, opts);
  else if (habito === 'erva') criarErva(g, opts);
  else if (habito === 'arbusto') criarArbusto(g, opts);
  else criarArvore(g, opts);

  if (habito === 'arvore') {
    state.camera.position.set(0, 3.0, 7.5);
    state.controls.target.set(0, 2.4, 0);
  } else if (habito === 'cipó') {
    state.camera.position.set(0, 3.2, 7);
    state.controls.target.set(0, 2.6, 0);
  } else if (habito === 'arbusto') {
    state.camera.position.set(0, 2.4, 6.5);
    state.controls.target.set(0, 1.8, 0);
  } else {
    state.camera.position.set(0, 2.0, 6);
    state.controls.target.set(0, 1.3, 0);
  }
}

function desenharMolecula(p) {
  const g = state.grupo;
  const est = p.molecula.estrutura;
  if (est && est.atomos && est.atomos.length) {
    desenharEstrutura(g, p, est);
    return;
  }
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

const CORES_ATOMO = { C: 0x555555, O: 0xd32f2f, N: 0x1e88e5, S: 0xfbc02d };
const RAIO_ATOMO = { C: 0.24, O: 0.22, N: 0.23 };

function desenharEstrutura(g, p, est) {
  const pos = est.atomos.map((a) => new THREE.Vector3(a.x, a.y, 0));
  const box = new THREE.Box3().setFromPoints(pos);
  const centro = box.getCenter(new THREE.Vector3());
  const tam = box.getSize(new THREE.Vector3());
  const escala = 3.6 / Math.max(tam.x, tam.y, 1);
  for (const v of pos) { v.sub(centro).multiplyScalar(escala); v.y += 2; }

  pos.forEach((v, i) => {
    const e = est.atomos[i].e;
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(RAIO_ATOMO[e] ?? 0.24, 20, 16),
      mat(CORES_ATOMO[e] ?? 0x9e9e9e)
    );
    m.position.copy(v);
    g.add(m);
  });

  for (const [i, j, ord] of est.ligacoes) {
    const a = pos[i];
    const b = pos[j];
    if (ord >= 2) {
      const dir = new THREE.Vector3().subVectors(b, a);
      const perp = new THREE.Vector3(-dir.y, dir.x, 0).normalize().multiplyScalar(0.06);
      adicionarLigacao(g, a.clone().add(perp), b.clone().add(perp), 0xcfd8dc);
      adicionarLigacao(g, a.clone().sub(perp), b.clone().sub(perp), 0xcfd8dc);
    } else {
      adicionarLigacao(g, a, b, 0xcfd8dc);
    }
  }

  for (const idx of est.destaque || []) {
    if (!pos[idx]) continue;
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xff7043, transparent: true, opacity: 0.38 })
    );
    halo.position.copy(pos[idx]);
    g.add(halo);
  }

  const info = document.getElementById('overlay-info');
  info.hidden = false;
  info.textContent = `${p.molecula.nome} · Grupos: ${p.molecula.grupos.join(', ')} · Fórmula: ${p.formula}`;

  const fovRad = (state.camera.fov * Math.PI) / 180;
  const alt = Math.max(tam.y * escala, 1);
  const larg = Math.max(tam.x * escala, 1);
  const aspect = state.camera.aspect || 1.6;
  const distV = alt / 2 / Math.tan(fovRad / 2);
  const distH = larg / 2 / Math.tan(fovRad / 2) / aspect;
  const dist = Math.max(distV, distH) * 1.3 + 1;
  state.camera.position.set(0, 2, Math.min(dist, 13.5));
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
    const morfo = p.visual?.morfologia ? `<br/>${p.visual.morfologia}` : '';
    legenda.innerHTML = `<strong>${p.nome}</strong> (<em>${p.cientifico}</em>) · ${p.familia}<br/>${p.regiao}${morfo}<br/>Gire a cena com o mouse; aproxime com a rolagem.`;
  } else if (modo === 'molecula') {
    legenda.innerHTML = `<strong>${p.molecula.nome}</strong> · Função: ${p.funcao} · ${p.formula}<br/>Esqueleto simplificado — átomos: C cinza, O vermelho, N azul. O halo laranja marca o grupo funcional em destaque.`;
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

document.getElementById('btn-audio').addEventListener('click', () => {
  audio.ligado = !audio.ligado;
  const btn = document.getElementById('btn-audio');
  btn.setAttribute('aria-pressed', String(audio.ligado));
  btn.textContent = audio.ligado ? '🔊' : '🔇';
  btn.title = audio.ligado ? 'Desativar narração' : 'Ativar narração';
  if (audio.ligado) falar('Narração ativada.');
  else if ('speechSynthesis' in window) window.speechSynthesis.cancel();
});

document.getElementById('btn-comecar').addEventListener('click', () => {
  const splash = document.getElementById('splash');
  if (!splash) return;
  splash.classList.add('saindo');
  document.body.classList.remove('travado');
  setTimeout(() => splash.remove(), 700);
});

if ('speechSynthesis' in window) window.speechSynthesis.getVoices();

carregar();
