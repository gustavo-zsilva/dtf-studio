import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Ban,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Copy,
  CopyPlus,
  Download,
  Eye,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Square,
  StickyNote,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  ATTENDANCE_STORAGE_KEY,
  CHANNELS,
  CUSTOM_TEMPLATES_KEY,
  ORDER_TYPES,
  SCRIPTS,
  buildPhasesForType,
  buildStatusSummary,
  createAttendance,
  extractTemplateFromPhases,
  getAttendanceStats,
  getPhaseStats,
  nowStamp,
} from "./attendanceData.js";

const card = "rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4";
const inputCls = "w-full min-w-0 rounded border border-blue-200 dark:border-slate-600 bg-blue-50 dark:bg-slate-800 text-blue-900 dark:text-blue-100 font-semibold px-2.5 py-2 text-sm";
const btn = "inline-flex items-center justify-center gap-1.5 rounded border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors";
const primaryBtn = "inline-flex items-center justify-center gap-1.5 rounded bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 px-3.5 py-2 text-sm font-semibold hover:opacity-90 transition-opacity";

const brl = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function useStored(key, init) {
  const [v, set] = useState(() => {
    try {
      const s = JSON.parse(localStorage.getItem(key));
      return s ?? init;
    } catch {
      return init;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
  }, [key, v]);
  return [v, set];
}

function TypeBadge({ type }) {
  const map = {
    lote: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-transparent",
    individual: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-transparent",
    stamp: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-transparent",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-bold ${map[type] || map.individual}`}>
      {ORDER_TYPES[type]?.short || "Pedido"}
    </span>
  );
}

function AttendanceModal({ initial, editing, hist, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    clientName: initial?.clientName || "",
    channel: initial?.channel || "WhatsApp",
    type: initial?.type || "lote",
    qty: initial?.qty || "",
    deadline: initial?.deadline || "",
    notes: initial?.notes || "",
    budgetNote: initial?.budgetNote || "",
  }));
  const [selectedBudgetId, setSelectedBudgetId] = useState("");
  const [err, setErr] = useState("");

  const applyBudget = (id) => {
    setSelectedBudgetId(id);
    const h = hist.find((x) => String(x.id) === String(id));
    if (!h) return;
    const isStamp = h.mode === "Somente Estampa";
    const inferredType = isStamp ? "stamp" : Number(h.qty) >= 5 ? "lote" : "individual";
    const sale = h.sale ?? h.price * h.qty;
    const profit = h.profit ?? sale - (h.total ?? h.unit * h.qty);
    const budgetSummary = `Orçamento salvo (${h.date}): ${h.qty} un. · Venda ${brl(sale)} · Lucro est. ${brl(profit)}`;
    setForm((f) => ({
      ...f,
      clientName: h.name && h.name !== "Sem nome" ? h.name : f.clientName,
      type: inferredType,
      qty: h.qty ? String(h.qty) : f.qty,
      notes: f.notes ? f.notes : budgetSummary,
      budgetNote: budgetSummary,
    }));
  };

  const submit = (e) => {
    e.preventDefault();
    if (!form.clientName.trim()) {
      setErr("Informe o nome do cliente ou turma.");
      return;
    }
    onSave(form);
  };

  return (
    <div className="fixed inset-0 z-30 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label={editing ? "Editar atendimento" : "Novo atendimento"}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{editing ? "Editar atendimento" : "Novo atendimento"}</h2>
          <button type="button" className={btn} aria-label="Fechar" onClick={onClose}><X size={16} /></button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          {!editing && hist.length > 0 && (
            <label className="block text-sm">
              <span className="block mb-1 font-semibold">Puxar de orçamento salvo (opcional)</span>
              <select className={inputCls} value={selectedBudgetId} onChange={(e) => applyBudget(e.target.value)}>
                <option value="">— Preencher manualmente —</option>
                {hist.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.qty} un. · {h.mode || "Completo"} · {h.date})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-sm">
            <span className="block mb-1 font-semibold">Nome do cliente / turma *</span>
            <input
              autoFocus
              className={inputCls}
              value={form.clientName}
              onChange={(e) => { setErr(""); setForm((f) => ({ ...f, clientName: e.target.value })); }}
              placeholder="Ex.: Turma Boxe — Prof. Marcos"
            />
            {err && <span className="text-xs text-red-600 dark:text-red-400 font-semibold mt-1 block">{err}</span>}
          </label>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="block mb-1 font-semibold">Tipo de atendimento</span>
              <select className={inputCls} value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
                {Object.values(ORDER_TYPES).map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="block mb-1 font-semibold">Canal</span>
              <select className={inputCls} value={form.channel} onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value }))}>
                {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          </div>

          {form.type === "stamp" && (
            <p className="text-xs rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 px-2.5 py-2">
              Modo <b>Só Estampa</b>: etapas de compra e conferência de camisetas lisas serão marcadas como <b>Não se aplica</b>.
            </p>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="block mb-1 font-semibold">Quantidade estimada</span>
              <input
                className={inputCls}
                type="number"
                min="1"
                step="1"
                value={form.qty}
                onChange={(e) => setForm((f) => ({ ...f, qty: e.target.value }))}
                placeholder="Ex.: 15"
              />
            </label>

            <label className="block text-sm">
              <span className="block mb-1 font-semibold">Previsão / Prazo</span>
              <input
                className={inputCls}
                value={form.deadline}
                onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))}
                placeholder="Ex.: 22/12 ou 10 dias úteis"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="block mb-1 font-semibold">Observações</span>
            <textarea
              rows={3}
              className={inputCls}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Cores, retirada em Florianópolis ou Melhor Envio, detalhes combinados..."
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className={btn} onClick={onClose}>Cancelar</button>
            <button type="submit" className={primaryBtn}>{editing ? "Salvar alterações" : "Criar atendimento"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AttendanceGuide({ hist = [], pendingDraft = null, onClearDraft, copyText, onToast }) {
  const [attendances, setAttendances] = useStored(ATTENDANCE_STORAGE_KEY, []);
  const [customTemplates, setCustomTemplates] = useStored(CUSTOM_TEMPLATES_KEY, {});
  const [selectedId, setSelectedId] = useState(() => attendances.find((a) => !a.archived)?.id || attendances[0]?.id || null);
  const [listTab, setListTab] = useState("active");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all"); // all | pending | done
  const [hideNa, setHideNa] = useState(true);
  const [openPhases, setOpenPhases] = useState({});
  const [openNotes, setOpenNotes] = useState({});
  const [openScripts, setOpenScripts] = useState({});
  const [editingItem, setEditingItem] = useState(null); // { id, text }
  const [newItemText, setNewItemText] = useState({}); // { [phaseId]: string }
  const [modal, setModal] = useState(null); // null | { mode: 'create' | 'edit', initial }
  const [ask, setAsk] = useState(null);
  const importRef = useRef(null);
  const workspaceRef = useRef(null);

  // When triggered from Histórico ("Criar checklist")
  useEffect(() => {
    if (!pendingDraft) return;
    setModal({ mode: "create", initial: pendingDraft });
    onClearDraft?.();
  }, [pendingDraft, onClearDraft]);

  const activeList = useMemo(() => attendances.filter((a) => !a.archived), [attendances]);
  const archivedList = useMemo(() => attendances.filter((a) => a.archived), [attendances]);

  const visibleList = useMemo(() => {
    const base = listTab === "archived" ? archivedList : activeList;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter((a) =>
      [a.clientName, a.channel, ORDER_TYPES[a.type]?.label, a.notes].some((s) => (s || "").toLowerCase().includes(q))
    );
  }, [listTab, activeList, archivedList, search]);

  const selected = useMemo(
    () => attendances.find((a) => a.id === selectedId) || visibleList[0] || attendances[0] || null,
    [attendances, selectedId, visibleList]
  );

  // Auto-open the phase with next pending item when switching selected attendance
  useEffect(() => {
    if (!selected) return;
    const st = getAttendanceStats(selected);
    const nextMap = {};
    selected.phases.forEach((ph) => {
      const pst = getPhaseStats(ph);
      if (pst.allNa) {
        nextMap[ph.id] = false;
      } else if (st.next?.phaseId === ph.id) {
        nextMap[ph.id] = true;
      } else {
        nextMap[ph.id] = false;
      }
    });
    if (!st.next && selected.phases[0]) nextMap[selected.phases[0].id] = true;
    setOpenPhases(nextMap);
    setEditingItem(null);
    setAsk(null);
  }, [selected?.id]);

  const stats = useMemo(() => (selected ? getAttendanceStats(selected) : null), [selected]);

  const confirm = (key, fn) => () => {
    if (ask === key) {
      fn();
      setAsk(null);
    } else {
      setAsk(key);
    }
  };

  const updateAttendance = (id, updater) => {
    setAttendances((prev) =>
      prev.map((att) => (att.id === id ? { ...updater(att), updatedAt: nowStamp() } : att))
    );
  };

  const handleSaveModal = (form) => {
    if (modal.mode === "create") {
      const created = createAttendance(form, customTemplates, form.budgetNote);
      setAttendances((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setListTab("active");
      setModal(null);
      onToast("Atendimento criado");
      return;
    }

    if (modal.mode === "edit" && selected) {
      const prevType = selected.type;
      const nextType = form.type;
      updateAttendance(selected.id, (att) => {
        let phases = att.phases;
        if (prevType !== nextType) {
          phases = att.phases.map((ph) => ({
            ...ph,
            items: ph.items.map((it) => {
              if (it.done) return it;
              if (nextType === "stamp" && it.skipOnStamp) return { ...it, na: true };
              if (nextType !== "stamp" && it.skipOnStamp) return { ...it, na: false };
              return it;
            }),
          }));
        }
        return {
          ...att,
          clientName: form.clientName.trim(),
          channel: form.channel,
          type: nextType,
          qty: form.qty ? String(form.qty) : "",
          deadline: form.deadline.trim(),
          notes: form.notes.trim(),
          phases,
        };
      });
      setModal(null);
      onToast("Dados atualizados");
    }
  };

  const duplicateAttendance = (att) => {
    const copy = {
      ...att,
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      clientName: `${att.clientName} (Cópia)`,
      archived: false,
      createdAt: nowStamp(),
      updatedAt: nowStamp(),
      phases: att.phases.map((ph) => ({
        ...ph,
        items: ph.items.map((it) => ({
          ...it,
          id: `${ph.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          done: false,
          doneAt: null,
        })),
      })),
    };
    setAttendances((prev) => [copy, ...prev]);
    setSelectedId(copy.id);
    setListTab("active");
    onToast("Atendimento duplicado");
  };

  const toggleArchive = (att) => {
    const nextArchived = !att.archived;
    updateAttendance(att.id, (a) => ({ ...a, archived: nextArchived }));
    setListTab(nextArchived ? "archived" : "active");
    onToast(nextArchived ? "Atendimento arquivado" : "Atendimento reaberto");
  };

  const deleteAttendance = (id) => {
    setAttendances((prev) => {
      const next = prev.filter((a) => a.id !== id);
      if (selectedId === id) {
        setSelectedId(next.find((a) => !a.archived)?.id || next[0]?.id || null);
      }
      return next;
    });
    onToast("Atendimento excluído");
  };

  const resetCheckboxes = (id) => {
    updateAttendance(id, (att) => ({
      ...att,
      phases: att.phases.map((ph) => ({
        ...ph,
        items: ph.items.map((it) => ({ ...it, done: false, doneAt: null })),
      })),
    }));
    onToast("Checkboxes resetados");
  };

  const toggleItem = (phaseId, itemId) => {
    if (!selected) return;
    updateAttendance(selected.id, (att) => ({
      ...att,
      phases: att.phases.map((ph) =>
        ph.id !== phaseId
          ? ph
          : {
              ...ph,
              items: ph.items.map((it) => {
                if (it.id !== itemId) return it;
                const nextDone = !it.done;
                return {
                  ...it,
                  na: nextDone ? false : it.na,
                  done: nextDone,
                  doneAt: nextDone ? nowStamp() : null,
                };
              }),
            }
      ),
    }));
  };

  const toggleNa = (phaseId, itemId) => {
    if (!selected) return;
    updateAttendance(selected.id, (att) => ({
      ...att,
      phases: att.phases.map((ph) =>
        ph.id !== phaseId
          ? ph
          : {
              ...ph,
              items: ph.items.map((it) =>
                it.id !== itemId
                  ? it
                  : { ...it, na: !it.na, done: !it.na ? false : it.done, doneAt: !it.na ? null : it.doneAt }
              ),
            }
      ),
    }));
  };

  const updateNote = (phaseId, itemId, note) => {
    if (!selected) return;
    updateAttendance(selected.id, (att) => ({
      ...att,
      phases: att.phases.map((ph) =>
        ph.id !== phaseId
          ? ph
          : { ...ph, items: ph.items.map((it) => (it.id === itemId ? { ...it, note } : it)) }
      ),
    }));
  };

  const saveEditItem = (phaseId, itemId) => {
    if (!selected || !editingItem) return;
    const text = editingItem.text.trim();
    if (!text) return;
    updateAttendance(selected.id, (att) => ({
      ...att,
      phases: att.phases.map((ph) =>
        ph.id !== phaseId
          ? ph
          : { ...ph, items: ph.items.map((it) => (it.id === itemId ? { ...it, text } : it)) }
      ),
    }));
    setEditingItem(null);
  };

  const deleteItem = (phaseId, itemId) => {
    if (!selected) return;
    updateAttendance(selected.id, (att) => ({
      ...att,
      phases: att.phases.map((ph) =>
        ph.id !== phaseId ? ph : { ...ph, items: ph.items.filter((it) => it.id !== itemId) }
      ),
    }));
  };

  const addCustomItem = (phaseId) => {
    if (!selected) return;
    const text = (newItemText[phaseId] || "").trim();
    if (!text) return;
    updateAttendance(selected.id, (att) => ({
      ...att,
      phases: att.phases.map((ph) =>
        ph.id !== phaseId
          ? ph
          : {
              ...ph,
              items: [
                ...ph.items,
                {
                  id: `${phaseId}_custom_${Date.now()}`,
                  text,
                  done: false,
                  doneAt: null,
                  na: false,
                  note: "",
                  scriptId: null,
                  notePlaceholder: "",
                  custom: true,
                },
              ],
            }
      ),
    }));
    setNewItemText((m) => ({ ...m, [phaseId]: "" }));
  };

  const saveTemplateDefault = () => {
    if (!selected) return;
    setCustomTemplates((prev) => ({
      ...prev,
      [selected.type]: extractTemplateFromPhases(selected.phases),
    }));
    onToast(`Padrão salvo para "${ORDER_TYPES[selected.type]?.label}"`);
  };

  const restoreOriginalTemplate = () => {
    if (!selected) return;
    setCustomTemplates((prev) => {
      const next = { ...prev };
      delete next[selected.type];
      return next;
    });
    onToast("Padrão original MalhaWear restaurado");
  };

  const exportJson = () => {
    const payload = {
      app: "dtf-cost-calc-malhawear",
      version: 1,
      exportedAt: new Date().toISOString(),
      attendances,
      customTemplates,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `malhawear-atendimentos-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    onToast("Backup JSON exportado");
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = Array.isArray(parsed) ? parsed : parsed?.attendances;
      if (!Array.isArray(incoming)) {
        onToast("Arquivo JSON inválido");
        return;
      }
      const valid = incoming.filter((a) => a && a.id && a.clientName && Array.isArray(a.phases));
      if (!valid.length) {
        onToast("Nenhum atendimento válido no arquivo");
        return;
      }
      setAttendances((prev) => {
        const map = new Map(prev.map((a) => [a.id, a]));
        valid.forEach((a) => map.set(a.id, a));
        return Array.from(map.values());
      });
      if (parsed?.customTemplates && typeof parsed.customTemplates === "object") {
        setCustomTemplates((prev) => ({ ...prev, ...parsed.customTemplates }));
      }
      setSelectedId(valid[0].id);
      onToast(`${valid.length} atendimento(s) importado(s)`);
    } catch {
      onToast("Erro ao ler o arquivo JSON");
    }
  };

  const jumpToNext = () => {
    if (!stats?.next) return;
    setFilter("all");
    setOpenPhases((prev) => ({ ...prev, [stats.next.phaseId]: true }));
    setTimeout(() => {
      document.getElementById(`phase-${stats.next.phaseId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const setAllPhasesOpen = (open) => {
    if (!selected) return;
    const next = {};
    selected.phases.forEach((ph) => {
      next[ph.id] = open;
    });
    setOpenPhases(next);
  };

  const selectAttendance = (id) => {
    setSelectedId(id);
    if (window.innerWidth < 1024) {
      setTimeout(() => workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }
  };

  return (
    <main className="mx-auto max-w-6xl p-4 grid gap-4 lg:grid-cols-12 items-start">
      {/* Sidebar: Lista de atendimentos */}
      <aside className={card + " lg:col-span-4 space-y-3"}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <ClipboardCheck size={20} />
            Atendimentos
          </h2>
          <button
            className={primaryBtn}
            onClick={() => setModal({ mode: "create", initial: null })}
          >
            <Plus size={16} /> Novo Atendimento
          </button>
        </div>

        {/* Abas Ativos / Arquivados */}
        <div className="grid grid-cols-2 gap-1.5 rounded-md bg-slate-100 dark:bg-slate-800 p-1">
          {[
            ["active", `Ativos (${activeList.length})`],
            ["archived", `Arquivados (${archivedList.length})`],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setListTab(k)}
              className={`rounded py-1.5 text-sm font-semibold transition-colors ${
                listTab === k
                  ? "bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Busca */}
        <div className="relative">
          <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            aria-label="Buscar atendimento"
            className={inputCls + " pl-8"}
            placeholder="Buscar cliente, turma ou canal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Lista de cards */}
        <div className="space-y-2 max-h-[52vh] lg:max-h-[60vh] overflow-y-auto pr-0.5">
          {!visibleList.length ? (
            <div className="rounded border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-sm text-slate-600 dark:text-slate-400">
              {listTab === "archived"
                ? "Nenhum atendimento arquivado."
                : "Nenhum atendimento ativo ainda. Clique em \"+ Novo Atendimento\" para começar."}
            </div>
          ) : (
            visibleList.map((att) => {
              const st = getAttendanceStats(att);
              const isSelected = selected?.id === att.id;
              return (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => selectAttendance(att.id)}
                  className={`w-full text-left rounded-lg border p-3 transition-all space-y-2 ${
                    isSelected
                      ? "border-slate-800 dark:border-slate-200 bg-slate-50 dark:bg-slate-800/80 ring-1 ring-slate-800 dark:ring-slate-200"
                      : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-sm leading-snug">{att.clientName}</span>
                    <TypeBadge type={att.type} />
                  </div>
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                    <span>{att.channel}</span>
                    {att.qty && <span>· {att.qty} un.</span>}
                    {att.deadline && <span>· Prazo: {att.deadline}</span>}
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold tabular-nums">
                      <span>{st.done}/{st.total} passos</span>
                      <span>{st.percent}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full transition-all ${st.percent === 100 ? "bg-emerald-600 dark:bg-emerald-500" : "bg-slate-800 dark:bg-blue-500"}`}
                        style={{ width: `${st.percent}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Backup JSON */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap gap-2">
          <button type="button" className={btn + " flex-1"} onClick={exportJson} disabled={!attendances.length}>
            <Download size={15} /> Exportar JSON
          </button>
          <button type="button" className={btn + " flex-1"} onClick={() => importRef.current?.click()}>
            <Upload size={15} /> Importar JSON
          </button>
          <input ref={importRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImportFile} />
        </div>
      </aside>

      {/* Workspace principal do atendimento selecionado */}
      <section ref={workspaceRef} className="lg:col-span-8 space-y-4 min-w-0">
        {!selected ? (
          <div className={card + " text-center py-12 space-y-3"}>
            <ClipboardCheck size={40} className="mx-auto text-slate-400" />
            <h2 className="text-xl font-bold">Guia de Atendimento MalhaWear</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Gerencie pedidos em lote, individuais ou somente estampa com checklist em 8 fases, carimbo de data/hora, notas por etapa e scripts prontos para WhatsApp.
            </p>
            <button className={primaryBtn} onClick={() => setModal({ mode: "create", initial: null })}>
              <Plus size={16} /> Criar primeiro atendimento
            </button>
          </div>
        ) : (
          <>
            {/* Cabeçalho do atendimento + progresso + próximo passo */}
            <div className={card + " space-y-4"}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold break-words">{selected.clientName}</h2>
                    <TypeBadge type={selected.type} />
                    {selected.archived && (
                      <span className="rounded-full bg-slate-200 dark:bg-slate-700 px-2 py-0.5 text-xs font-bold">
                        Arquivado
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
                    <span>Canal: <b>{selected.channel}</b></span>
                    {selected.qty && <span>Qtd.: <b>{selected.qty} un.</b></span>}
                    {selected.deadline && <span>Prazo: <b>{selected.deadline}</b></span>}
                    <span className="tabular-nums">Criado em {selected.createdAt}</span>
                  </div>
                  {selected.notes && (
                    <p className="text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 whitespace-pre-wrap">
                      {selected.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    className={primaryBtn}
                    onClick={() => copyText(buildStatusSummary(selected), "Copiado!")}
                    title="Copiar resumo de status para WhatsApp ou notas"
                  >
                    <Copy size={15} /> Copiar resumo de status
                  </button>
                  <button
                    className={btn}
                    onClick={() => setModal({ mode: "edit", initial: selected })}
                  >
                    <Pencil size={15} /> Editar
                  </button>
                  <button className={btn} onClick={() => duplicateAttendance(selected)}>
                    <CopyPlus size={15} /> Duplicar
                  </button>
                  <button className={btn} onClick={() => toggleArchive(selected)}>
                    {selected.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                    {selected.archived ? "Reabrir" : "Arquivar"}
                  </button>
                  <button
                    className={btn}
                    onClick={confirm(`reset_${selected.id}`, () => resetCheckboxes(selected.id))}
                  >
                    <RotateCcw size={15} />
                    {ask === `reset_${selected.id}` ? "Confirmar reset" : "Resetar"}
                  </button>
                  <button
                    className={btn + " text-red-600 dark:text-red-400"}
                    onClick={confirm(`del_${selected.id}`, () => deleteAttendance(selected.id))}
                  >
                    <Trash2 size={15} />
                    {ask === `del_${selected.id}` ? "Confirmar exclusão" : "Excluir"}
                  </button>
                </div>
              </div>

              {/* Barra de progresso geral */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap justify-between items-center text-sm font-bold tabular-nums">
                  <span>
                    Progresso geral: {stats.done}/{stats.total} passos ({stats.percent}%)
                  </span>
                  {stats.naCount > 0 && (
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {stats.naCount} {stats.naCount === 1 ? "etapa N/A" : "etapas N/A"}
                    </span>
                  )}
                </div>
                <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${stats.percent === 100 ? "bg-emerald-600 dark:bg-emerald-500" : "bg-slate-800 dark:bg-blue-500"}`}
                    style={{ width: `${stats.percent}%` }}
                  />
                </div>
              </div>

              {/* Destaque: Próximo passo pendente */}
              {stats.next ? (
                <div className="rounded-lg border-l-4 border-amber-500 bg-amber-50 dark:bg-amber-950/40 p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                      Próximo passo pendente · {stats.next.phaseTitle}
                    </span>
                    <p className="font-semibold text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                      {stats.next.item.text}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={btn + " bg-white dark:bg-slate-900"}
                      onClick={() => toggleItem(stats.next.phaseId, stats.next.item.id)}
                    >
                      <CheckSquare size={15} /> Concluir
                    </button>
                    <button
                      type="button"
                      className={btn + " bg-white dark:bg-slate-900"}
                      onClick={jumpToNext}
                    >
                      Ir para etapa <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border-l-4 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-semibold text-sm">
                    <CheckCircle2 size={18} />
                    Todos os passos aplicáveis foram concluídos!
                  </div>
                  {!selected.archived && (
                    <button type="button" className={btn + " bg-white dark:bg-slate-900"} onClick={() => toggleArchive(selected)}>
                      <Archive size={15} /> Arquivar atendimento
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Filtros e controles de visualização */}
            <div className={card + " flex flex-wrap items-center justify-between gap-2 py-3"}>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar itens">
                {[
                  ["all", "Todos"],
                  ["pending", "Pendentes"],
                  ["done", "Concluídos"],
                ].map(([k, l]) => (
                  <button
                    key={k}
                    onClick={() => setFilter(k)}
                    className={filter === k ? primaryBtn + " !py-1.5 !px-3" : btn}
                  >
                    {l}
                  </button>
                ))}
                {stats.naCount > 0 && (
                  <button
                    type="button"
                    className={btn + (hideNa ? "" : " bg-amber-50 dark:bg-amber-950/40")}
                    onClick={() => setHideNa((v) => !v)}
                  >
                    <Ban size={14} /> {hideNa ? `Mostrar N/A (${stats.naCount})` : `Ocultar N/A (${stats.naCount})`}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" className={btn} onClick={() => setAllPhasesOpen(true)}>Expandir todas</button>
                <button type="button" className={btn} onClick={() => setAllPhasesOpen(false)}>Recolher todas</button>
                <button
                  type="button"
                  className={btn}
                  onClick={saveTemplateDefault}
                  title="Salvar a estrutura atual de fases e itens como padrão para novos atendimentos deste tipo"
                >
                  Salvar alterações como padrão
                </button>
                {customTemplates[selected.type] && (
                  <button
                    type="button"
                    className={btn + " text-amber-700 dark:text-amber-300"}
                    onClick={confirm(`restore_tpl_${selected.type}`, restoreOriginalTemplate)}
                  >
                    {ask === `restore_tpl_${selected.type}` ? "Confirmar restauração" : "Restaurar padrão"}
                  </button>
                )}
              </div>
            </div>

            {/* Acordeões das 8 fases */}
            <div className="space-y-3">
              {selected.phases.map((phase) => {
                const pst = getPhaseStats(phase);
                const isOpen = Boolean(openPhases[phase.id]);
                const filteredItems = phase.items.filter((it) => {
                  if (hideNa && it.na) return false;
                  if (filter === "pending") return !it.done && !it.na;
                  if (filter === "done") return it.done && !it.na;
                  return true;
                });

                // When filtering pending/done, hide empty phases unless user is viewing All
                if (filter !== "all" && filteredItems.length === 0) return null;

                return (
                  <div key={phase.id} id={`phase-${phase.id}`} className={card + " !p-0 overflow-hidden"}>
                    <button
                      type="button"
                      onClick={() => setOpenPhases((p) => ({ ...p, [phase.id]: !p[phase.id] }))}
                      aria-expanded={isOpen}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isOpen ? <ChevronDown size={18} className="shrink-0" /> : <ChevronRight size={18} className="shrink-0" />}
                        <span className="font-bold text-base leading-snug">{phase.title}</span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {pst.allNa ? (
                          <span className="rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 px-2.5 py-0.5 text-xs font-bold">
                            Não se aplica
                          </span>
                        ) : (
                          <>
                            <span className="text-sm font-bold tabular-nums">
                              {pst.done}/{pst.total}
                            </span>
                            <div className="w-16 sm:w-24 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                              <div
                                className={`h-full transition-all ${pst.percent === 100 ? "bg-emerald-600 dark:bg-emerald-500" : "bg-slate-800 dark:bg-blue-500"}`}
                                style={{ width: `${pst.percent}%` }}
                              />
                            </div>
                          </>
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-slate-200 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-800">
                        {filteredItems.length === 0 ? (
                          <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
                            {pst.allNa
                              ? "Todas as etapas desta fase estão marcadas como Não se aplica para este tipo de pedido."
                              : "Nenhum item neste filtro."}
                          </p>
                        ) : (
                          filteredItems.map((item) => {
                            const isNext = stats.next?.item.id === item.id;
                            const script = item.scriptId ? SCRIPTS[item.scriptId] : null;
                            const noteVisible = Boolean(openNotes[item.id]);
                            const scriptPreview = Boolean(openScripts[item.id]);
                            const isEditing = editingItem?.id === item.id;

                            return (
                              <div
                                key={item.id}
                                className={`px-3 sm:px-4 py-2.5 space-y-2 transition-colors ${
                                  isNext ? "bg-amber-50/70 dark:bg-amber-950/20" : ""
                                } ${item.na ? "opacity-65 bg-slate-50 dark:bg-slate-900/50" : ""}`}
                              >
                                <div className="flex items-start gap-2">
                                  {/* Área de toque generosa para checkbox */}
                                  <button
                                    type="button"
                                    disabled={item.na}
                                    aria-label={item.done ? `Desmarcar ${item.text}` : `Marcar ${item.text}`}
                                    onClick={() => toggleItem(phase.id, item.id)}
                                    className="min-w-[44px] min-h-[44px] -m-1.5 flex items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 shrink-0"
                                  >
                                    {item.done ? (
                                      <CheckSquare size={22} className="text-emerald-600 dark:text-emerald-400" />
                                    ) : (
                                      <Square size={22} className="text-slate-400 dark:text-slate-500" />
                                    )}
                                  </button>

                                  <div className="flex-1 min-w-0 pt-1">
                                    {isEditing ? (
                                      <div className="flex flex-wrap gap-2">
                                        <input
                                          autoFocus
                                          className={inputCls + " flex-1"}
                                          value={editingItem.text}
                                          onChange={(e) => setEditingItem({ id: item.id, text: e.target.value })}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") saveEditItem(phase.id, item.id);
                                            if (e.key === "Escape") setEditingItem(null);
                                          }}
                                        />
                                        <button type="button" className={primaryBtn + " !py-1.5"} onClick={() => saveEditItem(phase.id, item.id)}>Salvar</button>
                                        <button type="button" className={btn} onClick={() => setEditingItem(null)}>Cancelar</button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={item.na}
                                        onClick={() => toggleItem(phase.id, item.id)}
                                        className={`text-left text-sm sm:text-base leading-snug w-full ${
                                          item.done
                                            ? "line-through text-slate-500 dark:text-slate-400"
                                            : item.na
                                            ? "line-through italic text-slate-500 dark:text-slate-400"
                                            : "font-medium"
                                        }`}
                                      >
                                        {item.text}
                                      </button>
                                    )}

                                    {/* Metadados do item: timestamp, N/A, nota salva, scripts */}
                                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                      {item.na && (
                                        <span className="rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 px-1.5 py-0.5 text-xs font-bold">
                                          Não se aplica
                                        </span>
                                      )}
                                      {item.done && item.doneAt && (
                                        <span className="rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-xs font-semibold tabular-nums">
                                          Concluído em {item.doneAt}
                                        </span>
                                      )}
                                      {item.note && !noteVisible && (
                                        <button
                                          type="button"
                                          onClick={() => setOpenNotes((n) => ({ ...n, [item.id]: true }))}
                                          className="inline-flex items-center gap-1 rounded bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 px-2 py-0.5 text-xs font-semibold max-w-full truncate"
                                        >
                                          <StickyNote size={12} className="shrink-0" />
                                          <span className="truncate">{item.note}</span>
                                        </button>
                                      )}

                                      {script && !item.na && (
                                        <div className="inline-flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => copyText(script.build(selected, item.note), "Copiado!")}
                                            className="inline-flex items-center gap-1 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 px-2 py-1 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                                            title={`Copiar mensagem WhatsApp: ${script.title}`}
                                          >
                                            <MessageSquare size={13} />
                                            Copiar mensagem: {script.title}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setOpenScripts((s) => ({ ...s, [item.id]: !s[item.id] }))}
                                            className="rounded border border-slate-300 dark:border-slate-600 p-1 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                                            title="Pré-visualizar mensagem"
                                            aria-label="Pré-visualizar mensagem"
                                          >
                                            <Eye size={13} />
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Ações do item */}
                                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                                    <button
                                      type="button"
                                      onClick={() => setOpenNotes((n) => ({ ...n, [item.id]: !n[item.id] }))}
                                      className={`${btn} !px-2 !py-1.5 ${item.note ? "border-blue-400 text-blue-700 dark:text-blue-300" : ""}`}
                                      title="Adicionar / editar nota"
                                      aria-label="Nota da etapa"
                                    >
                                      <StickyNote size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => toggleNa(phase.id, item.id)}
                                      className={`${btn} !px-2 !py-1.5 text-xs ${item.na ? "bg-amber-100 dark:bg-amber-900/40 border-amber-400" : ""}`}
                                      title={item.na ? "Reativar etapa" : "Marcar como Não se aplica"}
                                    >
                                      N/A
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingItem({ id: item.id, text: item.text })}
                                      className={`${btn} !px-2 !py-1.5`}
                                      title="Editar texto"
                                      aria-label="Editar texto"
                                    >
                                      <Pencil size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteItem(phase.id, item.id)}
                                      className={`${btn} !px-2 !py-1.5 text-red-600 dark:text-red-400`}
                                      title="Excluir item"
                                      aria-label="Excluir item"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </div>

                                {/* Campo de nota expansível */}
                                {noteVisible && (
                                  <div className="pl-10 flex gap-2 items-center">
                                    <input
                                      className={inputCls}
                                      value={item.note || ""}
                                      onChange={(e) => updateNote(phase.id, item.id, e.target.value)}
                                      placeholder={item.notePlaceholder || "Nota rápida (nº pedido, rastreio, link Drive/Sheets...)"}
                                    />
                                    <button
                                      type="button"
                                      className={btn}
                                      onClick={() => setOpenNotes((n) => ({ ...n, [item.id]: false }))}
                                    >
                                      OK
                                    </button>
                                  </div>
                                )}

                                {/* Preview do script WhatsApp */}
                                {script && scriptPreview && (
                                  <div className="ml-10 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 p-2.5 text-xs space-y-2">
                                    <pre className="whitespace-pre-wrap font-sans leading-relaxed text-slate-800 dark:text-slate-200">
                                      {script.build(selected, item.note)}
                                    </pre>
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        className={primaryBtn + " !py-1 !px-2.5 !text-xs"}
                                        onClick={() => copyText(script.build(selected, item.note), "Copiado!")}
                                      >
                                        <Copy size={13} /> Copiar mensagem
                                      </button>
                                      <button
                                        type="button"
                                        className={btn + " !py-1 !px-2.5 !text-xs"}
                                        onClick={() => setOpenScripts((s) => ({ ...s, [item.id]: false }))}
                                      >
                                        Fechar
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}

                        {/* Adicionar item personalizado */}
                        <form
                          onSubmit={(e) => { e.preventDefault(); addCustomItem(phase.id); }}
                          className="px-4 py-2.5 bg-slate-50/70 dark:bg-slate-800/30 flex gap-2"
                        >
                          <input
                            className={inputCls}
                            placeholder="Adicionar item personalizado nesta fase..."
                            value={newItemText[phase.id] || ""}
                            onChange={(e) => setNewItemText((m) => ({ ...m, [phase.id]: e.target.value }))}
                          />
                          <button type="submit" className={btn + " shrink-0"}>
                            <Plus size={15} /> Adicionar
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {modal && (
        <AttendanceModal
          initial={modal.initial}
          editing={modal.mode === "edit"}
          hist={hist}
          onClose={() => setModal(null)}
          onSave={handleSaveModal}
        />
      )}
    </main>
  );
}
