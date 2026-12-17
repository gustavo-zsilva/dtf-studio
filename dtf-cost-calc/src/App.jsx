import React, { useCallback, useEffect, useState } from "react";
import { Calculator, Settings, Moon, Sun, Save, Copy, Trash2, Upload, Download, Plus, RotateCcw, X, ClipboardCheck } from "lucide-react";
import AttendanceGuide from "./AttendanceGuide.jsx";

const DEFAULTS = {
  models: [{ id: "bl", name: "Baby Look / Básica Premium", price: 39.9 }, { id: "ov", name: "Oversized Premium", price: 42.9 }],
  supplier: "Planeta Transfer", meter: 49.9, freteDtf: 20, sheetW: 57, sheetH: 100,
  press: 0, freteCam: 25.9, ziplock: 1, spray: 0.1, pack: 5,
};
const BLANK = {
  name: "", model: "bl", qty: 2, fw: 34, fh: 54, bw: 0, bh: 0, margin: 40, closed: "",
  on: { ziplock: true, spray: true, pack: true },
  dtfMode: "rateio", dtfFix: "", camMode: "rateio", camFix: "",
};

const n = (v) => Math.max(0, Number(v) || 0);
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v, d = 1) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) + "%";
const stamp = () => { const d = new Date(), p = (x) => String(x).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };

function useStored(key, init) {
  const [v, set] = useState(() => { try { const s = JSON.parse(localStorage.getItem(key)); return s ?? init; } catch { return init; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }, [key, v]);
  return [v, set];
}

const newItem = (i, model = "bl") => ({ id: Date.now() + i, name: "Camiseta " + i, model, qty: 1, fw: 34, fh: 54, bw: 0, bh: 0 });
// converte o formato antigo (1 item) sem perder dados
function norm(f) {
  const { model, qty, fw, fh, bw, bh, items, ...rest } = f || {};
  return { ...BLANK, mode: "full", level: true, ...rest, items: items?.length ? items : [{ id: 1, name: "Camiseta 1", model: model ?? "bl", qty: qty ?? 2, fw: fw ?? 34, fh: fh ?? 54, bw: bw ?? 0, bh: bh ?? 0 }] };
}
// itens antigos não têm "profit": calcula venda total - custo real
const profitOf = (h) => h.profit ?? (h.sale ?? h.price * h.qty) - (h.total ?? h.unit * h.qty);
const pill = (v) => "inline-block rounded-full border px-2 py-0.5 font-bold tabular-nums dark:border-transparent " + (Math.round(v * 100) < 0
  ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-400"
  : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400");
const MODES = { full: "Completo", stamp: "Somente Estampa" };
const qtyOf = (it) => Math.max(1, Math.floor(n(it.qty)));

function calc(f, db) {
  const full = f.mode !== "stamp";
  const Q = f.items.reduce((s, it) => s + qtyOf(it), 0);
  const sheet = n(db.sheetW) * n(db.sheetH) || 1;
  const freight = (label, mode, fix, base) => mode === "rateio"
    ? { label, base, factor: pct(100 / Q, 1) + " (1/" + Q + ")", cost: base / Q }
    : { label, base, factor: "fixo", cost: fix === "" ? base : n(fix) };
  const opt = (label, base, on) => ({ label, base: n(base), factor: on ? "1" : "0", cost: on ? n(base) : 0 });
  const zero = (label) => ({ label, base: 0, factor: "0", cost: 0 });
  const items = f.items.map((it) => {
    const model = db.models.find((m) => m.id === it.model) || db.models[0];
    const aF = n(it.fw) * n(it.fh), aB = n(it.bw) * n(it.bh), frF = aF / sheet, frB = aB / sheet;
    const rows = [
      full ? { label: "Camiseta (peça lisa)", base: n(model.price), factor: "1", cost: n(model.price) } : zero("Camiseta (peça lisa)"),
      { label: "Estampa frente (DTF)", base: n(db.meter), factor: pct(frF * 100, 2), cost: n(db.meter) * frF },
      { label: "Estampa costas (DTF)", base: n(db.meter), factor: pct(frB * 100, 2), cost: n(db.meter) * frB },
      freight("Frete DTF", f.dtfMode, f.dtfFix, n(db.freteDtf)),
      full ? freight("Frete médio camisetas", f.camMode, f.camFix, n(db.freteCam)) : zero("Frete médio camisetas"),
      opt("Ziplock", db.ziplock, f.on.ziplock),
      opt("Borrifada de spray", db.spray, f.on.spray),
      opt("Embalagem + térmica + Melhor Envio", db.pack, f.on.pack),
      ...(!full && n(db.press) > 0 ? [opt("Taxa de prensagem / aplicação", db.press, true)] : []),
    ];
    const unit = rows.reduce((s, r) => s + r.cost, 0);
    return { ...it, q: qtyOf(it), modelName: full ? model.name : "Cliente traz a camiseta", modelId: model.id, rows, unit, aF, aB, frF, frB };
  });
  const margin = Math.min(95, n(f.margin)), k = 1 / (1 - margin / 100);
  const units = items.map((i) => i.unit), max = Math.max(...units), min = Math.min(...units);
  const differ = Math.round(max * 100) !== Math.round(min * 100);
  items.forEach((i) => { i.price = (f.level ? max : i.unit) * k; });
  const sum = (fn) => items.reduce((s, i) => s + fn(i) * i.q, 0);
  const real = sum((i) => i.unit), revenue = sum((i) => i.price);
  const gain = f.level ? sum((i) => (max - i.unit) * k) : 0;
  const piece = sum((i) => i.rows[0].cost) / Q, dtf = sum((i) => i.rows[1].cost + i.rows[2].cost) / Q;
  return { full, Q, items, margin, max, min, differ, real, revenue, gain, piece, dtf, oper: real / Q - piece - dtf, frac: items.reduce((s, i) => s + (i.frF + i.frB) * i.q, 0) };
}

const card = "rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4";
const input = "w-full min-w-0 rounded border border-blue-200 dark:border-slate-600 bg-blue-50 dark:bg-slate-800 text-blue-800 dark:text-blue-200 font-semibold px-2 py-1.5 tabular-nums";
const btn = "inline-flex items-center justify-center gap-1.5 rounded border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800";
const primary = "inline-flex items-center justify-center gap-1.5 rounded bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 font-semibold";
const th = "px-2 py-2 text-right whitespace-nowrap first:text-left bg-slate-800 text-white text-sm font-semibold";
const td = "px-2 py-1.5 text-right whitespace-nowrap first:text-left border-b border-slate-200 dark:border-slate-700 tabular-nums";
const H = ({ children }) => <h2 className="text-lg font-bold mb-3">{children}</h2>;

function Field({ label, value, onChange, text, ...p }) {
  return (
    <label className="block text-sm">
      <span className="block mb-1">{label}</span>
      <input className={input} type={text ? "text" : "number"} min="0" step="any" value={value} onChange={(e) => onChange(e.target.value)} {...p} />
    </label>
  );
}

function Sheet({ c, db }) {
  const W = n(db.sheetW) || 1, L = n(db.sheetH) || 1;
  let x = 0, y = 0, row = 0, wide = false, count = 0;
  const rects = [];
  c.items.forEach((it, idx) => {
    for (let u = 0; u < Math.min(it.q, 100); u++) [[n(it.fw), n(it.fh), "F", "#be185d"], [n(it.bw), n(it.bh), "C", "#0e7490"]].forEach(([w, h, side, color]) => {
      if (!w || !h || count++ > 200) return;
      if (w > W) wide = true;
      if (x + w > W && x > 0) { x = 0; y += row; row = 0; }
      rects.push({ x, y, w, h, color, label: idx + 1 + side });
      x += w; row = Math.max(row, h);
    });
  });
  const used = y + row, meters = Math.max(1, Math.ceil(used / L));
  return (
    <figure className="text-center text-sm">
      <div className="max-h-80 overflow-y-auto">
        <svg viewBox={`0 0 ${W} ${L * meters}`} className="mx-auto max-w-full bg-slate-100 dark:bg-slate-800 outline outline-1 outline-slate-400" style={{ width: 160, height: (160 * L * meters) / W }} role="img" aria-label="Ocupação da folha DTF">
          {rects.map((r, i) => <g key={i}><rect x={r.x} y={r.y} width={r.w} height={r.h} fill={r.color} stroke="#fff" strokeWidth=".5" /><text x={r.x + r.w / 2} y={r.y + r.h / 2} textAnchor="middle" fontSize="4" fontWeight="700" fill="#fff">{r.label}</text></g>)}
          {Array.from({ length: meters - 1 }, (_, i) => <line key={i} x1="0" x2={W} y1={L * (i + 1)} y2={L * (i + 1)} stroke="#f59e0b" strokeWidth="1" strokeDasharray="3" />)}
        </svg>
      </div>
      <figcaption className="mt-2">Ocupação total: {pct(c.frac * 100, 2)} de uma folha {W} × {L} cm. Comprimento montado: {used.toLocaleString("pt-BR")} cm. F = frente, C = costas.</figcaption>
      {wide && <p className="text-red-600 font-semibold">Há estampa mais larga que a folha. Revise as medidas.</p>}
    </figure>
  );
}

async function saveCsv(text) {
  const filename = "historico-dtf.csv", data = new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" });
  if (window.claude?.use) {
    const d = await window.claude.use("downloads");
    if (!d) throw new Error("indisponível");
    return d.save({ filename, data });
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(data); a.download = filename; a.click(); URL.revokeObjectURL(a.href);
}

export default function App() {
  const [db, setDb] = useStored("dtf-db", DEFAULTS);
  const [raw, setRaw] = useStored("dtf-form", BLANK);
  const f = norm(raw);
  const [hist, setHist] = useStored("dtf-hist", []);
  const [dark, setDark] = useStored("dtf-dark", false);
  const [tab, setTab] = useStored("dtf-tab", "calc");
  const [pendingDraft, setPendingDraft] = useState(null);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [ask, setAsk] = useState(null);
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(""), 3000); return () => clearTimeout(t); }, [msg]);

  const c = calc(f, db);
  const [sel, setSel] = useState(0);
  const cur = c.items[sel] || c.items[0];
  const set = (k) => (v) => setRaw((s) => ({ ...norm(s), [k]: v }));
  const setItem = (id, k, v) => setRaw((s) => { const o = norm(s); return { ...o, items: o.items.map((i) => (i.id === id ? { ...i, [k]: v } : i)) }; });
  const setP = (k) => (v) => setDb((s) => ({ ...s, [k]: v }));
  const setModel = (id, k, v) => setDb((s) => ({ ...s, models: s.models.map((m) => (m.id === id ? { ...m, [k]: v } : m)) }));
  const closed = n(f.closed), sale = closed ? closed * c.Q : c.revenue, profit = sale - c.real;
  const uniform = closed > 0 || f.level || !c.differ;

  const snapshot = () => {
    const join = (fn) => [...new Set(c.items.map(fn))].join("; ");
    const front = (i) => `${n(i.fw)} x ${n(i.fh)}`, back = (i) => `${n(i.bw)} x ${n(i.bh)}`;
    return { id: Date.now(), date: stamp(), form: f, mode: MODES[f.mode], name: f.name.trim() || "Sem nome",
      model: join((i) => i.modelName), front: join(front), back: join(back), piece: c.piece, dtf: c.dtf, oper: c.oper,
      unit: c.real / c.Q, qty: c.Q, total: c.real, price: sale / c.Q, sale, profit, uniform, closed: closed > 0,
      lines: c.items.map((i) => ({ name: i.name, model: i.modelName, qty: i.q, front: front(i), back: back(i), price: closed || i.price })) };
  };
  const save = () => { setHist((h) => [snapshot(), ...h]); setMsg("Orçamento salvo no histórico"); };
  const copyText = useCallback(async (t, successMsg = "Copiado!") => {
    try { await navigator.clipboard.writeText(t); setMsg(successMsg); }
    catch { const a = document.createElement("textarea"); a.value = t; document.body.appendChild(a); a.select(); const ok = document.execCommand("copy"); a.remove(); setMsg(ok ? successMsg : "Não foi possível copiar"); }
  }, []);
  const copy = async (h) => {
    const lines = h.lines || [{ name: "Camiseta", model: h.model, qty: h.qty, front: h.front, back: h.back, price: h.price }];
    const t = [`*${h.name}*`, `Modalidade: ${h.mode || "Completo"}`, "",
      ...lines.map((l) => `• ${l.name}: ${l.qty} un. x ${brl(l.price)}\n  ${h.mode === MODES.stamp ? "" : l.model + " | "}Frente ${l.front} cm | Costas ${l.back} cm`), "",
      `Total de peças: ${h.qty}`, ...(h.uniform === false ? [] : [`Valor unitário: ${brl(h.price)}`]), `*Total: ${brl(h.sale ?? h.price * h.qty)}*`].join("\n");
    await copyText(t, "Resumo copiado");
  };
  const createChecklistFromBudget = (h) => {
    const isStamp = h.mode === MODES.stamp;
    const inferredType = isStamp ? "stamp" : Number(h.qty) >= 5 ? "lote" : "individual";
    const budgetSummary = `Orçamento (${h.date}): ${h.qty} un. · Venda ${brl(h.sale ?? h.price * h.qty)} · Lucro est. ${brl(profitOf(h))}`;
    setPendingDraft({
      clientName: h.name && h.name !== "Sem nome" ? h.name : "",
      type: inferredType,
      qty: h.qty ? String(h.qty) : "",
      notes: budgetSummary,
      budgetNote: budgetSummary,
    });
    setTab("guide");
    window.scrollTo({ top: 0 });
  };
  const csv = async () => {
    const num = (v) => v.toFixed(2).replace(".", ",");
    const q = (v) => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    const head = ["Nome", "Data/Hora", "Modalidade", "Modelo", "Frente (cm)", "Costas (cm)", "Custo Peça", "Custo DTF", "Operacional/Envio", "Custo Unitário", "Qtd.", "Custo Lote", "Preço Venda", "Venda Total", "Lucro"];
    const lines = hist.map((h) => [q(h.name), h.date, h.mode || "Completo", q(h.model), q(h.front), q(h.back), num(h.piece), num(h.dtf), num(h.oper), num(h.unit), h.qty, num(h.total), num(h.price), num(h.sale ?? h.price * h.qty), num(profitOf(h))].join(";"));
    try { await saveCsv([head.join(";"), ...lines].join("\r\n")); setMsg("CSV gerado"); } catch { setMsg("O CSV não foi baixado"); }
  };
  const confirm = (key, fn) => () => { if (ask === key) { fn(); setAsk(null); } else setAsk(key); };

  const freightCtl = (label, mode, fix, base) => (
    <div className="text-sm">
      <span className="block mb-1">{label}</span>
      <div className="flex gap-2">
        <select className={input} value={f[mode]} onChange={(e) => set(mode)(e.target.value)}>
          <option value="rateio">Ratear pelo lote</option><option value="fixo">Fixo por peça</option>
        </select>
        {f[mode] === "fixo" && <input aria-label={label + " fixo em R$"} className={input} type="number" min="0" step="any" placeholder={String(base)} value={f[fix]} onChange={(e) => set(fix)(e.target.value)} />}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100" style={{ fontFamily: "Barlow, system-ui, sans-serif" }}>
      <header className="bg-slate-800 text-white">
        <div className="mx-auto max-w-6xl px-4 py-3 flex flex-wrap items-center gap-3">
          <Calculator />
          <h1 className="text-xl font-bold mr-auto">Custo e preço de camisetas DTF</h1>
          <button className={btn} onClick={() => setOpen(true)}><Settings size={16} />Base de dados</button>
          <button className={btn} aria-label="Alternar tema" onClick={() => setDark(!dark)}>{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
        </div>
        <nav aria-label="Navegação principal" className="bg-slate-900/50 border-t border-slate-700">
          <div className="mx-auto max-w-6xl px-4 py-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("calc")}
              aria-current={tab === "calc" ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-semibold transition-colors ${
                tab === "calc" ? "bg-white text-slate-900" : "text-slate-200 hover:bg-slate-700/70"
              }`}
            >
              <Calculator size={16} /> Calculadora
            </button>
            <button
              type="button"
              onClick={() => setTab("guide")}
              aria-current={tab === "guide" ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-semibold transition-colors ${
                tab === "guide" ? "bg-white text-slate-900" : "text-slate-200 hover:bg-slate-700/70"
              }`}
            >
              <ClipboardCheck size={16} /> Guia de Atendimento
            </button>
          </div>
        </nav>
      </header>
      {tab === "guide" ? (
        <AttendanceGuide
          hist={hist}
          pendingDraft={pendingDraft}
          onClearDraft={() => setPendingDraft(null)}
          copyText={copyText}
          onToast={setMsg}
        />
      ) : (
      <main className="mx-auto max-w-6xl p-4 grid gap-4 lg:grid-cols-5">
        <section className={card + " lg:col-span-2 space-y-4 self-start"}>
          <H>Pedido</H>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Modalidade">
            {[["full", "Camiseta + Estampa (Completo)"], ["stamp", "Somente Estampa (cliente traz a camiseta)"]].map(([k, l]) => <button key={k} aria-pressed={f.mode === k} className={f.mode === k ? primary + " text-sm" : btn} onClick={() => set("mode")(k)}>{l}</button>)}
          </div>
          <Field text label="Nome do cálculo / pedido" value={f.name} onChange={set("name")} placeholder="Jorge Camisetas Pretas M" />
          {c.items.map((it, idx) => (
            <fieldset key={it.id} className="rounded border border-slate-300 dark:border-slate-700 p-3 space-y-2">
              <div className="flex gap-2 items-center">
                <b>{idx + 1}</b>
                <input aria-label="Identificação do item" className={input} value={it.name} onChange={(e) => setItem(it.id, "name", e.target.value)} />
                {c.items.length > 1 && <button className={btn} aria-label="Remover item" onClick={() => set("items")(f.items.filter((i) => i.id !== it.id))}><Trash2 size={15} /></button>}
              </div>
              <p className="inline-block rounded bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 px-2 py-0.5 text-sm font-bold tabular-nums">Custo unitário real: {brl(it.unit)}</p>
              <div className="flex gap-2 items-end">
                <button className={btn} onClick={() => setItem(it.id, "qty", Math.max(1, it.q - 1))}>-1</button>
                <Field label="Quantidade" value={f.items[idx].qty} onChange={(v) => setItem(it.id, "qty", v)} onBlur={() => setItem(it.id, "qty", it.q)} min="1" step="1" />
                <button className={btn} onClick={() => setItem(it.id, "qty", it.q + 1)}>+1</button>
              </div>
              {c.full && <label className="block text-sm"><span className="block mb-1">Modelo de camiseta</span>
                <select className={input} value={it.modelId} onChange={(e) => setItem(it.id, "model", e.target.value)}>
                  {db.models.map((m) => <option key={m.id} value={m.id}>{m.name} ({brl(n(m.price))})</option>)}
                </select></label>}
              {[["Frente", "fw", "fh", it.aF, it.frF, "#be185d"], ["Costas", "bw", "bh", it.aB, it.frB, "#0e7490"]].map(([t, w, h, a, fr, color]) => (
                <div key={t} className="border-l-4 pl-3" style={{ borderColor: color }}>
                  <div className="grid grid-cols-2 gap-2"><Field label={t + ": largura (cm)"} value={it[w]} onChange={(v) => setItem(it.id, w, v)} /><Field label="Altura (cm)" value={it[h]} onChange={(v) => setItem(it.id, h, v)} /></div>
                  <p className="text-sm mt-1 tabular-nums">Área {a.toLocaleString("pt-BR")} cm², fração do bloco {pct(fr * 100, 2)}</p>
                </div>
              ))}
            </fieldset>
          ))}
          <button className={btn + " w-full"} onClick={() => set("items")([...f.items, newItem(f.items.length + 1, f.items[f.items.length - 1].model)])}><Plus size={15} />Adicionar Camiseta / Variação</button>
          <Sheet c={c} db={db} />
          {freightCtl("Frete DTF", "dtfMode", "dtfFix", db.freteDtf)}
          {c.full && freightCtl("Frete das camisetas", "camMode", "camFix", db.freteCam)}
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {[["ziplock", "Ziplock"], ["spray", "Spray"], ["pack", "Embalagem e Melhor Envio"]].map(([k, l]) => (
              <label key={k} className="flex items-center gap-1.5"><input type="checkbox" className="w-4 h-4" checked={f.on[k]} onChange={(e) => set("on")({ ...f.on, [k]: e.target.checked })} />{l}</label>
            ))}
          </div>
        </section>

        <div className="lg:col-span-3 space-y-4 min-w-0">
          <section className={card}>
            <H>Detalhamento de custos</H>
            {c.items.length > 1 && <select aria-label="Variação detalhada" className={input + " mb-3"} value={sel < c.items.length ? sel : 0} onChange={(e) => setSel(Number(e.target.value))}>{c.items.map((i, x) => <option key={i.id} value={x}>{i.name} ({i.q} un.)</option>)}</select>}
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr>{["Componente", "Base", "Qtd / Fator", "Custo unit.", "% total"].map((x) => <th key={x} className={th}>{x}</th>)}</tr></thead>
              <tbody>{cur.rows.map((r) => <tr key={r.label}><td className={td}>{r.label}</td><td className={td}>{brl(r.base)}</td><td className={td}>{r.factor}</td><td className={td}>{brl(r.cost)}</td><td className={td}>{pct(cur.unit ? (r.cost / cur.unit) * 100 : 0)}</td></tr>)}</tbody>
            </table></div>
            <dl className="mt-3 grid sm:grid-cols-2 gap-3 tabular-nums">
              <div><dt className="text-sm">Custo total por camiseta</dt><dd className="text-3xl font-bold">{brl(cur.unit)}</dd></div>
              <div><dt className="text-sm">Custo real do lote ({c.Q} un.)</dt><dd className="text-3xl font-bold">{brl(c.real)}</dd></div>
            </dl>
          </section>

          <section className={card}>
            <H>Precificação e lote</H>
            <label className="flex items-center gap-2 mb-3 font-semibold"><input type="checkbox" role="switch" className="w-5 h-5" checked={f.level} onChange={(e) => set("level")(e.target.checked)} />Nivelar todas as camisetas pelo maior custo</label>
            {c.differ && <div role="alert" className="mb-3 rounded border-2 border-amber-500 bg-amber-100 text-amber-950 p-3 text-sm">⚠️ <b>Aviso de Nivelamento:</b> {f.level
              ? <>Este pedido possui camisetas com custos unitários diferentes (de <b>{brl(c.min)}</b> a <b>{brl(c.max)}</b>). Com o nivelamento ativo, todas as <b>{c.Q} unidades</b> foram niveladas pelo maior custo (<b>{brl(c.max)}</b>), gerando <b>+{brl(c.gain)}</b> de margem extra de segurança no lote.{closed > 0 && " O preço fechado informado substitui esse valor."}</>
              : <>Nivelamento desligado: cada camiseta está sendo precificada individualmente pelo seu próprio custo (de <b>{brl(c.min)}</b> a <b>{brl(c.max)}</b>).</>}</div>}
            <div className="flex flex-wrap items-end gap-3 mb-3">
              <div className="w-32"><Field label="Margem sobre venda (%)" value={f.margin} onChange={set("margin")} max="95" /></div>
              <input aria-label="Margem" type="range" min="0" max="95" step="0.5" value={c.margin} onChange={(e) => set("margin")(Number(e.target.value))} className="flex-1 min-w-[8rem]" />
              <div className="flex gap-1">{[30, 40, 50, 60].map((m) => <button key={m} className={btn + (c.margin === m ? " bg-slate-200 dark:bg-slate-700" : "")} onClick={() => set("margin")(m)}>{m}%</button>)}</div>
            </div>
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr>{["Indicador", "Unitário", "Lote", "Qtd.", "% da venda"].map((x) => <th key={x} className={th}>{x}</th>)}</tr></thead>
              <tbody>{[["Custo real de produção", brl(c.real / c.Q), c.real], ["Lucro líquido real", brl(profit / c.Q), profit], [closed ? "Preço de venda (fechado)" : f.level ? "Preço de venda (nivelado)" : "Preço de venda", uniform ? brl(sale / c.Q) : "por item", sale]].map(([l, u, t], i) => (
                <tr key={i} className={i === 2 ? "font-bold text-base" : ""}><td className={td}>{l}</td><td className={td}>{u}</td><td className={td}>{brl(t)}</td><td className={td}>{c.Q}</td><td className={td}>{pct(sale ? (t / sale) * 100 : 0)}</td></tr>
              ))}</tbody>
            </table></div>
            {c.items.length > 1 && <ul className="mt-2 text-sm tabular-nums">{c.items.map((i) => <li key={i.id}>{i.name}: {i.q} un. x {brl(closed || i.price)} (custo {brl(i.unit)})</li>)}</ul>}
            {c.items.length > 1 && <p className="text-sm">Na tabela, custo e lucro unitários são médias do lote.</p>}
            <div className="mt-4 grid sm:grid-cols-2 gap-3 items-end">
              <Field label="Preço fechado / praticado por peça (R$)" value={f.closed} onChange={set("closed")} placeholder="Ex.: 129,90" />
              {closed > 0 && <p className={"font-semibold tabular-nums " + (profit < 0 ? "text-red-600" : "text-emerald-700 dark:text-emerald-400")}>Lucro líquido: {brl(profit / c.Q)} por peça (média), {brl(profit)} no lote<br />Margem real: {pct((profit / sale) * 100)}</p>}
            </div>
            <button className={primary + " mt-4 w-full"} onClick={save}><Save size={18} />Salvar orçamento</button>
            <button className={btn + " mt-2 w-full"} onClick={() => copy(snapshot())}><Copy size={16} />Copiar Resumo para WhatsApp</button>
          </section>
        </div>

        <section className={card + " lg:col-span-5 min-w-0"}>
          <div className="flex justify-between items-center gap-2"><H>Histórico de cálculos</H>{hist.length > 0 && <button className={btn} onClick={csv}><Download size={16} />Exportar CSV</button>}</div>
          {!hist.length ? <p>Nenhum cálculo salvo. Use “Salvar orçamento” para registrar o primeiro orçamento.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr>{["Nome", "Data/Hora", "Modalidade", "Modelo", "Frente (cm)", "Costas (cm)", "Custo peça", "Custo DTF", "Oper./Envio", "Custo unit.", "Qtd.", "Custo lote", "Preço venda", "Venda total", "Lucro", "Ações"].map((x) => <th key={x} className={th}>{x}</th>)}</tr></thead>
              <tbody>{hist.map((h) => (
                <tr key={h.id}>{[h.name, h.date, h.mode || "Completo", h.model, h.front, h.back, brl(h.piece), brl(h.dtf), brl(h.oper), brl(h.unit), h.qty, brl(h.total), brl(h.price) + (h.closed ? " (fechado)" : h.uniform === false ? " (média)" : ""), brl(h.sale ?? h.price * h.qty)].map((v, i) => <td key={i} className={td}>{v}</td>)}
                  <td className={td}><span className={pill(profitOf(h))}>{brl(profitOf(h))}</span></td>
                  <td className={td}><div className="flex gap-1 justify-end">
                    <button className={btn} title="Carregar" aria-label="Carregar" onClick={() => { setRaw(norm(h.form)); setSel(0); window.scrollTo({ top: 0 }); setMsg("Cálculo carregado com os preços atuais da base"); }}><Upload size={15} /></button>
                    <button className={btn} title="Criar checklist de atendimento" aria-label="Criar checklist de atendimento" onClick={() => createChecklistFromBudget(h)}><ClipboardCheck size={15} /></button>
                    <button className={btn} title="Copiar resumo" aria-label="Copiar resumo" onClick={() => copy(h)}><Copy size={15} /></button>
                    <button className={btn + " text-red-600"} title="Excluir" aria-label="Excluir" onClick={confirm(h.id, () => setHist((s) => s.filter((x) => x.id !== h.id)))}><Trash2 size={15} />{ask === h.id && "Confirmar"}</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t-2 border-slate-800 dark:border-slate-500 pt-3">
            <span className="font-bold">Lucro Total ({hist.length} {hist.length === 1 ? "orçamento" : "orçamentos"})</span>
            <span className={pill(hist.reduce((t, h) => t + profitOf(h), 0)) + " text-2xl"}>{brl(hist.reduce((t, h) => t + profitOf(h), 0))}</span>
          </div>
        </section>
      </main>
      )}

      {open && (
        <div className="fixed inset-0 z-20 bg-black/50 flex justify-end" onClick={() => setOpen(false)}>
          <aside role="dialog" aria-label="Base de dados" className="w-full max-w-md h-full overflow-y-auto bg-white dark:bg-slate-900 p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center"><H>Base de dados</H><button className={btn} aria-label="Fechar" onClick={() => setOpen(false)}><X size={16} /></button></div>
            <h3 className="font-bold">Modelos de camiseta</h3>
            {db.models.map((m) => (
              <div key={m.id} className="flex gap-2">
                <input aria-label="Nome do modelo" className={input} value={m.name} onChange={(e) => setModel(m.id, "name", e.target.value)} />
                <input aria-label="Preço" className={input + " !w-24"} type="number" min="0" step="any" value={m.price} onChange={(e) => setModel(m.id, "price", e.target.value)} />
                <button className={btn} aria-label="Excluir modelo" disabled={db.models.length < 2} onClick={confirm(m.id, () => setP("models")(db.models.filter((x) => x.id !== m.id)))}><Trash2 size={15} />{ask === m.id && "Confirmar"}</button>
              </div>
            ))}
            <button className={btn} onClick={() => setP("models")([...db.models, { id: "m" + Date.now(), name: "Novo modelo", price: 0 }])}><Plus size={15} />Adicionar modelo</button>
            <h3 className="font-bold pt-2">Fornecedora de DTF</h3>
            <Field text label="Fornecedora" value={db.supplier} onChange={setP("supplier")} />
            {[["meter", "Metro linear (R$)"], ["freteDtf", "Frete base do DTF (R$)"], ["sheetW", "Largura útil da folha (cm)"], ["sheetH", "Comprimento útil da folha (cm)"]].map(([k, l]) => <Field key={k} label={l} value={db[k]} onChange={setP(k)} />)}
            <h3 className="font-bold pt-2">Custos operacionais e envio</h3>
            {[["freteCam", "Frete médio das camisetas (R$)"], ["ziplock", "Ziplock (R$)"], ["spray", "Borrifada de spray (R$)"], ["pack", "Embalagem + térmica + etiqueta (R$)"], ["press", "Taxa de Prensagem / Aplicação (R$)"]].map(([k, l]) => <Field key={k} label={l} value={db[k] ?? 0} onChange={setP(k)} />)}
            <button className={btn + " w-full"} onClick={confirm("reset", () => setDb(DEFAULTS))}><RotateCcw size={15} />{ask === "reset" ? "Clique de novo para restaurar" : "Restaurar padrões"}</button>
          </aside>
        </div>
      )}
      {msg && <div role="status" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 rounded bg-slate-900 text-white px-4 py-2 shadow-lg">{msg}</div>}
    </div>
  );
}
