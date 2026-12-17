export const ATTENDANCE_STORAGE_KEY = "malhawear_attendance_checklists_v1";
export const CUSTOM_TEMPLATES_KEY = "malhawear_custom_templates_v1";

export const ORDER_TYPES = {
  lote: { id: "lote", label: "Pedido em Lote/Turma", short: "Lote/Turma" },
  individual: { id: "individual", label: "Pedido Individual", short: "Individual" },
  stamp: { id: "stamp", label: "Só Estampa", short: "Só Estampa" },
};

export const CHANNELS = ["WhatsApp", "Instagram", "Presencial", "Indicação", "Outro"];

export const SCRIPTS = {
  stock_shortage: {
    id: "stock_shortage",
    title: "Aviso de falta de estoque",
    build: (att) => {
      const name = att.clientName || "cliente";
      const typeLabel = ORDER_TYPES[att.type]?.label || "pedido";
      const qtyText = att.qty ? ` (${att.qty} un.)` : "";
      const deadlineText = att.deadline ? `\nPrevisão atual: ${att.deadline}.` : "";
      return [
        `Oi, ${name}! Tudo bem?`,
        `Fui conferir o estoque real da nossa fornecedora de camisetas lisas para o seu ${typeLabel}${qtyText} e identifiquei uma falta pontual de cor/tamanho na grade.`,
        `Como fazemos a compra em lote único para evitar frete duplo no seu pedido, temos 3 opções:`,
        `1) Aguardar a reposição (~10 dias + ~2 dias de frete em SC);`,
        `2) Trocar por outra cor ou modelo disponível em estoque;`,
        `3) Reembolso integral caso prefira não aguardar.`,
        `Qual opção fica melhor para você?${deadlineText}`,
      ].join("\n");
    },
  },
  payment_confirm: {
    id: "payment_confirm",
    title: "Confirmação e sinal (Pix)",
    build: (att) => {
      const name = att.clientName || "cliente";
      const typeLabel = ORDER_TYPES[att.type]?.label || "pedido";
      const qtyText = att.qty ? ` (${att.qty} un.)` : "";
      const deadlineText = att.deadline ? `\nPrazo estimado combinado: ${att.deadline}.` : "";
      return [
        `Oi, ${name}!`,
        `Seu ${typeLabel}${qtyText} está com os detalhes conferidos e pronto para fecharmos.`,
        `Para travar a grade e iniciar a compra dos insumos (camisetas e impressão DTF), me confirma o pagamento/sinal via Pix enviando o comprovante por aqui, por favor!`,
        `Assim que confirmar, já sigo com o pedido dos materiais.${deadlineText}`,
      ].join("\n");
    },
  },
  shipping_tracking: {
    id: "shipping_tracking",
    title: "Aviso de envio + rastreio",
    build: (att, note) => {
      const name = att.clientName || "cliente";
      const typeLabel = ORDER_TYPES[att.type]?.label || "pedido";
      const qtyText = att.qty ? ` (${att.qty} un.)` : "";
      const tracking = note?.trim() || "[COLAR CÓDIGO DE RASTREIO]";
      return [
        `Oi, ${name}!`,
        `Seu ${typeLabel}${qtyText} da MalhaWear foi finalizado e postado!`,
        `Código de rastreio: ${tracking}`,
        `Qualquer dúvida sobre a entrega é só me chamar por aqui.`,
      ].join("\n");
    },
  },
  post_sale: {
    id: "post_sale",
    title: "Pós-venda e feedback",
    build: (att) => {
      const name = att.clientName || "cliente";
      const typeLabel = ORDER_TYPES[att.type]?.label || "pedido";
      const qtyText = att.qty ? ` (${att.qty} un.)` : "";
      return [
        `Oi, ${name}! Tudo certo por aí?`,
        `Passando para confirmar se deu tudo certo com o recebimento do seu ${typeLabel}${qtyText} e se curtiu o acabamento e a estampa.`,
        `Se puder mandar uma foto ou um feedback rápido, ajuda muito a MalhaWear! Obrigado pela confiança.`,
      ].join("\n");
    },
  },
};

export const BASE_PHASES = [
  {
    id: "p1",
    title: "1. Triagem e Briefing Inicial",
    items: [
      { id: "p1_type", text: "Confirmar tipo do pedido (Camiseta + DTF / Só Estampa / Lote ou Revenda)" },
      { id: "p1_models", text: "Confirmar modelos (Oversized, Básica, Baby Look), cores, grade de tamanhos e quantidade", skipOnStamp: true },
      { id: "p1_stamp_pieces", text: "Confirmar quantidade, tipos de tecido e tamanhos das peças do cliente", stampOnly: true },
      { id: "p1_deadline", text: "Confirmar prazo desejado e entrega (retirada em Florianópolis ou Melhor Envio)" },
      { id: "p1_arts", text: "Coletar artes/estampas e confirmar posições (frente, costas, etiqueta)" },
    ],
  },
  {
    id: "p2",
    title: "2. Fornecedor e Estoque (antes de prometer prazo)",
    items: [
      { id: "p2_stock", text: "Checar disponibilidade real nos fornecedores de lisas (IZ Têxtil e backup QUALIJU MALHAS)", skipOnStamp: true },
      { id: "p2_discont", text: "Confirmar se há risco de falta/descontinuação de cor ou ponta de grade", skipOnStamp: true },
      { id: "p2_batch", text: "Checar se houve mudança silenciosa no lote (malha, gramatura, tingimento ou medidas)", skipOnStamp: true },
      { id: "p2_leadtime", text: "Verificar recesso/prazo de reposição (~10 dias de reposição em falta + ~2 dias de frete em SC)", skipOnStamp: true },
      { id: "p2_single", text: "Avaliar compra em lote único para evitar frete duplo", skipOnStamp: true },
      { id: "p2_shortage", text: "Caso falte algo, alinhar com o cliente entre esperar reposição, trocar cor/modelo ou reembolso", skipOnStamp: true, scriptId: "stock_shortage" },
    ],
  },
  {
    id: "p3",
    title: "3. Orçamento e Fechamento",
    items: [
      { id: "p3_calc", text: "Calcular custo unitário e margem na calculadora do DTF Cost Calc (lisa + prancha DTF 57x100 cm + frete dividido + ziplock 30x40 cm + spray + embalagem/etiqueta/Melhor Envio)" },
      { id: "p3_level", text: "Aplicar nivelamento pelo maior valor em lotes multi-modelo (se aplicável)" },
      { id: "p3_send", text: "Enviar orçamento e prazo real com margem de folga" },
      { id: "p3_drive", text: "Salvar/vincular link da planilha/Google Drive", notePlaceholder: "Cole o link da planilha ou pasta no Drive..." },
      { id: "p3_lock", text: "Travar lista final de nomes, cores e tamanhos" },
      { id: "p3_payment", text: "Confirmar pagamento/sinal (Pix + comprovante) antes de comprar qualquer insumo", scriptId: "payment_confirm", notePlaceholder: "Ex.: Sinal 50% Pix confirmado em..." },
    ],
  },
  {
    id: "p4",
    title: "4. Preparação de Arte e Pedido de Insumos",
    items: [
      { id: "p4_art", text: "Validar resolução, fundo transparente e medidas em cm (frente/costas/etiqueta)" },
      { id: "p4_halftone", text: "Aplicar halftone se necessário (halftone-maker)" },
      { id: "p4_sheet", text: "Montar prancha DTF (dtf-sheet-maker, bloco 57x100 cm)" },
      { id: "p4_buy_blanks", text: "Comprar camisetas lisas (pedido único)", skipOnStamp: true, notePlaceholder: "Nº do pedido na fornecedora..." },
      { id: "p4_send_dtf", text: "Enviar prancha para impressão DTF (ex.: Planeta Transfer / serviço Mimaki)", notePlaceholder: "Nº do pedido DTF..." },
      { id: "p4_tracking", text: "Confirmar pagamento e código de rastreio dos insumos", notePlaceholder: "Código de rastreio dos insumos..." },
    ],
  },
  {
    id: "p5",
    title: "5. Recebimento e Controle de Qualidade (QC)",
    items: [
      { id: "p5_blanks_qc", text: "Conferir peças lisas (modelo, cor, tamanho, costuras, tonalidade/gramatura)", skipOnStamp: true },
      { id: "p5_client_qc", text: "Conferir peças trazidas pelo cliente (quantidade, tecido, estado e tamanhos)", stampOnly: true },
      { id: "p5_dtf_qc", text: "Conferir filme DTF recebido (cores, nitidez, poliamida/pó, ausência de defeitos)" },
      { id: "p5_kits", text: "Separar kits por cliente/tamanho quando for lote" },
    ],
  },
  {
    id: "p6",
    title: "6. Estamparia (Prensa DTF)",
    items: [
      { id: "p6_cut", text: "Recortar estampas e etiquetas" },
      { id: "p6_prepress", text: "Pré-prensar peça para tirar umidade" },
      { id: "p6_align", text: "Posicionar com régua de alinhamento e fita térmica" },
      { id: "p6_press", text: "Prensar DTF (160°C, pressão média, 20 segundos)" },
      { id: "p6_liner", text: "Retirar liner conforme orientação do filme" },
      { id: "p6_repress", text: "Reprensar com Teflon/filme protetor" },
      { id: "p6_label", text: "Aplicar etiqueta de gola (se houver)" },
      { id: "p6_qc", text: "Revisar aderência e acabamento final" },
    ],
  },
  {
    id: "p7",
    title: "7. Embalagem e Expedição",
    items: [
      { id: "p7_fold", text: "Dobrar e conferir tamanho x nome do cliente" },
      { id: "p7_ziplock", text: "Embalar no ziplock fosco 30x40 cm" },
      { id: "p7_spray", text: "Aplicar spray Via Aroma Bamboo" },
      { id: "p7_thermal", text: "Gerar e imprimir etiqueta térmica 100x150 mm (quando houver envio)" },
      { id: "p7_post", text: "Postar via Melhor Envio ou combinar retirada/entrega local" },
      { id: "p7_send_track", text: "Enviar código de rastreio ao cliente", scriptId: "shipping_tracking", notePlaceholder: "Cole o código de rastreio para usar no script..." },
    ],
  },
  {
    id: "p8",
    title: "8. Entrega e Pós-Venda",
    items: [
      { id: "p8_confirm", text: "Confirmar recebimento (e confirmação geral em pedidos de turma/revenda)" },
      { id: "p8_profit", text: "Registrar lucro real realizado no histórico do DTF Cost Calc" },
      { id: "p8_feedback", text: "Enviar pedido de feedback/foto", scriptId: "post_sale" },
      { id: "p8_archive", text: "Arquivar o atendimento" },
    ],
  },
];

export const nowStamp = () => {
  const d = new Date();
  const p = (x) => String(x).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

const uid = (prefix = "id") => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export function buildPhasesForType(type, customTemplates = {}) {
  const custom = customTemplates?.[type];
  if (Array.isArray(custom) && custom.length) {
    return custom.map((phase) => ({
      id: phase.id || uid("ph"),
      title: phase.title,
      items: (phase.items || []).map((it) => ({
        id: uid("it"),
        text: it.text,
        done: false,
        doneAt: null,
        na: Boolean(it.na),
        note: "",
        scriptId: it.scriptId || null,
        notePlaceholder: it.notePlaceholder || "",
        skipOnStamp: Boolean(it.skipOnStamp),
      })),
    }));
  }

  return BASE_PHASES.map((phase) => ({
    id: phase.id,
    title: phase.title,
    items: phase.items
      .filter((it) => (it.stampOnly ? type === "stamp" : true))
      .map((it) => ({
        id: `${phase.id}_${it.id}_${Math.random().toString(36).slice(2, 5)}`,
        text: it.text,
        done: false,
        doneAt: null,
        na: type === "stamp" && Boolean(it.skipOnStamp),
        note: "",
        scriptId: it.scriptId || null,
        notePlaceholder: it.notePlaceholder || "",
        skipOnStamp: Boolean(it.skipOnStamp),
      })),
  }));
}

export function extractTemplateFromPhases(phases) {
  return phases.map((ph) => ({
    id: ph.id,
    title: ph.title,
    items: ph.items.map((it) => ({
      text: it.text,
      na: Boolean(it.na),
      scriptId: it.scriptId || null,
      notePlaceholder: it.notePlaceholder || "",
      skipOnStamp: Boolean(it.skipOnStamp),
    })),
  }));
}

export function createAttendance(data, customTemplates = {}, budgetNote = "") {
  const phases = buildPhasesForType(data.type || "individual", customTemplates);
  if (budgetNote) {
    const p3 = phases.find((p) => p.id === "p3");
    const calcItem = p3?.items?.[0];
    if (calcItem) calcItem.note = budgetNote;
  }
  return {
    id: uid("att"),
    clientName: (data.clientName || "").trim() || "Novo Atendimento",
    channel: data.channel || "WhatsApp",
    type: data.type || "individual",
    qty: data.qty ? String(data.qty) : "",
    deadline: (data.deadline || "").trim(),
    notes: (data.notes || "").trim(),
    archived: false,
    createdAt: nowStamp(),
    updatedAt: nowStamp(),
    phases,
  };
}

export function getAttendanceStats(att) {
  let done = 0;
  let total = 0;
  let naCount = 0;
  let next = null;

  for (const ph of att.phases || []) {
    for (const it of ph.items || []) {
      if (it.na) {
        naCount += 1;
        continue;
      }
      total += 1;
      if (it.done) {
        done += 1;
      } else if (!next) {
        next = { phaseId: ph.id, phaseTitle: ph.title, item: it };
      }
    }
  }

  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return { done, total, naCount, percent, next };
}

export function getPhaseStats(phase) {
  const items = phase.items || [];
  const applicable = items.filter((i) => !i.na);
  const done = applicable.filter((i) => i.done).length;
  const total = applicable.length;
  const naCount = items.length - total;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return { done, total, naCount, percent, allNa: total === 0 && items.length > 0 };
}

export function buildStatusSummary(att) {
  const stats = getAttendanceStats(att);
  const nextText = stats.next ? stats.next.item.text : "Todos os passos concluídos";
  return `MalhaWear | ${att.clientName} — ${stats.done}/${stats.total} passos (${stats.percent}%) — Próximo: ${nextText}`;
}
