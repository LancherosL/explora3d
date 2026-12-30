// Cálculos puros de Explora3D (sin acceso a la base ni al DOM)

export const n = (v) => {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  const x = parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
  return isFinite(x) ? x : 0;
};
export const r2 = (v) => Math.round(n(v) * 100) / 100;
const subirA = (v, paso) => Math.ceil(n(v) / paso - 1e-9) * paso;

// ---------- Fechas (en hora local) ----------
export const hoyISO = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
export const mesDe = (iso) => String(iso || '').slice(0, 7);
export const parseISO = (iso) => {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const diasEntre = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
export const sumarDias = (iso, dias) => {
  const d = parseISO(iso); d.setDate(d.getDate() + dias); return hoyISO(d);
};
export const sumarMeses = (iso, meses) => {
  const d = parseISO(iso);
  const dia = d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + meses, 1);
  const ultimo = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(dia, ultimo));
  return hoyISO(t);
};

// ---------- Ajustes ----------
export const AJUSTES_DEFECTO = {
  meta_defecto: 1000,
  metas: { '2027-01': 1000 },
  horas_maquina_mes: 300,
  luz: { factura_total: null, factura_kwh: null, precio_kwh_defecto: 0.08 },
  watts: { PLA: 95, PETG: 140, otro: 120 },
  costo_kg_defecto: 25,
  purga_pct: 10,
  desgaste: { precio_impresora: 700, vida_horas: 5000, repuestos_hora: 0.10 },
  tarifa_trabajo_hora: 20,
  tarifa_diseno_hora: 30,
  margen_sugerido_pct: 60,
  margen_premium_pct: 120,
  falla_pct: 10,
  pedido_minimo: 15,
  extras: { nfc: 0.60, platos: 0, empaque: 1.00 },
  gramos_previos: 0,
  inicio_impresora: '2026-12-13',
};

export function conDefectos(aj) {
  const a = aj || {};
  const d = AJUSTES_DEFECTO;
  return {
    ...d, ...a,
    luz: { ...d.luz, ...(a.luz || {}) },
    watts: { ...d.watts, ...(a.watts || {}) },
    desgaste: { ...d.desgaste, ...(a.desgaste || {}) },
    extras: { ...d.extras, ...(a.extras || {}) },
    metas: { ...(a.metas || d.metas) },
  };
}

export const metaDelMes = (aj, mes) => n(aj.metas?.[mes] ?? aj.meta_defecto);

export function precioKwh(aj) {
  const t = n(aj.luz?.factura_total), k = n(aj.luz?.factura_kwh);
  if (t > 0 && k > 0) return t / k;
  return n(aj.luz?.precio_kwh_defecto) || 0.08;
}

export const wattsDe = (aj, material) => n(aj.watts?.[material] ?? aj.watts?.otro ?? 100);

export const desgasteHora = (aj) =>
  (n(aj.desgaste?.vida_horas) > 0 ? n(aj.desgaste.precio_impresora) / n(aj.desgaste.vida_horas) : 0)
  + n(aj.desgaste?.repuestos_hora);

// Costo unitario de un extra: la última compra de esa categoría con cantidad, o el ajuste
export function costoExtra(aj, compras, categoria) {
  const c = (compras || [])
    .filter((x) => x.categoria === categoria && n(x.cantidad) > 0 && n(x.monto) > 0)
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))[0];
  if (c) return { valor: n(c.monto) / n(c.cantidad), fuente: 'compra' };
  return { valor: n(aj.extras?.[categoria]), fuente: 'ajuste' };
}

// ---------- Rollos ----------
export const costoKgRollo = (rollo, aj) => {
  const kg = n(rollo.peso_inicial_g) / 1000;
  return n(rollo.costo) > 0 && kg > 0 ? n(rollo.costo) / kg : n(aj.costo_kg_defecto);
};

export function costoKgMaterial(material, rollos, aj) {
  const lista = (rollos || []).filter((r) => r.material === material && n(r.costo) > 0 && n(r.peso_inicial_g) > 0);
  if (!lista.length) return n(aj.costo_kg_defecto);
  const plata = lista.reduce((s, r) => s + n(r.costo), 0);
  const kg = lista.reduce((s, r) => s + n(r.peso_inicial_g) / 1000, 0);
  return plata / kg;
}

export function gramosUsadosPorRollo(impresiones) {
  const m = {};
  for (const i of impresiones || []) {
    for (const c of i.consumos || []) {
      if (!c || !c.rollo_id) continue;
      m[c.rollo_id] = (m[c.rollo_id] || 0) + n(c.gramos);
    }
  }
  return m;
}

export function estadoRollo(rollo, usadosMap) {
  const usados = n(usadosMap?.[rollo.id]);
  const restante = Math.max(0, n(rollo.peso_inicial_g) - usados + n(rollo.ajuste_g));
  const pct = n(rollo.peso_inicial_g) > 0 ? restante / n(rollo.peso_inicial_g) : 0;
  const bajo = rollo.estado !== 'terminado' && restante <= n(rollo.aviso_g);
  return { usados, restante, pct, bajo };
}

// Ajuste para que el restante coincida con lo que pesa de verdad el rollo (sin el carrete)
export const ajusteParaPeso = (rollo, usados, gramosReales) =>
  r2(n(gramosReales) - (n(rollo.peso_inicial_g) - n(usados)));

// ---------- Impresiones ----------
export function costoImpresion(imp, rollos, aj) {
  const porId = Object.fromEntries((rollos || []).map((r) => [r.id, r]));
  const consumos = (imp.consumos || []).filter((c) => n(c.gramos) > 0);
  let filamento = 0;
  let material = 'PLA';
  if (consumos.length) {
    let maxG = -1;
    for (const c of consumos) {
      const r = porId[c.rollo_id];
      filamento += n(c.gramos) * (r ? costoKgRollo(r, aj) : n(aj.costo_kg_defecto)) / 1000;
      if (r && n(c.gramos) > maxG) { maxG = n(c.gramos); material = r.material; }
    }
  } else {
    filamento = n(imp.gramos) * n(aj.costo_kg_defecto) / 1000;
  }
  const horas = n(imp.horas);
  const luz = horas * wattsDe(aj, material) / 1000 * precioKwh(aj);
  const desgaste = horas * desgasteHora(aj);
  return { filamento: r2(filamento), luz: r2(luz), desgaste: r2(desgaste), total: r2(filamento + luz + desgaste) };
}

export const gramosDeImpresion = (imp) => {
  const c = (imp.consumos || []).reduce((s, x) => s + n(x.gramos), 0);
  return c > 0 ? c : n(imp.gramos);
};

export function tasaFalla(impresiones, aj) {
  const lista = impresiones || [];
  if (lista.length < 10) return { tasa: n(aj.falla_pct) / 100, fuente: 'ajuste', cuantas: lista.length };
  const malas = lista.reduce((s, i) => s + (i.resultado === 'falla' ? 1 : i.resultado === 'a_medias' ? 0.5 : 0), 0);
  return { tasa: malas / lista.length, fuente: 'real', cuantas: lista.length };
}

// ---------- Cotizador ----------
// datos: { gramos, horas, material, costo_kg?, piezas, nfc, platos, empaque, otros, min_trabajo, horas_diseno }
export function cotizar(datos, ctx) {
  const aj = ctx.aj;
  const piezas = Math.max(1, Math.round(n(datos.piezas) || 1));
  const material = datos.material || 'PLA';
  const costoKg = n(datos.costo_kg) > 0 ? n(datos.costo_kg) : costoKgMaterial(material, ctx.rollos, aj);
  const purga = n(aj.purga_pct) / 100;
  const horas = n(datos.horas);
  const kwh = precioKwh(aj);
  const cNfc = costoExtra(aj, ctx.compras, 'nfc').valor;
  const cPlato = costoExtra(aj, ctx.compras, 'platos').valor;
  const cEmpaque = costoExtra(aj, ctx.compras, 'empaque').valor;
  const falla = ctx.tasaFalla ?? n(aj.falla_pct) / 100;

  const filamento = n(datos.gramos) * (1 + purga) * costoKg / 1000;
  const luz = horas * wattsDe(aj, material) / 1000 * kwh;
  const desgaste = horas * desgasteHora(aj);
  const extras = piezas * (n(datos.nfc) * cNfc + n(datos.platos) * cPlato + n(datos.empaque) * cEmpaque) + n(datos.otros);
  const trabajo = n(datos.min_trabajo) / 60 * n(aj.tarifa_trabajo_hora);
  const diseno = n(datos.horas_diseno) * n(aj.tarifa_diseno_hora);
  const colchon = (filamento + luz + desgaste) * falla;
  const costo = filamento + luz + desgaste + extras + trabajo + diseno + colchon;
  const minPedido = n(aj.pedido_minimo);

  const minimo = Math.max(subirA(costo, 0.5), minPedido);
  const sugerido = Math.max(subirA(costo * (1 + n(aj.margen_sugerido_pct) / 100), 1), minPedido);
  const premium = Math.max(subirA(costo * (1 + n(aj.margen_premium_pct) / 100), 1), sugerido + 1);

  // Lo que sale de la caja por este pedido (sin contar su tiempo)
  const caja = filamento + luz + extras;
  const porHora = (p) => (horas > 0 ? (p - caja) / horas : null);

  return {
    piezas, material, costo_kg: r2(costoKg), precio_kwh: r2(kwh * 1000) / 1000, tasa_falla: falla,
    partes: {
      filamento: r2(filamento), luz: r2(luz), desgaste: r2(desgaste), extras: r2(extras),
      trabajo: r2(trabajo), diseno: r2(diseno), colchon: r2(colchon),
    },
    costo: r2(costo),
    caja: r2(caja),
    precios: {
      minimo: r2(minimo), sugerido: r2(sugerido), premium: r2(premium),
    },
    por_pieza: {
      minimo: r2(minimo / piezas), sugerido: r2(sugerido / piezas), premium: r2(premium / piezas),
    },
    por_hora_maquina: {
      minimo: porHora(minimo) === null ? null : r2(porHora(minimo)),
      sugerido: porHora(sugerido) === null ? null : r2(porHora(sugerido)),
      premium: porHora(premium) === null ? null : r2(porHora(premium)),
    },
    ajusto_minimo: minimo === minPedido && costo < minPedido,
  };
}

// ---------- Pedidos ----------
export function resumenPedido(p, { pagos, impresiones, rollos, aj }) {
  const pagado = (pagos || []).filter((x) => x.pedido_id === p.id).reduce((s, x) => s + n(x.monto), 0);
  const imps = (impresiones || []).filter((i) => i.pedido_id === p.id);
  const costoImps = imps.reduce((s, i) => s + (i.costo != null ? n(i.costo) : costoImpresion(i, rollos, aj).total), 0);
  const extras = n(p.cotizacion?.partes?.extras);
  const real = imps.length > 0;
  const costo = real ? costoImps + extras : n(p.costo_estimado);
  return {
    pagado: r2(pagado),
    saldo: r2(n(p.precio) - pagado),
    costo: r2(costo),
    ganancia: r2(n(p.precio) - costo),
    real,
    impresiones: imps.length,
  };
}

// ---------- Mantenimiento ----------
export function gramosTotales(impresiones, aj) {
  return n(aj.gramos_previos) + (impresiones || []).reduce((s, i) => s + gramosDeImpresion(i), 0);
}

export function estadoTarea(t, registros, gramosTot, hoy = hoyISO()) {
  const regs = (registros || []).filter((r) => r.tarea_id === t.id)
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
  const ultimo = regs[0] || null;
  if (t.unidad === 'rollos') {
    const base = ultimo ? n(ultimo.gramos_acumulados) : 0;
    const proximo = base + n(t.cada) * 1000;
    const faltan = proximo - gramosTot;
    const estado = faltan <= 0 ? 'vencida' : faltan <= 300 ? 'pronto' : 'ok';
    return { ultimo, faltanGramos: faltan, estado, proximoGramos: proximo, regs };
  }
  const base = ultimo ? ultimo.fecha : t.desde;
  const proxima = t.unidad === 'semanas' ? sumarDias(base, 7 * n(t.cada)) : sumarMeses(base, n(t.cada));
  const dias = diasEntre(hoy, proxima);
  const margen = t.unidad === 'semanas' ? 1 : 5;
  const estado = dias < 0 ? 'vencida' : dias === 0 ? 'hoy' : dias <= margen ? 'pronto' : 'ok';
  return { ultimo, proxima, dias, estado, regs };
}

// ---------- Cuentas ----------
export function resumenMes(mes, { pagos, compras, impresiones, rollos, aj }) {
  const ingresos = (pagos || []).filter((p) => mesDe(p.fecha) === mes).reduce((s, p) => s + n(p.monto), 0);
  const gastos = (compras || []).filter((c) => mesDe(c.fecha) === mes).reduce((s, c) => s + n(c.monto), 0);
  const imps = (impresiones || []).filter((i) => mesDe(i.fecha) === mes);
  const horas = imps.reduce((s, i) => s + n(i.horas), 0);
  const costoProduccion = imps.reduce((s, i) => s + (i.costo != null ? n(i.costo) : costoImpresion(i, rollos, aj).total), 0);
  const gramos = imps.reduce((s, i) => s + gramosDeImpresion(i), 0);
  const fallas = imps.filter((i) => i.resultado === 'falla').length;
  return {
    mes, ingresos: r2(ingresos), gastos: r2(gastos), ganancia: r2(ingresos - gastos),
    horas: r2(horas), costoProduccion: r2(costoProduccion), gramos: r2(gramos),
    impresiones: imps.length, fallas,
    margenProduccion: r2(ingresos - costoProduccion),
  };
}

// Cuánto deja cada hora de máquina y hasta dónde llega el mes con una sola A1
export function techo(resumen, aj, meta) {
  const horasMes = n(aj.horas_maquina_mes) || 300;
  const necesitaPorHora = meta / horasMes;
  if (resumen.horas < 5 || resumen.ingresos <= 0) {
    return { conDatos: false, necesitaPorHora: r2(necesitaPorHora), horasMes };
  }
  const porHora = resumen.margenProduccion / resumen.horas;
  return {
    conDatos: true, porHora: r2(porHora), techo: r2(porHora * horasMes),
    necesitaPorHora: r2(necesitaPorHora), horasMes,
    horasParaMeta: porHora > 0 ? Math.ceil(meta / porHora) : null,
  };
}

export function porProducto({ pedidos, pagos, impresiones, rollos, aj }, mes = null) {
  const prod = {};
  const nombre = (x) => (x && String(x).trim()) || 'Sin producto';
  const pedidoPorId = Object.fromEntries((pedidos || []).map((p) => [p.id, p]));
  for (const p of pagos || []) {
    if (mes && mesDe(p.fecha) !== mes) continue;
    const k = nombre(pedidoPorId[p.pedido_id]?.producto);
    prod[k] = prod[k] || { producto: k, ingresos: 0, costo: 0, horas: 0, piezas: 0 };
    prod[k].ingresos += n(p.monto);
  }
  for (const i of impresiones || []) {
    if (mes && mesDe(i.fecha) !== mes) continue;
    const k = nombre(i.producto || pedidoPorId[i.pedido_id]?.producto);
    prod[k] = prod[k] || { producto: k, ingresos: 0, costo: 0, horas: 0, piezas: 0 };
    prod[k].costo += i.costo != null ? n(i.costo) : costoImpresion(i, rollos, aj).total;
    prod[k].horas += n(i.horas);
    if (i.resultado !== 'falla') prod[k].piezas += 1;
  }
  return Object.values(prod).map((x) => ({
    ...x, ingresos: r2(x.ingresos), costo: r2(x.costo), horas: r2(x.horas),
    ganancia: r2(x.ingresos - x.costo),
    porHora: x.horas > 0 ? r2((x.ingresos - x.costo) / x.horas) : null,
  })).sort((a, b) => b.ganancia - a.ganancia);
}

export function mesesConDatos({ pagos, compras, impresiones }) {
  const s = new Set();
  for (const x of [...(pagos || []), ...(compras || []), ...(impresiones || [])]) if (x.fecha) s.add(mesDe(x.fecha));
  s.add(mesDe(hoyISO()));
  return [...s].sort().reverse();
}
