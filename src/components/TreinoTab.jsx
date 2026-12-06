import React, { useState, useMemo } from 'react';
import {
  Dumbbell, Check, X, Plus, Settings2, CalendarDays, Trash2,
  ChevronDown, Wallet, CheckCircle2, XCircle, Sparkles, RotateCcw
} from 'lucide-react';
import {
  normalizarTreino, resumoTreino, mensalidadePaga,
  labelMes, mesDe, mesAtual, hojeISO, parseISO, DIAS_SEMANA, fmt
} from '../utils/treino';

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// ---------- Donut de saldo ----------
const Donut = ({ usados, total, size = 112 }) => {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  const pct = total > 0 ? Math.min(1, usados / total) : 0;
  return (
    <svg width={size} height={size} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="9" className="text-white/20" />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="9"
        strokeLinecap="round" className="text-white transition-all duration-700"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
      />
    </svg>
  );
};

// ---------- Resumo compacto para a tela inicial ----------
export const TreinoResumo = ({ treino: treinoRaw, onOpen }) => {
  const treino = useMemo(() => normalizarTreino(treinoRaw), [treinoRaw]);
  const r = useMemo(() => resumoTreino(treino), [treino]);
  if (r.dias === 0) return null;

  return (
    <button
      onClick={onOpen}
      className="w-full text-left bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 p-4 rounded-3xl shadow-lg shadow-indigo-500/20 active:scale-[0.99] transition-transform relative overflow-hidden"
    >
      <div className="absolute -right-6 -top-8 w-32 h-32 rounded-full bg-white/10 blur-xl" />
      <div className="relative flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/70 flex items-center gap-1.5">
            <Dumbbell className="w-3.5 h-3.5" /> Personal
          </p>
          <p className="text-2xl font-black text-white leading-tight mt-0.5">
            {r.saldo} <span className="text-sm font-bold text-white/80">aula{r.saldo === 1 ? '' : 's'} de saldo</span>
          </p>
          <p className="text-[11px] text-white/70 font-semibold mt-0.5">{fmt(r.valorSaldo)} a usar</p>
        </div>
        <div className="flex flex-col gap-1 items-end shrink-0">
          <span className="px-2 py-0.5 rounded-full bg-emerald-400/25 text-white text-[10px] font-bold uppercase tracking-wide">{r.presencas} presenças</span>
          {r.faltasARepor > 0 ? (
            <span className="px-2 py-0.5 rounded-full bg-rose-400/25 text-white text-[10px] font-bold uppercase tracking-wide">{r.faltasARepor} a repor</span>
          ) : (
            <span className="px-2 py-0.5 rounded-full bg-white/15 text-white text-[10px] font-bold uppercase tracking-wide">sem faltas em aberto</span>
          )}
          {r.pendentes > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold uppercase tracking-wide">{r.pendentes} a marcar</span>
          )}
        </div>
      </div>
    </button>
  );
};

// ---------- Aba completa ----------
export const TreinoTab = ({ treino: treinoRaw, setTreino }) => {
  const treino = useMemo(() => normalizarTreino(treinoRaw), [treinoRaw]);
  const r = useMemo(() => resumoTreino(treino), [treino]);

  const [showConfig, setShowConfig] = useState(false);
  const [showExtra, setShowExtra] = useState(false);
  const [extraData, setExtraData] = useState(hojeISO());
  const [mesesFechados, setMesesFechados] = useState([]);
  const [cfgForm, setCfgForm] = useState(null);

  const patch = (fn) => setTreino(prev => fn(normalizarTreino(prev)));

  const marcar = (aula, status) => {
    const novo = aula.status === status ? null : status;
    if (aula.extra) {
      patch(t => ({ ...t, extras: t.extras.map(e => e.id === aula.id ? { ...e, status: novo } : e) }));
    } else {
      patch(t => {
        const marcas = { ...t.marcas };
        if (novo) marcas[aula.data] = novo; else delete marcas[aula.data];
        return { ...t, marcas };
      });
    }
  };

  const addExtra = () => {
    if (!parseISO(extraData)) return;
    patch(t => ({ ...t, extras: [...t.extras, { id: uid(), data: extraData, status: 'presente' }] }));
    setShowExtra(false);
  };

  const removerExtra = (id) => patch(t => ({ ...t, extras: t.extras.filter(e => e.id !== id) }));

  const toggleMensalidade = (mesRef) =>
    patch(t => ({ ...t, mensalidades: { ...t.mensalidades, [mesRef]: !mensalidadePaga(t, mesRef) } }));

  const abrirConfig = () => { setCfgForm({ ...treino.config }); setShowConfig(true); };
  const salvarConfig = () => {
    patch(t => ({
      ...t,
      config: {
        ...t.config,
        inicio: cfgForm.inicio,
        valorMensal: Number(cfgForm.valorMensal) || t.config.valorMensal,
        valorAula: Number(cfgForm.valorAula) || t.config.valorAula,
        dias: cfgForm.dias.length ? [...cfgForm.dias].sort((a, b) => a - b) : t.config.dias,
        hora: cfgForm.hora,
      },
    }));
    setShowConfig(false);
  };

  // Agrupa as aulas por mês (mês mais recente primeiro)
  const grupos = useMemo(() => {
    const g = {};
    r.aulas.forEach(a => { const m = mesDe(a.data); (g[m] = g[m] || []).push(a); });
    return Object.entries(g).sort((a, b) => b[0].localeCompare(a[0]));
  }, [r.aulas]);

  const hoje = hojeISO();
  const mAtual = mesAtual();

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Dumbbell className="w-6 h-6 text-indigo-500" /> Treino
          </h2>
          <p className="text-xs text-slate-500 font-semibold mt-0.5">
            {treino.config.dias.map(d => DIAS_SEMANA[d]).join(' · ')} às {treino.config.hora} · {fmt(treino.config.valorAula)}/aula
          </p>
        </div>
        <button onClick={abrirConfig} className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center active:scale-90 transition-transform">
          <Settings2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
        </button>
      </div>

      {/* Hero: saldo de aulas */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 p-5 shadow-xl shadow-indigo-500/25">
        <div className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -left-12 -bottom-16 w-40 h-40 rounded-full bg-fuchsia-400/20 blur-2xl" />
        <div className="relative flex items-center gap-5">
          <div className="relative">
            <Donut usados={r.presencas} total={r.creditos} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-black text-white leading-none">{r.saldo}</span>
              <span className="text-[9px] font-bold uppercase tracking-widest text-white/70 mt-0.5">saldo</span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">Aulas disponíveis</p>
            <p className="text-xl font-black text-white mt-0.5">{fmt(r.valorSaldo)}</p>
            <div className="mt-2.5 space-y-1 text-[11px] font-semibold text-white/80">
              <p>{r.presencas} de {r.creditos} aulas usadas</p>
              <p>{r.mensalidadesPagas} mensalidade{r.mensalidadesPagas === 1 ? '' : 's'} · {fmt(r.investido)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Números */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Dias', valor: r.dias, Icon: CalendarDays, cls: 'text-slate-900 dark:text-white', bg: 'bg-slate-100 dark:bg-slate-800' },
          { label: 'Presenças', valor: r.presencas, Icon: CheckCircle2, cls: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10' },
          {
            label: 'Faltas', valor: r.faltas, Icon: XCircle, cls: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-500/10',
            nota: r.faltas > 0 ? (r.faltasARepor > 0 ? `${r.faltasARepor} a repor` : 'todas repostas') : null,
          },
        ].map(({ label, valor, Icon, cls, bg, nota }) => (
          <div key={label} className={`${bg} rounded-2xl p-3 flex flex-col items-center gap-0.5`}>
            <Icon className={`w-4 h-4 ${cls} opacity-70`} />
            <span className={`text-2xl font-black leading-none ${cls}`}>{valor}</span>
            <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">{label}</span>
            {nota && <span className="text-[9px] font-semibold text-slate-500 leading-none">{nota}</span>}
          </div>
        ))}
      </div>

      {r.faltasARepor > 0 && (
        <div className="flex items-center gap-2.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl px-3.5 py-2.5">
          <RotateCcw className="w-4 h-4 text-amber-500 shrink-0" />
          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 leading-snug">
            {r.faltasARepor} falta{r.faltasARepor === 1 ? '' : 's'} em aberto ({fmt(r.valorFaltas)}).
            {r.reposicoes > 0 && ` As outras ${r.reposicoes} já foram compensadas em outros dias.`} Use <strong>Aula extra</strong> para lançar a reposição.
          </p>
        </div>
      )}

      {r.faltas > 0 && r.faltasARepor === 0 && (
        <div className="flex items-center gap-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl px-3.5 py-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 leading-snug">
            Nenhuma falta em aberto — todas as {r.faltas} foram compensadas em outros dias.
          </p>
        </div>
      )}

      {/* Ações */}
      <div className="flex gap-2">
        <button onClick={() => { setExtraData(hojeISO()); setShowExtra(v => !v); }}
          className="flex-1 flex items-center justify-center gap-1.5 bg-indigo-500 text-white rounded-2xl py-2.5 text-xs font-bold uppercase tracking-wide active:scale-95 transition-transform shadow-lg shadow-indigo-500/25">
          <Plus className="w-4 h-4" /> Aula extra
        </button>
      </div>

      {showExtra && (
        <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl p-3 space-y-2.5 animate-in slide-in-from-top-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Aula de reposição
          </p>
          <input type="date" value={extraData} onChange={e => setExtraData(e.target.value)}
            className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 dark:text-white" />
          <div className="flex gap-2">
            <button onClick={addExtra} className="flex-1 bg-emerald-500 text-white rounded-xl py-2 text-xs font-bold uppercase tracking-wide active:scale-95">Incluir</button>
            <button onClick={() => setShowExtra(false)} className="px-4 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl py-2 text-xs font-bold uppercase tracking-wide active:scale-95">Cancelar</button>
          </div>
        </div>
      )}

      {/* Mensalidades */}
      <div className="bg-slate-100/80 dark:bg-slate-800/80 rounded-3xl p-4 border border-slate-200 dark:border-slate-700/50">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5 mb-2.5">
          <Wallet className="w-3.5 h-3.5 text-indigo-500" /> Mensalidades · {r.aulasPorMensalidade} aulas cada
        </p>
        <div className="flex flex-wrap gap-1.5">
          {r.meses.map(m => {
            const paga = mensalidadePaga(treino, m);
            return (
              <button key={m} onClick={() => toggleMensalidade(m)}
                className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wide transition-all active:scale-95 flex items-center gap-1 ${
                  paga ? 'bg-emerald-500 text-white shadow shadow-emerald-500/30' : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                }`}>
                {paga ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                {labelMes(m).slice(0, 3)}/{m.slice(2, 4)}
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-slate-500 mt-2">Toque para marcar/desmarcar o pagamento do mês.</p>
      </div>

      {/* Lista de aulas */}
      <div className="space-y-3">
        {grupos.map(([mes, aulas]) => {
          const fechado = mesesFechados.includes(mes);
          const pres = aulas.filter(a => a.status === 'presente').length;
          const falt = aulas.filter(a => a.status === 'falta').length;
          return (
            <div key={mes} className="bg-white dark:bg-slate-800/50 rounded-3xl border border-slate-200 dark:border-slate-700/50 overflow-hidden">
              <button onClick={() => setMesesFechados(prev => fechado ? prev.filter(x => x !== mes) : [...prev, mes])}
                className="w-full flex items-center justify-between px-4 py-3 active:bg-slate-50 dark:active:bg-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`text-sm font-black ${mes === mAtual ? 'text-indigo-500' : 'text-slate-800 dark:text-slate-200'}`}>
                    {labelMes(mes)}
                  </span>
                  {mes === mAtual && <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-500 text-[9px] font-bold uppercase tracking-wide">Atual</span>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-bold text-emerald-500">{pres}✓</span>
                  {falt > 0 && <span className="text-[10px] font-bold text-rose-500">{falt}✕</span>}
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${fechado ? '' : 'rotate-180'}`} />
                </div>
              </button>

              {!fechado && (
                <div className="px-3 pb-3 space-y-1.5">
                  {aulas.map(a => {
                    const d = parseISO(a.data);
                    const futura = a.data > hoje;
                    const isHoje = a.data === hoje;
                    return (
                      <div key={a.id}
                        className={`flex items-center gap-2 rounded-2xl px-3 py-2 transition-colors ${
                          a.status === 'presente' ? 'bg-emerald-500/10'
                          : a.status === 'falta' ? 'bg-rose-500/10'
                          : isHoje ? 'bg-indigo-500/10 ring-1 ring-indigo-500/30'
                          : 'bg-slate-100/70 dark:bg-slate-800'
                        }`}>
                        <div className="w-10 shrink-0 text-center">
                          <p className={`text-lg font-black leading-none ${futura ? 'text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-white'}`}>
                            {String(d.getDate()).padStart(2, '0')}
                          </p>
                          <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">{DIAS_SEMANA[d.getDay()]}</p>
                        </div>

                        <div className="flex-1 min-w-0">
                          {a.extra && (
                            <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-500 text-[9px] font-bold uppercase tracking-wide">Reposição</span>
                          )}
                          {isHoje && !a.extra && (
                            <span className="px-1.5 py-0.5 rounded-full bg-indigo-500 text-white text-[9px] font-bold uppercase tracking-wide">Hoje</span>
                          )}
                          {!a.extra && !isHoje && (
                            <p className="text-[11px] font-semibold text-slate-500">{treino.config.hora}</p>
                          )}
                          {a.extra && <p className="text-[10px] text-slate-500 mt-0.5">{treino.config.hora}</p>}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button onClick={() => marcar(a, 'presente')} aria-label="Presença"
                            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all active:scale-90 ${
                              a.status === 'presente'
                                ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                                : 'bg-white dark:bg-slate-700 text-emerald-500 border border-emerald-500/30'
                            }`}>
                            <Check className="w-4 h-4" strokeWidth={3} />
                          </button>
                          <button onClick={() => marcar(a, 'falta')} aria-label="Falta"
                            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all active:scale-90 ${
                              a.status === 'falta'
                                ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                                : 'bg-white dark:bg-slate-700 text-rose-500 border border-rose-500/30'
                            }`}>
                            <X className="w-4 h-4" strokeWidth={3} />
                          </button>
                          {a.extra && (
                            <button onClick={() => removerExtra(a.id)} aria-label="Remover aula extra"
                              className="w-7 h-9 flex items-center justify-center text-slate-400 active:scale-90">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Configuração */}
      {showConfig && cfgForm && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowConfig(false)} />
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl p-5 space-y-3.5 animate-in slide-in-from-bottom">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Configurar treino</h3>
              <button onClick={() => setShowConfig(false)} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Mensalidade</span>
                <input type="number" inputMode="decimal" value={cfgForm.valorMensal}
                  onChange={e => setCfgForm(f => ({ ...f, valorMensal: e.target.value }))}
                  className="mt-1 w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-sm font-bold text-slate-900 dark:text-white" />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Valor da aula</span>
                <input type="number" inputMode="decimal" value={cfgForm.valorAula}
                  onChange={e => setCfgForm(f => ({ ...f, valorAula: e.target.value }))}
                  className="mt-1 w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-sm font-bold text-slate-900 dark:text-white" />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Início</span>
                <input type="date" value={cfgForm.inicio}
                  onChange={e => setCfgForm(f => ({ ...f, inicio: e.target.value }))}
                  className="mt-1 w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-sm font-bold text-slate-900 dark:text-white" />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Horário</span>
                <input type="time" value={cfgForm.hora}
                  onChange={e => setCfgForm(f => ({ ...f, hora: e.target.value }))}
                  className="mt-1 w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-sm font-bold text-slate-900 dark:text-white" />
              </label>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Dias da semana</span>
              <div className="flex gap-1.5 mt-1.5">
                {DIAS_SEMANA.map((nome, idx) => {
                  const on = cfgForm.dias.includes(idx);
                  return (
                    <button key={idx}
                      onClick={() => setCfgForm(f => ({ ...f, dias: on ? f.dias.filter(d => d !== idx) : [...f.dias, idx] }))}
                      className={`flex-1 py-2 rounded-xl text-[10px] font-bold uppercase transition-all active:scale-95 ${
                        on ? 'bg-indigo-500 text-white shadow shadow-indigo-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}>
                      {nome}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-[10px] text-slate-500 leading-snug">
              Mudar os dias ou o início não apaga as marcações já feitas — elas ficam guardadas por data.
            </p>

            <button onClick={salvarConfig}
              className="w-full bg-indigo-500 text-white rounded-2xl py-3 text-sm font-bold uppercase tracking-wide active:scale-95 shadow-lg shadow-indigo-500/25">
              Salvar
            </button>
            <div className="h-safe" />
          </div>
        </div>
      )}
    </div>
  );
};
