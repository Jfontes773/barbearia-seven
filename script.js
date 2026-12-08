// =====================================================
//  CONFIGURAÇÃO DA BARBEARIA  (edite só aqui)
// =====================================================
const WHATSAPP = '5562993801060';        // número com DDI + DDD
const GOOGLE_REVIEW_URL = '';            // link de avaliação do Google (deixe '' para não mostrar o pedido)
const HORARIO_INICIO = '09:00';
const HORARIO_FIM = '18:00';
const PASSO_MINUTOS = 60;

// Firebase é OPCIONAL: serve para bloquear horários já reservados.
// Deixe null para o site funcionar só com WhatsApp.
// Para ativar, crie um projeto Firebase NOVO para esta barbearia e cole a config aqui.
const FIREBASE_CONFIG = null;

// Lista de produtos (opcional). Se ficar vazia, a etapa de produtos é pulada.
const PRODUTOS = [
    // { nome: "Pomada Modeladora", preco: 34.99 },
];

// Catálogo do modal de agendamento (confirme os preços com o cliente)
const SERVICOS = [
    { nome: 'Selecionar...', valor: null, placeholder: true },
    { nome: 'Acabamento', valor: 20.00 },
    { nome: 'Corte Máquina', valor: 40.00 },
    { nome: 'Corte Tesoura', valor: 50.00 },
    { nome: 'Máquina e Tesoura', valor: 40.00 },
    { nome: 'Corte Infantil', valor: 50.00 },
    { nome: 'Taper Fade', valor: 40.00 },
    { nome: 'Navalhado', valor: 45.00 },
    { nome: 'Barba', valor: 40.00 },
    { nome: 'Sobrancelha', valor: 25.00 },
    { nome: 'Luzes', valor: 100.00 },
    { nome: 'Barba + Acabamento', valor: 55.00 },
    { nome: 'Barba + Hidratação', valor: 55.00 },
    { nome: 'Barba + Sobrancelha', valor: 55.00 },
    { nome: 'Corte + Barba', valor: 75.00 },
    { nome: 'Corte + Sobrancelha', valor: 65.00 },
    { nome: 'Corte + Barba + Sobrancelha', valor: 90.00 },
    { nome: 'Corte + Pigmentação + Barba', valor: 100.00 },
    { nome: 'Corte + Luzes', valor: 115.00 },
    { nome: 'Corte + Luzes + Sobrancelha', valor: 140.00 },
];

// =====================================================
//  Navegação mobile & rolagem suave
// =====================================================
const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');
menuToggle?.addEventListener('click', () => {
    navLinks.classList.toggle('active');
    const icon = menuToggle.querySelector('i');
    navLinks.classList.contains('active')
        ? icon.classList.replace('bx-menu', 'bx-x')
        : icon.classList.replace('bx-x', 'bx-menu');
});
document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
        e.preventDefault();
        const t = document.querySelector(a.getAttribute('href'));
        if (!t) return;
        window.scrollTo({ top: t.getBoundingClientRect().top + window.pageYOffset - 80, behavior: 'smooth' });
        navLinks?.classList.remove('active');
    });
});

// =====================================================
//  Estado
// =====================================================
let ctx = { profissional: null, wa: WHATSAPP };
let agendamento = { nomeCliente: '', produtos: [], totalProdutos: 0, servico: null };

const toBRL = (n) => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const slug = (s) => (s || 'barbeiro').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

function abrirModal(id) { document.getElementById(id).style.display = 'flex'; }
function fecharModal(id) { document.getElementById(id).style.display = 'none'; }
window.fecharModal = fecharModal;

// =====================================================
//  Fluxo: Nome → Produtos (opcional) → Data/Hora/Serviço
// =====================================================
const nomeClienteInput = document.getElementById('nomeCliente');
document.getElementById('btnClienteContinuar')?.addEventListener('click', () => {
    const nome = (nomeClienteInput.value || '').trim();
    if (!nome) { alert('Digite seu nome para continuar.'); return; }
    agendamento.nomeCliente = nome;
    fecharModal('modalCliente');
    PRODUTOS.length ? abrirModalProdutos() : abrirModalAgendamento();
});

// Produtos
const produtosContainer = document.getElementById('produtosContainer');
const prodTotalSpan = document.getElementById('prodTotal');
function renderProdutos() {
    produtosContainer.innerHTML = '';
    PRODUTOS.forEach((p, i) => {
        const card = document.createElement('div');
        card.className = 'prod-card';
        card.innerHTML = `
      <div class="p-name">${p.nome}</div>
      <div class="p-price">${toBRL(p.preco)}</div>
      <small class="muted">Toque para selecionar</small>`;
        card.addEventListener('click', () => toggleProduto(i, card));
        produtosContainer.appendChild(card);
    });
}
function toggleProduto(index, cardEl) {
    const item = PRODUTOS[index];
    const exists = agendamento.produtos.find(pr => pr.nome === item.nome);
    if (exists) {
        agendamento.produtos = agendamento.produtos.filter(pr => pr.nome !== item.nome);
        cardEl.classList.remove('active');
    } else {
        agendamento.produtos.push({ nome: item.nome, preco: item.preco });
        cardEl.classList.add('active');
    }
    agendamento.totalProdutos = agendamento.produtos.reduce((s, it) => s + (it.preco || 0), 0);
    prodTotalSpan.textContent = toBRL(agendamento.totalProdutos);
}
function abrirModalProdutos() {
    agendamento.produtos = [];
    agendamento.totalProdutos = 0;
    prodTotalSpan.textContent = toBRL(0);
    renderProdutos();
    abrirModal('modalProdutos');
}
const seguirParaAgenda = () => { fecharModal('modalProdutos'); abrirModalAgendamento(); };
document.getElementById('btnProdutosPular')?.addEventListener('click', seguirParaAgenda);
document.getElementById('btnProdutosContinuar')?.addEventListener('click', seguirParaAgenda);

// Data / hora
const dataInput = document.getElementById('data');
const horaSelect = document.getElementById('hora');

function gerarIntervalos(inicio, fim, passoMin) {
    const out = [];
    let [h, m] = inicio.split(':').map(Number);
    const [hF, mF] = fim.split(':').map(Number);
    while (h < hF || (h === hF && m <= mF)) {
        out.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
        m += passoMin;
        while (m >= 60) { m -= 60; h += 1; }
    }
    return out;
}
function fillHoras() {
    horaSelect.innerHTML = `<option value="">Selecione um horário</option>` +
        gerarIntervalos(HORARIO_INICIO, HORARIO_FIM, PASSO_MINUTOS).map(h => `<option>${h}</option>`).join('');
}
function resetSelectVisual() {
    for (const opt of horaSelect.options) {
        if (!opt.value) continue;
        opt.disabled = false;
        opt.classList.remove('reservado');
    }
}
function abrirModalAgendamento() {
    const hoje = new Date();
    const y = hoje.getFullYear();
    const m = String(hoje.getMonth() + 1).padStart(2, '0');
    const d = String(hoje.getDate()).padStart(2, '0');
    dataInput.min = `${y}-${m}-${d}`;
    dataInput.value = '';
    fillHoras();
    horaSelect.value = '';
    resetSelectVisual();
    document.getElementById('servicoDisplay').value = agendamento.servico
        ? `${agendamento.servico.nome} — ${toBRL(agendamento.servico.valor)}` : '';
    abrirModal('modal');
}

// Botões dos barbeiros
document.querySelectorAll('.openModalBtn').forEach(btn => {
    btn.addEventListener('click', () => {
        ctx.profissional = btn.dataset.pro || 'Barbeiro';
        ctx.wa = btn.dataset.wa || WHATSAPP;
        abrirModal('modalCliente');
    });
});

// =====================================================
//  Firebase (opcional) — bloqueia horários já reservados
// =====================================================
let fb = null;
async function initFirebase() {
    if (!FIREBASE_CONFIG) return;
    try {
        const base = 'https://www.gstatic.com/firebasejs/10.12.2/';
        const [{ initializeApp }, store, { getAuth, signInAnonymously }] = await Promise.all([
            import(base + 'firebase-app.js'),
            import(base + 'firebase-firestore.js'),
            import(base + 'firebase-auth.js'),
        ]);
        const app = initializeApp(FIREBASE_CONFIG);
        await signInAnonymously(getAuth(app));
        fb = { db: store.getFirestore(app), ...store };
    } catch (e) {
        console.error('Firebase indisponível, seguindo só com WhatsApp:', e);
    }
}
const fbReady = initFirebase();

const diaProfKey = (ymd, prof) => `${ymd}#${slug(prof)}`;
const docKey = (ymd, hhmm, prof) => `ag_${ymd}_${hhmm}_${slug(prof)}`;

async function carregarIndisponiveis() {
    await fbReady;
    if (!fb || !dataInput?.value) return;
    resetSelectVisual();
    try {
        const q = fb.query(fb.collection(fb.db, 'agendamentos'),
            fb.where('diaProf', '==', diaProfKey(dataInput.value, ctx.profissional)));
        const snap = await fb.getDocs(q);
        const ocupadas = new Set();
        snap.forEach(d => { if (d.data()?.hora) ocupadas.add(d.data().hora); });
        for (const opt of horaSelect.options) {
            if (!opt.value) continue;
            const ocupado = ocupadas.has(opt.value);
            opt.disabled = ocupado;
            opt.classList.toggle('reservado', ocupado);
            if (ocupado && horaSelect.value === opt.value) horaSelect.value = '';
        }
    } catch (e) {
        console.error('Erro ao carregar horários:', e);
    }
}
dataInput?.addEventListener('change', carregarIndisponiveis);

// =====================================================
//  Modal de serviço
// =====================================================
const servicoDisplay = document.getElementById('servicoDisplay');
const servicoLista = document.getElementById('servicoLista');
const svcSearch = document.getElementById('svcSearch');
let svcFilterText = '';
const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function getFilteredServicos() {
    const base = SERVICOS.slice(1);
    if (!svcFilterText.trim()) return [SERVICOS[0], ...base];
    const f = norm(svcFilterText);
    return [SERVICOS[0], ...base.filter(s => norm(s.nome).includes(f))];
}
function renderListaServicos() {
    servicoLista.innerHTML = getFilteredServicos().map((s) => {
        const checked = agendamento.servico
            ? (agendamento.servico.nome === s.nome ? 'checked' : '')
            : (s.placeholder ? 'checked' : '');
        const sub = s.placeholder ? '' : `<div class="svc-muted">${toBRL(s.valor)}</div>`;
        return `
      <label class="svc-row">
        <div class="svc-left">
          <div class="svc-name">${s.nome}</div>
          ${sub}
        </div>
        <input class="svc-radio" type="radio" name="svc" value="${s.nome}" ${checked} />
      </label>`;
    }).join('');
}
function abrirServico() {
    svcFilterText = '';
    if (svcSearch) svcSearch.value = '';
    renderListaServicos();
    abrirModal('servicoModal');
}
servicoDisplay?.addEventListener('click', abrirServico);
document.getElementById('servicoCancelar')?.addEventListener('click', () => fecharModal('servicoModal'));
svcSearch?.addEventListener('input', (e) => { svcFilterText = e.target.value || ''; renderListaServicos(); });

const confirmarBtn = document.getElementById('confirmarBtn');
document.getElementById('servicoConfirmarWpp')?.addEventListener('click', () => {
    const sel = servicoLista.querySelector('input[name="svc"]:checked');
    const s = sel && SERVICOS.find(x => x.nome === sel.value);
    if (!s || s.placeholder) { alert('Selecione um serviço.'); return; }
    agendamento.servico = { nome: s.nome, valor: s.valor };
    servicoDisplay.value = `${s.nome} — ${toBRL(s.valor)}`;
    fecharModal('servicoModal');
    if (dataInput.value && horaSelect.value) confirmarBtn.click();
});

// =====================================================
//  Confirmar agendamento → WhatsApp
// =====================================================
confirmarBtn?.addEventListener('click', async () => {
    const data = dataInput?.value;
    const hora = horaSelect?.value;
    if (!data || !hora) { alert('Selecione data e horário.'); return; }
    if (!agendamento.servico) { alert('Selecione o serviço.'); abrirServico(); return; }

    confirmarBtn.disabled = true;
    const originalText = confirmarBtn.textContent;
    confirmarBtn.textContent = 'Reservando...';

    try {
        await fbReady;
        if (fb) {
            const ref = fb.doc(fb.db, 'agendamentos', docKey(data, hora, ctx.profissional));
            if ((await fb.getDoc(ref)).exists()) {
                await carregarIndisponiveis();
                alert('Este horário já foi reservado. Escolha outro, por favor.');
                return;
            }
            await fb.setDoc(ref, {
                dataISO: data,
                hora,
                profissional: slug(ctx.profissional),
                diaProf: diaProfKey(data, ctx.profissional),
                barbeiroNome: ctx.profissional,
                clienteNome: agendamento.nomeCliente,
                servico: agendamento.servico.nome,
                valor: agendamento.servico.valor ?? 0,
                produtos: agendamento.produtos,
                totalProdutos: agendamento.totalProdutos,
                createdAt: fb.serverTimestamp()
            });
            await carregarIndisponiveis();
        }

        const dataBR = new Date(`${data}T00:00:00`).toLocaleDateString('pt-BR');
        const servicoTxt = `Serviço: ${agendamento.servico.nome} (${toBRL(agendamento.servico.valor)})`;
        const produtosTxt = agendamento.produtos.length
            ? `Produtos: ${agendamento.produtos.map(p => `${p.nome} (${toBRL(p.preco)})`).join(', ')} | Total: ${toBRL(agendamento.totalProdutos)}`
            : '';
        const verbo = fb ? 'Agendamento confirmado' : 'Gostaria de agendar';

        const mensagem = [
            `Olá! Sou ${agendamento.nomeCliente}.`,
            `${verbo} com ${ctx.profissional} para o dia ${dataBR} às ${hora}.`,
            servicoTxt,
            produtosTxt
        ].filter(Boolean).join('\n');

        window.open(`https://wa.me/${ctx.wa}?text=${encodeURIComponent(mensagem)}`, '_blank');

        fecharModal('modal');
        const reviewBtn = document.getElementById('btnAvaliarGoogle');
        if (GOOGLE_REVIEW_URL && reviewBtn) {
            reviewBtn.href = GOOGLE_REVIEW_URL;
            setTimeout(() => abrirModal('modalAvaliacao'), 400);
        }
    } catch (err) {
        console.error('[RESERVA]', err);
        alert('Não foi possível concluir a reserva. Tente novamente.');
    } finally {
        confirmarBtn.disabled = false;
        confirmarBtn.textContent = originalText || 'Agendar';
    }
});

// Fechar modal clicando fora
window.addEventListener('click', (e) => {
    document.querySelectorAll('.modal').forEach(m => { if (e.target === m) m.style.display = 'none'; });
});
