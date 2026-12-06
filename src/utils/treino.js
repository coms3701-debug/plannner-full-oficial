// Controle de aulas com personal trainer.
// Modelo: mensalidade fixa compra N aulas (valorMensal / valorAula).
// As aulas agendadas são geradas pelos dias da semana combinados, a partir da data de início.
// Presença abate crédito; falta não abate (fica como aula a repor). Aulas extras são reposições.

const pad = (n) => String(n).padStart(2, '0');

export const TREINO_DEFAULT = {
  config: {
    inicio: '2026-10-01',
    valorMensal: 1040,
    valorAula: 130,
    dias: [2, 4], // 0=Dom ... 2=Ter, 4=Qui
    hora: '06:00',
  },
  marcas: {},        // { 'YYYY-MM-DD': 'presente' | 'falta' }
  extras: [],        // [{ id, data, status }]
  mensalidades: {},  // { 'YYYY-MM': true | false } — só os ajustes manuais
};

export const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseISO = (s) => {
  if (typeof s !== 'string') return null;
  const [y, m, d] = s.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

export const hojeISO = () => toISO(new Date());
export const mesDe = (iso) => String(iso || '').slice(0, 7);
export const mesAtual = () => mesDe(hojeISO());

export const labelMes = (mesRef) => {
  const [y, m] = String(mesRef).split('-').map(Number);
  if (!y || !m) return mesRef;
  const nomes = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  return `${nomes[m - 1]} ${y}`;
};

export const fmt = (n) =>
  (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });

// Normaliza o estado vindo do storage/nuvem (nunca confia no formato)
export const normalizarTreino = (raw) => {
  const base = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const cfg = base.config && typeof base.config === 'object' ? base.config : {};
  const dias = Array.isArray(cfg.dias) && cfg.dias.length > 0
    ? cfg.dias.filter(d => Number.isInteger(d) && d >= 0 && d <= 6)
    : TREINO_DEFAULT.config.dias;
  return {
    config: {
      inicio: parseISO(cfg.inicio) ? cfg.inicio : TREINO_DEFAULT.config.inicio,
      valorMensal: Number(cfg.valorMensal) > 0 ? Number(cfg.valorMensal) : TREINO_DEFAULT.config.valorMensal,
      valorAula: Number(cfg.valorAula) > 0 ? Number(cfg.valorAula) : TREINO_DEFAULT.config.valorAula,
      dias: dias.length ? dias.sort((a, b) => a - b) : TREINO_DEFAULT.config.dias,
      hora: typeof cfg.hora === 'string' && cfg.hora ? cfg.hora : TREINO_DEFAULT.config.hora,
    },
    marcas: base.marcas && typeof base.marcas === 'object' && !Array.isArray(base.marcas) ? base.marcas : {},
    extras: Array.isArray(base.extras) ? base.extras.filter(e => e && e.id && parseISO(e.data)) : [],
    mensalidades: base.mensalidades && typeof base.mensalidades === 'object' && !Array.isArray(base.mensalidades) ? base.mensalidades : {},
  };
};

// Lista de meses do início até o mês atual (inclusive)
export const mesesDoPeriodo = (inicioISO) => {
  const ini = parseISO(inicioISO) || new Date();
  const fim = new Date();
  const out = [];
  let y = ini.getFullYear();
  let m = ini.getMonth();
  for (let i = 0; i < 240; i++) {
    out.push(`${y}-${pad(m + 1)}`);
    if (y === fim.getFullYear() && m === fim.getMonth()) break;
    m += 1;
    if (m > 11) { m = 0; y += 1; }
  }
  return out;
};

// Mensalidade paga? Padrão: todo mês já iniciado conta como pago (ajustável no app)
export const mensalidadePaga = (treino, mesRef) => {
  const v = treino.mensalidades?.[mesRef];
  if (typeof v === 'boolean') return v;
  return mesRef <= mesAtual();
};

// Gera todas as aulas (agendadas + extras) do início até o fim do mês atual
export const gerarAulas = (treino) => {
  const { config } = treino;
  const ini = parseISO(config.inicio);
  if (!ini) return [];
  const agora = new Date();
  const fim = new Date(agora.getFullYear(), agora.getMonth() + 1, 0); // último dia do mês atual
  const aulas = [];
  const cursor = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate());
  for (let i = 0; i < 2000 && cursor <= fim; i++) {
    if (config.dias.includes(cursor.getDay())) {
      const iso = toISO(cursor);
      aulas.push({ id: `fix-${iso}`, data: iso, extra: false, status: treino.marcas?.[iso] || null });
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  treino.extras.forEach(e => {
    aulas.push({ id: e.id, data: e.data, extra: true, status: e.status || null });
  });
  return aulas.sort((a, b) => a.data.localeCompare(b.data) || (a.extra ? 1 : -1));
};

// Resumo: dias, presenças, faltas, créditos e saldo
export const resumoTreino = (treino) => {
  const aulas = gerarAulas(treino);
  const aulasPorMensalidade = Math.max(1, Math.round(treino.config.valorMensal / treino.config.valorAula));
  const meses = mesesDoPeriodo(treino.config.inicio);
  const mensalidadesPagas = meses.filter(m => mensalidadePaga(treino, m)).length;
  const creditos = mensalidadesPagas * aulasPorMensalidade;
  const presencas = aulas.filter(a => a.status === 'presente').length;
  const faltas = aulas.filter(a => a.status === 'falta').length;
  // Aulas extras já realizadas em outros dias da semana — cada uma compensa uma falta
  const reposicoes = aulas.filter(a => a.extra && a.status === 'presente').length;
  const faltasARepor = Math.max(0, faltas - reposicoes);
  const hoje = hojeISO();
  const pendentes = aulas.filter(a => !a.status && a.data <= hoje).length;
  return {
    aulas,
    meses,
    aulasPorMensalidade,
    mensalidadesPagas,
    creditos,
    presencas,
    faltas,
    reposicoes,
    faltasARepor,
    pendentes,
    dias: aulas.length,
    saldo: creditos - presencas,
    investido: mensalidadesPagas * treino.config.valorMensal,
    valorSaldo: (creditos - presencas) * treino.config.valorAula,
    valorFaltas: faltasARepor * treino.config.valorAula,
  };
};
