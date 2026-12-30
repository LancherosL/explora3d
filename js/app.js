// Explora3D — app del taller y el negocio
import * as C from './calc.js';
import { crearStore } from './store.js';
import { crearXlsx } from './xlsx.js';
import {
  esc, plata, plata0, num, gramos, horas as fmtHoras, fecha, nombreMes, cuandoRelativo, $, $$, aviso,
  abrirHoja, cerrarHoja, confirmar, leerForm, campo, input, inputNum, select, area, comprimirFoto, descargar,
} from './ui.js';

export const VERSION = '1.0.0';
const { n, r2, hoyISO, mesDe } = C;

// ---------------- Datos de arranque para el modo de prueba ----------------
const TAREAS_PLAN = [
  ['semanal', 'Revisión semanal (5 min)', 'Limpia los dos ventiladores del cabezal con pinzas y paño seco.\nVacía y limpia la zona de purga si hay acumulación.\nMira los tubos PTFE del AMS Lite: sin dobleces, sin desgaste y bien encajados.\nAspira las migas de plástico alrededor de la impresora, sin meter la aspiradora en el cabezal.', 'semanas', 1, '2026-12-27', 1],
  ['mensual', 'Revisión mensual (20 a 30 min)', 'Limpia el riel X con pinzas y paño sin pelusa, pon una capa fina de ACEITE y mueve el cabezal de lado a lado.\nHaz lo mismo en los rieles Y, a ambos lados, y mueve la cama hacia adelante y atrás.\nCon la boquilla fría, quita la funda de silicona, limpia el hotend y el conjunto calefactor con paño sin pelusa y alcohol. Vuelve a poner la funda.\nRevisa cables, correas a la vista, funda de silicona y limpiador de boquilla. Las correas solo se tensan cuando la impresora avise por HMS.', 'meses', 1, '2026-12-03', 2],
  ['trimestral', 'Grasa en tornillos Z y aceite en poleas', 'Pon GRASA en la zona de trabajo de los dos tornillos Z y sube y baja el eje X a mano para repartirla.\nUna gota de ACEITE en las poleas X e Y.', 'meses', 3, '2026-12-13', 3],
  ['rollos', 'Revisar la cuchilla cortadora de filamento', 'Cada 3 rollos de PLA/PETG.', 'rollos', 3, '2026-12-13', 4],
  ['rollos', 'Limpiar boquilla y engranaje del extrusor', 'Cada 5 rollos.', 'rollos', 5, '2026-12-13', 5],
  ['rollos', 'Cambiar tubos PTFE si muestran desgaste', 'Cada 6 rollos.', 'rollos', 6, '2026-12-13', 6],
];
const semilla = () => ({
  sesion: null, miembros: [], invitados: [],
  ajustes: [{ clave: 'negocio', valor: JSON.parse(JSON.stringify(C.AJUSTES_DEFECTO)) }],
  clientes: [], rollos: [], pedidos: [], pagos: [], impresiones: [], compras: [], diario: [], cotizaciones: [], mant_registros: [],
  mant_tareas: TAREAS_PLAN.map(([grupo, nombre, detalle, unidad, cada, desde, orden], i) => ({
    id: 'tarea-' + (i + 1), grupo, nombre, detalle, unidad, cada, desde, orden, activa: true,
  })),
});

// ---------------- Estado ----------------
let store;
const S = { yo: null, usuario: null };
const aj = () => C.conDefectos(S.ajustes?.find((a) => a.clave === 'negocio')?.valor);
const ctx = () => ({ aj: aj(), rollos: S.rollos, compras: S.compras, pagos: S.pagos, impresiones: S.impresiones, pedidos: S.pedidos });

const ESTADOS = [
  ['cotizado', 'Cotizado'], ['imprimiendo', 'Imprimiendo'], ['listo', 'Listo'],
  ['entregado', 'Entregado'], ['pagado', 'Pagado'], ['cancelado', 'Cancelado'],
];
const nombreEstado = Object.fromEntries(ESTADOS);
const CATEGORIAS = [['filamento', 'Filamento'], ['nfc', 'Chips NFC'], ['platos', 'Platos de acero'], ['repuestos', 'Repuestos'], ['empaque', 'Empaque'], ['herramientas', 'Herramientas'], ['otro', 'Otro']];
const nombreCat = Object.fromEntries(CATEGORIAS);
const TIPOS_DIARIO = [['nota', 'Nota'], ['falla', 'Falla'], ['ajuste', 'Ajuste'], ['aprendizaje', 'Aprendizaje'], ['idea', 'Idea']];
const nombreTipo = Object.fromEntries(TIPOS_DIARIO);
const MATERIALES = [['PLA', 'PLA'], ['PETG', 'PETG'], ['otro', 'Otro']];
const RESULTADOS = [['bien', 'Salió bien'], ['a_medias', 'A medias'], ['falla', 'Falló']];

const nombreDe = (uid) => S.miembros?.find((m) => m.user_id === uid)?.nombre || '';
const cliente = (id) => S.clientes.find((c) => c.id === id);
const pedido = (id) => S.pedidos.find((p) => p.id === id);
const rollo = (id) => S.rollos.find((r) => r.id === id);
const diaDe = (ts) => (ts ? hoyISO(new Date(ts)) : '');
const nombreRollo = (r) => r ? [r.material, r.color, r.marca].filter(Boolean).join(' · ') : 'Rollo borrado';
const productos = () => [...new Set([...S.pedidos.map((p) => p.producto), ...S.impresiones.map((i) => i.producto)].filter(Boolean))].sort();

// ---------------- Íconos ----------------
const ICO = {
  inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cotizar: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h6"/>',
  pedidos: '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
  impresiones: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 17v4h10v-4"/>',
  mas: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
};
const ico = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;

// ---------------- Arranque ----------------
async function iniciar() {
  try {
    store = crearStore(semilla);
  } catch (e) {
    $('#app').innerHTML = `<div class="pantalla-centro"><p>${esc(e.message)}</p></div>`;
    return;
  }
  if (store.modo === 'prueba') document.body.classList.add('modo-prueba');
  S.usuario = await store.usuario();
  if (!S.usuario) return pantallaEntrar();
  await cargar();
  window.addEventListener('hashchange', pintar);
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && S.usuario && !document.body.classList.contains('con-hoja')) {
      try { await cargar(false); pintar(); } catch { /* sin conexión: se queda con lo que tiene */ }
    }
  });
  pintar();
}

async function cargar(mostrar = true) {
  if (mostrar) $('#app').innerHTML = '<div class="pantalla-centro"><div class="cargando"></div></div>';
  const d = await store.cargarTodo();
  Object.assign(S, d);
  S.yo = S.miembros.find((m) => m.user_id === S.usuario.id) || null;
}

// ---------------- Entrar / crear cuenta ----------------
function pantallaEntrar(modo = 'entrar', msg = '') {
  const crear = modo === 'crear';
  $('#app').innerHTML = `
  <div class="entrar">
    <div class="marca-grande"><span class="logo">E3D</span><h1>Explora3D</h1><p>Taller y negocio</p></div>
    <div class="pestanas"><button data-m="entrar" class="${crear ? '' : 'activa'}">Entrar</button><button data-m="crear" class="${crear ? 'activa' : ''}">Crear cuenta</button></div>
    <form id="f-entrar" class="tarjeta">
      ${crear ? campo('Tu nombre', input('nombre', '', 'required autocomplete="given-name"')) : ''}
      ${campo('Correo', input('email', '', 'type="email" required autocomplete="email"'))}
      ${campo('Contraseña', input('clave', '', `type="password" required minlength="8" autocomplete="${crear ? 'new-password' : 'current-password'}"`), crear ? 'Mínimo 8 caracteres.' : '')}
      ${msg ? `<p class="error">${esc(msg)}</p>` : ''}
      <button class="btn primario ancho" type="submit">${crear ? 'Crear mi cuenta' : 'Entrar'}</button>
      ${crear ? '<p class="nota">Solo pueden crear cuenta los correos invitados desde Ajustes. La primera cuenta queda como dueña.</p>' : ''}
    </form>
    ${store.modo === 'prueba' ? '<p class="nota centro">Modo prueba: los datos se guardan solo en este navegador.</p>' : ''}
  </div>`;
  $$('.pestanas button').forEach((b) => b.onclick = () => pantallaEntrar(b.dataset.m));
  $('#f-entrar').onsubmit = async (e) => {
    e.preventDefault();
    const f = leerForm(e.target);
    const btn = $('button[type=submit]', e.target); btn.disabled = true; btn.textContent = 'Un momento…';
    try {
      S.usuario = crear ? await store.crearCuenta(f.nombre, f.email, f.clave) : await store.entrar(f.email, f.clave);
      await cargar();
      if (!S.yo) {
        $('#app').innerHTML = '<div class="pantalla-centro"><p>Tu cuenta existe, pero todavía no tiene acceso a los datos del negocio.</p><button class="btn" id="b-salir">Salir</button></div>';
        $('#b-salir').onclick = async () => { await store.salir(); location.reload(); };
        return;
      }
      window.addEventListener('hashchange', pintar);
      pintar();
    } catch (err) {
      pantallaEntrar(modo, err.message);
    }
  };
}

// ---------------- Marco y navegación ----------------
const RUTAS = {
  inicio: vistaInicio, cotizar: vistaCotizar, pedidos: vistaPedidos, impresiones: vistaImpresiones, mas: vistaMas,
  rollos: vistaRollos, compras: vistaCompras, mantenimiento: vistaMantenimiento, diario: vistaDiario,
  cuentas: vistaCuentas, clientes: vistaClientes, ajustes: vistaAjustes,
};
const TAB_DE = { rollos: 'mas', compras: 'mas', mantenimiento: 'mas', diario: 'mas', cuentas: 'mas', clientes: 'mas', ajustes: 'mas' };

function ruta() { const r = location.hash.replace('#', '').split('?')[0]; return RUTAS[r] ? r : 'inicio'; }

function pintar() {
  const r = ruta();
  const tab = TAB_DE[r] || r;
  const nav = [['inicio', 'Inicio'], ['cotizar', 'Cotizar'], ['pedidos', 'Pedidos'], ['impresiones', 'Impresiones'], ['mas', 'Más']];
  if (!$('#vista')) {
    $('#app').innerHTML = `<main id="vista"></main><nav class="barra" aria-label="Secciones"></nav>`;
  }
  $('.barra').innerHTML = nav.map(([k, t]) => `<a href="#${k}" class="${tab === k ? 'activa' : ''}" ${tab === k ? 'aria-current="page"' : ''}>${ico(k)}<span>${t}</span></a>`).join('');
  const v = $('#vista');
  const y = r === v.dataset.ruta ? window.scrollY : 0;
  v.dataset.ruta = r;
  RUTAS[r](v);
  window.scrollTo(0, y);
  hidratarFotos(v);
}

const cabecera = (titulo, derecha = '', sub = '') => `<header class="cab"><div><h1>${esc(titulo)}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div><div class="cab-der">${derecha}</div></header>`;
const vacio = (texto) => `<div class="vacio">${esc(texto)}</div>`;

async function hidratarFotos(raiz) {
  const imgs = $$('img[data-foto]', raiz);
  if (!imgs.length) return;
  const urls = await store.urlsFotos([...new Set(imgs.map((i) => i.dataset.foto))]);
  for (const i of imgs) if (urls[i.dataset.foto]) i.src = urls[i.dataset.foto];
}
const miniFotos = (fotos) => (fotos || []).length
  ? `<div class="fotos">${fotos.map((f) => `<img data-foto="${esc(f)}" alt="Foto" loading="lazy">`).join('')}</div>` : '';

// Guardado genérico: actualiza el estado local y vuelve a pintar
async function guardar(tabla, id, datos) {
  const fila = id ? await store.cambiar(tabla, id, datos) : await store.crear(tabla, datos);
  const pk = { miembros: 'user_id', invitados: 'email', ajustes: 'clave' }[tabla] || 'id';
  const i = S[tabla].findIndex((x) => x[pk] === fila[pk]);
  if (i >= 0) S[tabla][i] = fila; else S[tabla].push(fila);
  return fila;
}
async function borrar(tabla, id) {
  await store.borrar(tabla, id);
  const pk = { miembros: 'user_id', invitados: 'email', ajustes: 'clave' }[tabla] || 'id';
  S[tabla] = S[tabla].filter((x) => x[pk] !== id);
}
async function guardarAjustes(cambios) {
  const nuevo = { ...(S.ajustes.find((a) => a.clave === 'negocio')?.valor || {}), ...cambios };
  const fila = await store.guardarAjuste('negocio', nuevo);
  const i = S.ajustes.findIndex((a) => a.clave === 'negocio');
  if (i >= 0) S.ajustes[i] = fila; else S.ajustes.push(fila);
}

// Envoltura para botones de guardar: evita doble toque y muestra errores
async function conBoton(btn, fn) {
  if (btn.disabled) return;
  const t = btn.textContent; btn.disabled = true; btn.textContent = 'Guardando…';
  try { await fn(); } catch (e) { console.error(e); aviso(e.message || 'No se pudo guardar.', 'error'); btn.disabled = false; btn.textContent = t; }
}

async function subirFotosDe(inputEl, carpeta) {
  const rutas = [];
  for (const f of inputEl?.files || []) {
    const blob = await comprimirFoto(f);
    rutas.push(await store.subirFoto(blob, carpeta));
  }
  return rutas;
}
const campoFotos = (name = 'fotos', etq = 'Fotos') => campo(etq, `<input type="file" name="${name}" accept="image/*" multiple class="archivo">`);

// ================= INICIO =================
function avisosHoy() {
  const a = aj();
  const hoy = hoyISO();
  const lista = [];
  const gt = C.gramosTotales(S.impresiones, a);
  for (const t of S.mant_tareas.filter((x) => x.activa).sort((x, y) => x.orden - y.orden)) {
    const e = C.estadoTarea(t, S.mant_registros, gt, hoy);
    if (e.estado === 'ok') continue;
    let txt;
    if (t.unidad === 'rollos') txt = e.estado === 'vencida' ? `Ya toca: ${t.nombre}` : `En ${gramos(e.faltanGramos)} toca: ${t.nombre}`;
    else txt = e.estado === 'vencida' ? `${t.nombre}: tocaba ${fecha(e.proxima)}` : e.estado === 'hoy' ? `${t.nombre}: toca hoy` : `${t.nombre}: ${cuandoRelativo(e.proxima)} (${fecha(e.proxima)})`;
    lista.push({ tipo: e.estado === 'pronto' ? 'suave' : 'fuerte', txt, href: '#mantenimiento', etq: 'Mantenimiento' });
  }
  for (const p of S.pedidos) {
    if (['entregado', 'pagado', 'cancelado'].includes(p.estado) || !p.fecha_entrega) continue;
    const d = C.diasEntre(hoy, p.fecha_entrega);
    if (d > 3) continue;
    lista.push({ tipo: d < 0 ? 'fuerte' : 'suave', txt: `${p.titulo}: entrega ${d < 0 ? `era ${fecha(p.fecha_entrega)}` : cuandoRelativo(p.fecha_entrega)} · ${nombreEstado[p.estado]}`, href: `#pedidos?ver=${p.id}`, etq: 'Pedido' });
  }
  for (const p of S.pedidos.filter((x) => x.estado === 'entregado')) {
    const r = C.resumenPedido(p, ctx());
    if (r.saldo > 0) lista.push({ tipo: 'suave', txt: `${p.titulo}: entregado, falta cobrar ${plata(r.saldo)}`, href: `#pedidos?ver=${p.id}`, etq: 'Cobro' });
  }
  const usados = C.gramosUsadosPorRollo(S.impresiones);
  for (const r of S.rollos) {
    const e = C.estadoRollo(r, usados);
    if (e.bajo) lista.push({ tipo: 'suave', txt: `${nombreRollo(r)}: quedan ${gramos(e.restante)}`, href: '#rollos', etq: 'Rollo' });
  }
  return lista;
}

function vistaInicio(v) {
  const a = aj();
  const mes = mesDe(hoyISO());
  const meta = C.metaDelMes(a, mes);
  const res = C.resumenMes(mes, ctx());
  const te = C.techo(res, a, meta);
  const pct = meta > 0 ? Math.min(100, Math.round(res.ingresos / meta * 100)) : 0;
  const avisos = avisosHoy();
  const nombre = (S.yo?.nombre || '').split(' ')[0];
  const fuertes = avisos.filter((x) => x.tipo === 'fuerte').length;
  v.innerHTML = `
  ${cabecera(nombre ? `Hola, ${nombre}` : 'Explora3D', `<a class="btn-icono" href="#ajustes" aria-label="Ajustes">⚙︎</a>`, fecha(hoyISO()) + (store.modo === 'prueba' ? ' · modo prueba' : ''))}
  <section class="tarjeta meta">
    <div class="fila-entre"><h2>${esc(nombreMes(mes))}</h2><button class="link" data-acc="meta">Meta ${plata0(meta)}</button></div>
    <div class="cifra-grande">${plata(res.ingresos)}<small> cobrados</small></div>
    <div class="barra-prog" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
    <p class="sub">${pct}% de la meta · faltan ${plata0(Math.max(0, meta - res.ingresos))}</p>
    <div class="trio">
      <div><span>Gastos</span><b>${plata0(res.gastos)}</b></div>
      <div><span>Ganancia</span><b class="${res.ganancia < 0 ? 'neg' : ''}">${plata0(res.ganancia)}</b></div>
      <div><span>Máquina de ${num(te.horasMes)} h</span><b>${num(res.horas)} h</b></div>
    </div>
    <p class="techo">${te.conDatos
    ? `Este mes cada hora de máquina les deja ${plata(te.porHora)}. A ese ritmo, una A1 llega como mucho a ${plata0(te.techo)} al mes${te.horasParaMeta ? `, y la meta pide unas ${te.horasParaMeta} h de impresión` : ''}.`
    : `Para la meta, cada hora de máquina tiene que dejar unos ${plata(te.necesitaPorHora)}. Con más impresiones y cobros, aquí verán cuánto deja de verdad.`}</p>
  </section>
  <section class="tarjeta">
    <div class="fila-entre"><h2>Lo que toca</h2>${fuertes ? `<span class="badge fuerte">${fuertes} urgente${fuertes > 1 ? 's' : ''}</span>` : ''}</div>
    ${avisos.length ? `<ul class="avisos">${avisos.map((x) => `<li class="${x.tipo}"><a href="${x.href}"><span class="etq-mini">${esc(x.etq)}</span>${esc(x.txt)}</a></li>`).join('')}</ul>` : '<p class="sub">Nada pendiente por ahora.</p>'}
  </section>
  <section class="accesos">
    <button class="acceso" data-acc="imp">＋ Impresión</button>
    <a class="acceso" href="#cotizar">＋ Cotizar</a>
    <button class="acceso" data-acc="pedido">＋ Pedido</button>
    <button class="acceso" data-acc="compra">＋ Compra</button>
    <button class="acceso" data-acc="nota">＋ Diario</button>
    <a class="acceso" href="#cuentas">Cuentas</a>
  </section>`;
  v.onclick = (e) => {
    const b = e.target.closest('[data-acc]'); if (!b) return;
    ({ imp: () => formImpresion(), pedido: () => formPedido(), compra: () => formCompra(), nota: () => formDiario(), meta: () => formMeta(mes) })[b.dataset.acc]?.();
  };
}

function formMeta(mes) {
  const a = aj();
  abrirHoja(`Meta de ${nombreMes(mes)}`, `<form id="f">
    ${campo('Meta de ingresos del mes (CAD)', inputNum('meta', C.metaDelMes(a, mes)))}
    ${campo('Meta para los meses siguientes', inputNum('meta_defecto', a.meta_defecto), 'Se usa en los meses que no tengan meta propia.')}
    <button class="btn primario ancho">Guardar</button></form>`, {
    alAbrir: (h) => {
      $('#f', h).onsubmit = (e) => {
        e.preventDefault();
        conBoton($('button', e.target), async () => {
          const f = leerForm(e.target);
          await guardarAjustes({ metas: { ...a.metas, [mes]: n(f.meta) }, meta_defecto: n(f.meta_defecto) });
          cerrarHoja(); pintar(); aviso('Meta guardada');
        });
      };
    },
  });
}

// ================= COTIZAR =================
let borradorCot = null;
function vistaCotizar(v) {
  const a = aj();
  const tf = C.tasaFalla(S.impresiones, a);
  const d = borradorCot || { material: 'PLA', piezas: 1, nfc: 0, platos: 0, empaque: 1, min_trabajo: 15 };
  const ckg = C.costoKgMaterial(d.material || 'PLA', S.rollos, a);
  v.innerHTML = `
  ${cabecera('Cotizar', '', 'Pega los gramos y el tiempo que te da Bambu Studio')}
  <form id="f-cot" class="tarjeta" autocomplete="off">
    <div class="dos">${campo('¿Qué es?', input('nombre', d.nombre, 'placeholder="Ej. Comedero con nombre"'))}${campo('Cliente', input('cliente', d.cliente, 'placeholder="Opcional" list="dl-clientes"'))}</div>
    <datalist id="dl-clientes">${S.clientes.map((c) => `<option value="${esc(c.nombre)}">`).join('')}</datalist>
    <div class="tres">
      ${campo('Gramos', inputNum('gramos', d.gramos, 'placeholder="0"'))}
      ${campo('Horas', inputNum('h', d.h, 'placeholder="0"'))}
      ${campo('Minutos', inputNum('m', d.m, 'placeholder="0"'))}
    </div>
    <div class="tres">
      ${campo('Material', select('material', MATERIALES, d.material))}
      ${campo('Piezas', inputNum('piezas', d.piezas))}
      ${campo('$ por kg', inputNum('costo_kg', d.costo_kg, `placeholder="${num(ckg)}"`))}
    </div>
    <details class="mas-campos" ${d.nfc || d.platos || n(d.otros) || n(d.horas_diseno) ? 'open' : ''}>
      <summary>Extras, tiempo y diseño</summary>
      <p class="nota">Extras por pieza:</p>
      <div class="tres">
        ${campo('Chips NFC', inputNum('nfc', d.nfc))}
        ${campo('Platos', inputNum('platos', d.platos))}
        ${campo('Empaques', inputNum('empaque', d.empaque))}
      </div>
      <div class="tres">
        ${campo('Otros $ (total)', inputNum('otros', d.otros, 'placeholder="0"'))}
        ${campo('Min. de ustedes', inputNum('min_trabajo', d.min_trabajo), 'Preparar y terminar')}
        ${campo('Horas diseño', inputNum('horas_diseno', d.horas_diseno, 'placeholder="0"'), 'Si es a medida')}
      </div>
    </details>
  </form>
  <section id="res-cot"></section>
  <p class="nota centro">Colchón por fallas: ${Math.round(tf.tasa * 100)}% ${tf.fuente === 'real' ? `(real, de ${tf.cuantas} impresiones)` : '(de ajustes; con 10 impresiones registradas pasa a usar el real)'} · Luz a ${plata(C.precioKwh(a))}/kWh · <a href="#ajustes">Cambiar tarifas</a></p>
  <section class="tarjeta">
    <h2>Cotizaciones guardadas</h2>
    ${S.cotizaciones.length ? `<ul class="lista">${[...S.cotizaciones].sort((x, y) => String(y.created_at).localeCompare(String(x.created_at))).slice(0, 30).map((q) => `
      <li><button class="fila" data-cot="${q.id}">
        <div><b>${esc(q.nombre)}</b><small>${q.cliente ? esc(q.cliente) + ' · ' : ''}${fecha(diaDe(q.created_at))}${q.created_by ? ' · ' + esc(nombreDe(q.created_by)) : ''}</small></div>
        <div class="der"><b>${plata(q.precio_elegido ?? q.resultado?.precios?.sugerido)}</b>${q.pedido_id ? '<small class="ok">Ya es pedido</small>' : ''}</div>
      </button></li>`).join('')}</ul>` : '<p class="sub">Todavía no hay cotizaciones.</p>'}
  </section>`;
  const f = $('#f-cot', v);
  const recalcular = () => {
    const x = leerForm(f);
    borradorCot = x;
    const datos = { ...x, horas: n(x.h) + n(x.m) / 60 };
    const q = C.cotizar(datos, { ...ctx(), tasaFalla: tf.tasa });
    const meta = C.metaDelMes(a, mesDe(hoyISO()));
    const necesita = meta / (n(a.horas_maquina_mes) || 300);
    $('[name=costo_kg]', f).placeholder = num(C.costoKgMaterial(x.material, S.rollos, a));
    const sinDatos = !n(x.gramos) && !n(datos.horas);
    $('#res-cot', v).innerHTML = sinDatos ? '' : `
      <div class="precios">
        ${['minimo', 'sugerido', 'premium'].map((k) => `
        <label class="precio ${k}">
          <input type="radio" name="elegido" value="${k}" ${k === 'sugerido' ? 'checked' : ''}>
          <span class="tit">${{ minimo: 'Mínimo', sugerido: 'Sugerido', premium: 'Premium' }[k]}</span>
          <b>${plata(q.precios[k])}</b>
          ${q.piezas > 1 ? `<small>${plata(q.por_pieza[k])} c/u</small>` : ''}
          ${q.por_hora_maquina[k] !== null ? `<small class="${q.por_hora_maquina[k] < necesita ? 'neg' : 'ok'}">${plata(q.por_hora_maquina[k])}/h máquina</small>` : ''}
        </label>`).join('')}
      </div>
      <p class="nota">${q.ajusto_minimo ? `El costo real es ${plata(q.costo)}, pero el pedido mínimo es ${plata0(a.pedido_minimo)}. ` : `Costo total ${plata(q.costo)}: el mínimo cubre eso y nada más. `}Para la meta, cada hora de máquina debería dejar ${plata(necesita)}.</p>
      <details class="desglose"><summary>Ver de dónde sale</summary>
        <table>
          <tr><td>Filamento (${num(n(x.gramos))} g + ${num(a.purga_pct)}% purga a ${plata(q.costo_kg)}/kg)</td><td>${plata(q.partes.filamento)}</td></tr>
          <tr><td>Luz (${fmtHoras(datos.horas)} a ${C.wattsDe(a, q.material)} W)</td><td>${plata(q.partes.luz)}</td></tr>
          <tr><td>Desgaste de la máquina</td><td>${plata(q.partes.desgaste)}</td></tr>
          <tr><td>Extras</td><td>${plata(q.partes.extras)}</td></tr>
          <tr><td>Tiempo de ustedes (${num(n(x.min_trabajo))} min)</td><td>${plata(q.partes.trabajo)}</td></tr>
          <tr><td>Diseño</td><td>${plata(q.partes.diseno)}</td></tr>
          <tr><td>Colchón por fallas (${Math.round(q.tasa_falla * 100)}%)</td><td>${plata(q.partes.colchon)}</td></tr>
          <tr class="total"><td>Costo total</td><td>${plata(q.costo)}</td></tr>
        </table>
      </details>
      <div class="fila-botones">
        <button class="btn" data-acc="guardar-cot">Guardar cotización</button>
        <button class="btn primario" data-acc="a-pedido">Volverla pedido</button>
      </div>
      <button class="link centro bloque" data-acc="limpiar">Empezar otra</button>`;
    v._q = { datos, q, x };
  };
  f.oninput = recalcular;
  recalcular();
  v.onclick = async (e) => {
    const cotBtn = e.target.closest('[data-cot]');
    if (cotBtn) return verCotizacion(cotBtn.dataset.cot);
    const b = e.target.closest('[data-acc]'); if (!b) return;
    const { datos, q, x } = v._q || {};
    if (b.dataset.acc === 'limpiar') { borradorCot = null; return pintar(); }
    const elegido = $('input[name=elegido]:checked', v)?.value || 'sugerido';
    if (!x?.nombre?.trim()) { aviso('Ponle nombre a la cotización: ¿qué es?', 'error'); $('[name=nombre]', f).focus(); return; }
    if (b.dataset.acc === 'guardar-cot' || b.dataset.acc === 'a-pedido') {
      conBoton(b, async () => {
        const cot = await guardar('cotizaciones', null, {
          nombre: x.nombre.trim(), cliente: x.cliente?.trim() || null, datos, resultado: q, precio_elegido: q.precios[elegido],
        });
        if (b.dataset.acc === 'a-pedido') {
          await cotizacionAPedido(cot);
        } else { aviso('Cotización guardada'); borradorCot = null; pintar(); }
      });
    }
  };
}

async function buscarOCrearCliente(nombre) {
  const nm = (nombre || '').trim();
  if (!nm) return null;
  const c = S.clientes.find((x) => x.nombre.toLowerCase() === nm.toLowerCase());
  if (c) return c.id;
  return (await guardar('clientes', null, { nombre: nm })).id;
}

async function cotizacionAPedido(cot) {
  const q = cot.resultado;
  const cliente_id = await buscarOCrearCliente(cot.cliente);
  const p = await guardar('pedidos', null, {
    titulo: cot.nombre, cliente_id, cantidad: q.piezas || 1, estado: 'cotizado',
    precio: n(cot.precio_elegido), costo_estimado: n(q.costo), cotizacion: q, producto: null,
  });
  await guardar('cotizaciones', cot.id, { pedido_id: p.id });
  borradorCot = null;
  aviso('Listo: ya es pedido');
  location.hash = `#pedidos?ver=${p.id}`;
}

function verCotizacion(id) {
  const c = S.cotizaciones.find((x) => x.id === id); if (!c) return;
  const q = c.resultado;
  abrirHoja(c.nombre, `
    <p class="sub">${esc(c.cliente || 'Sin cliente')} · ${fecha(diaDe(c.created_at))}${c.created_by ? ' · la hizo ' + esc(nombreDe(c.created_by)) : ''}</p>
    <div class="trio"><div><span>Mínimo</span><b>${plata(q.precios.minimo)}</b></div><div><span>Sugerido</span><b>${plata(q.precios.sugerido)}</b></div><div><span>Premium</span><b>${plata(q.precios.premium)}</b></div></div>
    <p>Precio elegido: <b>${plata(c.precio_elegido)}</b> · costo ${plata(q.costo)} · ${num(n(c.datos?.gramos))} g · ${fmtHoras(c.datos?.horas)}</p>
    <div class="fila-botones">
      <button class="btn" data-a="cargar">Ajustarla</button>
      ${c.pedido_id ? `<a class="btn primario" href="#pedidos?ver=${c.pedido_id}" data-cerrar>Ver pedido</a>` : '<button class="btn primario" data-a="pedido">Volverla pedido</button>'}
    </div>
    <button class="link peligro bloque" data-a="borrar">Borrar cotización</button>`, {
    alAbrir: (h) => h.onclick = async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'cargar') { borradorCot = { ...c.datos, nombre: c.nombre, cliente: c.cliente }; cerrarHoja(); pintar(); window.scrollTo(0, 0); }
      if (a === 'pedido') conBoton(e.target, async () => { cerrarHoja(); await cotizacionAPedido(c); });
      if (a === 'borrar' && await confirmar('¿Borrar esta cotización?', { si: 'Borrar', peligro: true })) {
        await borrar('cotizaciones', c.id); cerrarHoja(); pintar();
      }
    },
  });
}

// ================= PEDIDOS =================
let filtroPedidos = 'activos';
function vistaPedidos(v) {
  const filtros = [['activos', 'Activos'], ['pagado', 'Pagados'], ['cancelado', 'Cancelados'], ['todos', 'Todos']];
  const lista = S.pedidos.filter((p) => filtroPedidos === 'todos' ? true
    : filtroPedidos === 'activos' ? !['pagado', 'cancelado'].includes(p.estado) : p.estado === filtroPedidos)
    .sort((a, b) => String(a.fecha_entrega || '9999').localeCompare(String(b.fecha_entrega || '9999')) || String(b.created_at).localeCompare(String(a.created_at)));
  const c = ctx();
  v.innerHTML = `
  ${cabecera('Pedidos', '<button class="btn primario chico" data-acc="nuevo">＋ Pedido</button>')}
  <div class="chips">${filtros.map(([k, t]) => `<button class="chip ${filtroPedidos === k ? 'activa' : ''}" data-f="${k}">${t}</button>`).join('')}<a class="chip" href="#clientes">Clientes</a></div>
  ${lista.length ? `<ul class="tarjetas">${lista.map((p) => {
    const r = C.resumenPedido(p, c);
    const cl = cliente(p.cliente_id);
    return `<li><button class="tarjeta pedido" data-ver="${p.id}">
      <div class="fila-entre"><b>${esc(p.titulo)}</b><span class="estado e-${p.estado}">${nombreEstado[p.estado]}</span></div>
      <small>${esc(cl?.nombre || 'Sin cliente')}${p.fecha_entrega ? ` · entrega ${fecha(p.fecha_entrega)}` : ''}${p.cantidad > 1 ? ` · ${p.cantidad} piezas` : ''}</small>
      <div class="fila-entre num"><span>${plata(p.precio)}</span><span>${r.saldo > 0 && p.estado !== 'cotizado' ? `debe ${plata(r.saldo)}` : ''}</span><span class="${r.ganancia < 0 ? 'neg' : 'ok'}">gana ${plata(r.ganancia)}${r.real ? '' : '*'}</span></div>
    </button></li>`;
  }).join('')}</ul><p class="nota">* ganancia estimada con la cotización; pasa a real cuando le registren impresiones.</p>` : vacio('No hay pedidos aquí.')}`;
  v.onclick = (e) => {
    const f = e.target.closest('[data-f]'); if (f) { filtroPedidos = f.dataset.f; return pintar(); }
    const ver = e.target.closest('[data-ver]'); if (ver) return verPedido(ver.dataset.ver);
    if (e.target.closest('[data-acc=nuevo]')) formPedido();
  };
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  if (q.get('ver')) { history.replaceState(null, '', '#pedidos'); verPedido(q.get('ver')); }
}

function formPedido(p = null) {
  const cl = p ? cliente(p.cliente_id) : null;
  abrirHoja(p ? 'Editar pedido' : 'Nuevo pedido', `<form id="f">
    ${campo('¿Qué es?', input('titulo', p?.titulo, 'required'))}
    <div class="dos">${campo('Cliente', input('cliente', cl?.nombre, 'list="dl-cl" placeholder="Nombre"'))}${campo('Producto', input('producto', p?.producto, 'list="dl-prod" placeholder="Ej. Comedero"'), 'Para ver qué producto deja más')}</div>
    <datalist id="dl-cl">${S.clientes.map((c) => `<option value="${esc(c.nombre)}">`).join('')}</datalist>
    <datalist id="dl-prod">${productos().map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
    <div class="tres">${campo('Precio total', inputNum('precio', p?.precio, 'required'))}${campo('Piezas', inputNum('cantidad', p?.cantidad ?? 1))}${campo('Entrega', input('fecha_entrega', p?.fecha_entrega, 'type="date"'))}</div>
    ${campo('Estado', select('estado', ESTADOS, p?.estado || 'cotizado'))}
    ${campo('Detalles', area('descripcion', p?.descripcion, 'placeholder="Colores, nombre a grabar, medidas…"'))}
    ${p ? '' : campo('Costo estimado (opcional)', inputNum('costo_estimado', '', 'placeholder="Si no viene del cotizador"'))}
    <button class="btn primario ancho">Guardar</button>
  </form>`, {
    alAbrir: (h) => $('#f', h).onsubmit = (e) => {
      e.preventDefault();
      conBoton($('button.primario', e.target), async () => {
        const f = leerForm(e.target);
        const datos = {
          titulo: f.titulo.trim(), cliente_id: await buscarOCrearCliente(f.cliente), producto: f.producto.trim() || null,
          precio: r2(f.precio), cantidad: Math.max(1, Math.round(n(f.cantidad) || 1)), fecha_entrega: f.fecha_entrega || null,
          estado: f.estado, descripcion: f.descripcion.trim() || null,
        };
        if (!p && f.costo_estimado) datos.costo_estimado = r2(f.costo_estimado);
        const g = await guardar('pedidos', p?.id, datos);
        cerrarHoja(); pintar(); verPedido(g.id);
      });
    },
  });
}

function verPedido(id) {
  const p = pedido(id); if (!p) return;
  const c = ctx();
  const r = C.resumenPedido(p, c);
  const cl = cliente(p.cliente_id);
  const pagos = S.pagos.filter((x) => x.pedido_id === p.id).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  const imps = S.impresiones.filter((i) => i.pedido_id === p.id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const orden = ['cotizado', 'imprimiendo', 'listo', 'entregado', 'pagado'];
  const sig = orden[orden.indexOf(p.estado) + 1];
  abrirHoja(p.titulo, `
    <p class="sub">${esc(cl?.nombre || 'Sin cliente')}${cl?.contacto ? ' · ' + esc(cl.contacto) : ''}${p.producto ? ' · ' + esc(p.producto) : ''}</p>
    <div class="pasos">${orden.map((k) => `<button class="paso ${k === p.estado ? 'activa' : ''} ${orden.indexOf(k) < orden.indexOf(p.estado) ? 'hecho' : ''}" data-estado="${k}">${nombreEstado[k]}</button>`).join('')}</div>
    ${p.estado === 'cancelado' ? '<p class="error">Pedido cancelado.</p>' : ''}
    <div class="trio">
      <div><span>Precio</span><b>${plata(p.precio)}</b></div>
      <div><span>Pagado</span><b>${plata(r.pagado)}</b></div>
      <div><span>${r.real ? 'Ganancia real' : 'Ganancia est.'}</span><b class="${r.ganancia < 0 ? 'neg' : 'ok'}">${plata(r.ganancia)}</b></div>
    </div>
    <p class="nota">${r.real ? `Costo real: ${plata(r.costo)} (${r.impresiones} impresión${r.impresiones > 1 ? 'es' : ''}, fallas incluidas${n(p.cotizacion?.partes?.extras) ? ', más extras' : ''}).` : `Costo estimado: ${plata(r.costo)}. Registra las impresiones para ver la ganancia real.`}${p.fecha_entrega ? ` Entrega: ${fecha(p.fecha_entrega)} (${cuandoRelativo(p.fecha_entrega)}).` : ''}</p>
    ${p.descripcion ? `<p class="caja-texto">${esc(p.descripcion)}</p>` : ''}
    ${sig && p.estado !== 'cancelado' ? `<button class="btn primario ancho" data-estado="${sig}">Pasar a ${nombreEstado[sig].toLowerCase()}</button>` : ''}
    <h3>Pagos</h3>
    ${pagos.length ? `<ul class="lista">${pagos.map((x) => `<li class="fila"><div><b>${plata(x.monto)}</b><small>${fecha(x.fecha)}${x.metodo ? ' · ' + esc(x.metodo) : ''}</small></div><button class="link peligro" data-borrar-pago="${x.id}">Quitar</button></li>`).join('')}</ul>` : '<p class="sub">Sin pagos todavía.</p>'}
    <button class="btn ancho" data-a="pago">＋ Registrar pago${r.saldo > 0 ? ` (falta ${plata(r.saldo)})` : ''}</button>
    <h3>Impresiones</h3>
    ${imps.length ? `<ul class="lista">${imps.map((i) => `<li class="fila"><div><b>${esc(i.pieza)}</b><small>${fecha(i.fecha)} · ${gramos(C.gramosDeImpresion(i))} · ${fmtHoras(i.horas)}</small></div><span class="res r-${i.resultado}">${{ bien: 'Bien', a_medias: 'A medias', falla: 'Falla' }[i.resultado]}</span></li>`).join('')}</ul>` : ''}
    <button class="btn ancho" data-a="imp">＋ Registrar impresión de este pedido</button>
    <div class="fila-botones separada">
      <button class="btn" data-a="editar">Editar</button>
      ${p.estado !== 'cancelado' ? '<button class="btn" data-a="cancelar">Cancelar pedido</button>' : '<button class="btn" data-estado="cotizado">Reabrir</button>'}
    </div>
    <button class="link peligro bloque" data-a="borrar">Borrar pedido</button>`, {
    alAbrir: (h) => h.onclick = async (e) => {
      const est = e.target.closest('[data-estado]')?.dataset.estado;
      if (est) return cambiarEstado(p, est);
      const bp = e.target.closest('[data-borrar-pago]')?.dataset.borrarPago;
      if (bp && await confirmar('¿Quitar este pago?', { si: 'Quitar', peligro: true })) { await borrar('pagos', bp); pintar(); return verPedido(p.id); }
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'pago') formPago(p);
      if (a === 'imp') formImpresion(null, { pedido_id: p.id, pieza: p.titulo, producto: p.producto });
      if (a === 'editar') formPedido(p);
      if (a === 'cancelar' && await confirmar('¿Cancelar este pedido? Queda guardado como cancelado.', { si: 'Cancelar pedido', no: 'Volver' })) {
        await guardar('pedidos', p.id, { estado: 'cancelado' }); pintar(); verPedido(p.id);
      }
      if (a === 'borrar' && await confirmar('¿Borrar el pedido y sus pagos? Las impresiones quedan, sin pedido.', { si: 'Borrar', peligro: true })) {
        await borrar('pedidos', p.id);
        S.pagos = S.pagos.filter((x) => x.pedido_id !== p.id);
        S.impresiones.forEach((i) => { if (i.pedido_id === p.id) i.pedido_id = null; });
        cerrarHoja(); pintar();
      }
    },
  });
}

async function cambiarEstado(p, estado) {
  try {
    if (estado === 'pagado') {
      const r = C.resumenPedido(p, ctx());
      if (r.saldo > 0) {
        const ok = await confirmar(`Falta registrar ${plata(r.saldo)}. ¿Lo anoto como pagado hoy?`, { si: 'Sí, anotar pago', no: 'No' });
        if (!ok) return;
        await guardar('pagos', null, { pedido_id: p.id, monto: r.saldo, fecha: hoyISO() });
      }
    }
    await guardar('pedidos', p.id, { estado });
    pintar(); verPedido(p.id);
  } catch (e) { aviso(e.message, 'error'); }
}

function formPago(p) {
  const r = C.resumenPedido(p, ctx());
  abrirHoja(`Pago · ${p.titulo}`, `<form id="f">
    <div class="dos">${campo('Monto', inputNum('monto', r.saldo > 0 ? r.saldo : '', 'required'))}${campo('Fecha', input('fecha', hoyISO(), 'type="date" required'))}</div>
    ${campo('Cómo pagó', input('metodo', '', 'list="dl-met" placeholder="Interac, efectivo…"'))}
    <datalist id="dl-met"><option value="Interac"><option value="Efectivo"><option value="Tarjeta"><option value="PayPal"></datalist>
    <button class="btn primario ancho">Guardar pago</button></form>`, {
    alAbrir: (h) => $('#f', h).onsubmit = (e) => {
      e.preventDefault();
      conBoton($('button', e.target), async () => {
        const f = leerForm(e.target);
        if (n(f.monto) <= 0) throw new Error('Pon el monto.');
        await guardar('pagos', null, { pedido_id: p.id, monto: r2(f.monto), fecha: f.fecha, metodo: f.metodo.trim() || null });
        const nuevo = C.resumenPedido(p, ctx());
        if (nuevo.saldo <= 0 && p.estado === 'entregado') await guardar('pedidos', p.id, { estado: 'pagado' });
        aviso('Pago guardado'); pintar(); verPedido(p.id);
      });
    },
  });
}

// ================= CLIENTES =================
function vistaClientes(v) {
  const lista = [...S.clientes].sort((a, b) => a.nombre.localeCompare(b.nombre));
  v.innerHTML = `${cabecera('Clientes', '<button class="btn primario chico" data-acc="nuevo">＋ Cliente</button>')}
  ${lista.length ? `<ul class="lista tarjeta">${lista.map((c) => {
    const ps = S.pedidos.filter((p) => p.cliente_id === c.id && p.estado !== 'cancelado');
    const tot = S.pagos.filter((x) => ps.some((p) => p.id === x.pedido_id)).reduce((s, x) => s + n(x.monto), 0);
    return `<li><button class="fila" data-ver="${c.id}"><div><b>${esc(c.nombre)}</b><small>${c.tipo === 'negocio' ? 'Negocio' : 'Persona'}${c.contacto ? ' · ' + esc(c.contacto) : ''}</small></div><div class="der"><b>${plata(tot)}</b><small>${ps.length} pedido${ps.length === 1 ? '' : 's'}</small></div></button></li>`;
  }).join('')}</ul>` : vacio('Los clientes se crean solos al hacer pedidos, o agrégalos aquí.')}`;
  v.onclick = (e) => {
    if (e.target.closest('[data-acc=nuevo]')) return formCliente();
    const b = e.target.closest('[data-ver]'); if (b) formCliente(cliente(b.dataset.ver));
  };
}
function formCliente(c = null) {
  abrirHoja(c ? c.nombre : 'Nuevo cliente', `<form id="f">
    ${campo('Nombre', input('nombre', c?.nombre, 'required'))}
    <div class="dos">${campo('Tipo', select('tipo', [['persona', 'Persona'], ['negocio', 'Negocio']], c?.tipo))}${campo('Contacto', input('contacto', c?.contacto, 'placeholder="Tel, correo o Instagram"'))}</div>
    ${campo('Notas', area('notas', c?.notas))}
    <button class="btn primario ancho">Guardar</button>
    ${c ? '<button type="button" class="link peligro bloque" data-a="borrar">Borrar cliente</button>' : ''}</form>`, {
    alAbrir: (h) => {
      $('#f', h).onsubmit = (e) => {
        e.preventDefault();
        conBoton($('button.primario', e.target), async () => {
          const f = leerForm(e.target);
          await guardar('clientes', c?.id, { nombre: f.nombre.trim(), tipo: f.tipo, contacto: f.contacto.trim() || null, notas: f.notas.trim() || null });
          cerrarHoja(); pintar();
        });
      };
      h.querySelector('[data-a=borrar]')?.addEventListener('click', async () => {
        if (await confirmar('¿Borrar este cliente? Sus pedidos quedan sin cliente.', { si: 'Borrar', peligro: true })) {
          await borrar('clientes', c.id); S.pedidos.forEach((p) => { if (p.cliente_id === c.id) p.cliente_id = null; }); cerrarHoja(); pintar();
        }
      });
    },
  });
}

// ================= IMPRESIONES =================
function vistaImpresiones(v) {
  const mes = mesDe(hoyISO());
  const res = C.resumenMes(mes, ctx());
  const lista = [...S.impresiones].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.created_at).localeCompare(String(a.created_at)));
  const porDia = {};
  for (const i of lista.slice(0, 150)) (porDia[i.fecha] = porDia[i.fecha] || []).push(i);
  v.innerHTML = `
  ${cabecera('Impresiones', '<button class="btn primario chico" data-acc="nueva">＋ Impresión</button>')}
  <div class="tarjeta trio">
    <div><span>Este mes</span><b>${res.impresiones}</b></div>
    <div><span>Horas · gramos</span><b>${num(res.horas)} h · ${num(res.gramos / 1000)} kg</b></div>
    <div><span>Fallas</span><b class="${res.fallas ? 'neg' : ''}">${res.fallas}</b></div>
  </div>
  ${lista.length ? Object.entries(porDia).map(([d, is]) => `
    <h3 class="dia">${fecha(d)}</h3>
    <ul class="tarjetas">${is.map((i) => {
    const p = pedido(i.pedido_id);
    return `<li><button class="tarjeta imp" data-ver="${i.id}">
        ${i.fotos?.[0] ? `<img data-foto="${esc(i.fotos[0])}" alt="" class="mini">` : ''}
        <div class="crece"><div class="fila-entre"><b>${esc(i.pieza)}</b><span class="res r-${i.resultado}">${{ bien: 'Bien', a_medias: 'A medias', falla: 'Falla' }[i.resultado]}</span></div>
        <small>${gramos(C.gramosDeImpresion(i))} · ${fmtHoras(i.horas)} · ${plata(i.costo)}${p ? ' · ' + esc(p.titulo) : ''}</small>
        ${(i.consumos || []).length ? `<div class="puntos">${i.consumos.map((c) => { const r = rollo(c.rollo_id); return `<span class="punto" style="background:${esc(r?.color_hex || '#ccc')}" title="${esc(nombreRollo(r))}"></span>`; }).join('')}</div>` : ''}
        </div></button></li>`;
  }).join('')}</ul>`).join('') : vacio('Aún no hay impresiones. Registra la primera con ＋ Impresión.')}`;
  v.onclick = (e) => {
    if (e.target.closest('[data-acc=nueva]')) return formImpresion();
    const b = e.target.closest('[data-ver]'); if (b) formImpresion(S.impresiones.find((x) => x.id === b.dataset.ver));
  };
}

function filaConsumo(c = {}) {
  const activos = S.rollos.filter((r) => r.estado !== 'terminado' || r.id === c.rollo_id);
  return `<div class="consumo">
    ${select('rollo_id', [['', 'Rollo…'], ...activos.map((r) => [r.id, nombreRollo(r)])], c.rollo_id, 'aria-label="Rollo"')}
    ${inputNum('c_gramos', c.gramos, 'placeholder="g" aria-label="Gramos"')}
    <button type="button" class="btn-icono" data-quitar aria-label="Quitar">✕</button></div>`;
}

function formImpresion(imp = null, pre = {}) {
  const d = imp || { fecha: hoyISO(), resultado: 'bien', consumos: [], ...pre };
  const hh = Math.floor(n(d.horas)); const mm = Math.round((n(d.horas) - hh) * 60);
  const pedidosAbiertos = S.pedidos.filter((p) => !['pagado', 'cancelado'].includes(p.estado) || p.id === d.pedido_id);
  const consumos = (d.consumos || []).length ? d.consumos : [{}];
  abrirHoja(imp ? 'Impresión' : 'Nueva impresión', `<form id="f">
    <div class="dos">${campo('Pieza', input('pieza', d.pieza, 'required placeholder="Ej. Comedero Orejas"'))}${campo('Fecha', input('fecha', d.fecha, 'type="date" required'))}</div>
    <div class="dos">${campo('Pedido', select('pedido_id', [['', 'Ninguno (prueba o stock)'], ...pedidosAbiertos.map((p) => [p.id, p.titulo])], d.pedido_id))}${campo('Producto', input('producto', d.producto, 'list="dl-prod2" placeholder="Opcional"'))}</div>
    <datalist id="dl-prod2">${productos().map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
    <div class="campo"><span class="etq">Filamento usado (por rollo)</span>
      <div id="consumos">${consumos.map(filaConsumo).join('')}</div>
      ${S.rollos.length ? '<button type="button" class="link" data-a="mas-rollo">＋ Otro color</button>' : '<small>No hay rollos cargados: se calcula con el costo por kilo de Ajustes. <a href="#rollos" data-cerrar>Agregar rollos</a></small>'}
    </div>
    ${S.rollos.length ? '' : campo('Gramos', inputNum('gramos', d.gramos))}
    <div class="dos">${campo('Horas', inputNum('h', hh || ''))}${campo('Minutos', inputNum('m', mm || ''))}</div>
    <div class="campo"><span class="etq">¿Cómo salió?</span><div class="segmentos">${RESULTADOS.map(([k, t]) => `<label><input type="radio" name="resultado" value="${k}" ${d.resultado === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
    <div id="falla" ${d.resultado === 'bien' ? 'hidden' : ''}>
      ${campo('¿Qué pasó?', input('motivo_falla', d.motivo_falla, 'placeholder="Se despegó, spaghetti, capa corrida…"'))}
      ${imp ? '' : '<label class="check"><input type="checkbox" name="al_diario" checked> Anotarlo en el diario</label>'}
    </div>
    ${campo('Notas', area('notas', d.notas, 'placeholder="Ajustes del slicer, placa, temperatura…"'))}
    ${(d.fotos || []).length ? miniFotos(d.fotos) : ''}
    ${campoFotos()}
    <p class="nota" id="costo-vivo"></p>
    <button class="btn primario ancho">Guardar</button>
    ${imp ? '<button type="button" class="link peligro bloque" data-a="borrar">Borrar impresión</button>' : '<p class="nota">Después de cada impresión: quita restos de purga e hilos, mira que la boquilla no tenga plástico pegado y no toques la placa con los dedos.</p>'}
  </form>`, {
    alAbrir: (h) => {
      const f = $('#f', h);
      hidratarFotos(h);
      const leerConsumos = () => $$('.consumo', f).map((row) => ({ rollo_id: $('[name=rollo_id]', row).value, gramos: r2($('[name=c_gramos]', row).value) }))
        .filter((c) => c.rollo_id && c.gramos > 0);
      const vivo = () => {
        const x = leerForm(f);
        const tmp = { consumos: leerConsumos(), gramos: n(x.gramos), horas: n(x.h) + n(x.m) / 60 };
        const c = C.costoImpresion(tmp, S.rollos, aj());
        $('#costo-vivo', f).textContent = c.total > 0 ? `Costo de esta impresión: ${plata(c.total)} (filamento ${plata(c.filamento)}, luz ${plata(c.luz)}, desgaste ${plata(c.desgaste)})` : '';
        $('#falla', f).hidden = x.resultado === 'bien';
      };
      f.oninput = vivo; f.onchange = vivo; vivo();
      f.onclick = async (e) => {
        if (e.target.closest('[data-quitar]')) { e.target.closest('.consumo').remove(); if (!$('.consumo', f)) $('#consumos', f).insertAdjacentHTML('beforeend', filaConsumo()); vivo(); }
        if (e.target.closest('[data-a=mas-rollo]')) { $('#consumos', f).insertAdjacentHTML('beforeend', filaConsumo()); }
        if (e.target.closest('[data-a=borrar]') && await confirmar('¿Borrar esta impresión?', { si: 'Borrar', peligro: true })) {
          await store.borrarFotos(imp.fotos || []); await borrar('impresiones', imp.id); cerrarHoja(); pintar();
        }
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        conBoton($('button.primario', f), async () => {
          const x = leerForm(f);
          const consumosOk = leerConsumos();
          const horasT = r2(n(x.h) + n(x.m) / 60);
          const g = consumosOk.length ? r2(consumosOk.reduce((s, c) => s + c.gramos, 0)) : r2(x.gramos);
          if (g <= 0 && horasT <= 0) throw new Error('Pon los gramos y el tiempo de la impresión.');
          const nuevas = await subirFotosDe($('[name=fotos]', f), 'impresiones');
          const datos = {
            pieza: x.pieza.trim(), fecha: x.fecha, pedido_id: x.pedido_id || null, producto: x.producto.trim() || null,
            consumos: consumosOk, gramos: g, horas: horasT, resultado: x.resultado,
            motivo_falla: x.resultado === 'bien' ? null : (x.motivo_falla.trim() || null), notas: x.notas.trim() || null,
            fotos: [...(d.fotos || []), ...nuevas],
          };
          datos.costo = C.costoImpresion(datos, S.rollos, aj()).total;
          const g2 = await guardar('impresiones', imp?.id, datos);
          // marcar rollos nuevos como abiertos
          for (const c of consumosOk) { const r = rollo(c.rollo_id); if (r?.estado === 'nuevo') await guardar('rollos', r.id, { estado: 'abierto' }); }
          if (!imp && x.al_diario && x.resultado !== 'bien') {
            await guardar('diario', null, { fecha: x.fecha, tipo: 'falla', titulo: `Falla: ${datos.pieza}`, texto: datos.motivo_falla, fotos: nuevas, impresion_id: g2.id });
          }
          if (!imp && datos.pedido_id) { const p = pedido(datos.pedido_id); if (p?.estado === 'cotizado') await guardar('pedidos', p.id, { estado: 'imprimiendo' }); }
          cerrarHoja(); pintar(); aviso('Impresión guardada');
        });
      };
    },
  });
}

// ================= MÁS =================
function vistaMas(v) {
  const items = [
    ['rollos', 'Rollos', 'Inventario de filamento'], ['compras', 'Compras', 'Filamento, NFC, repuestos'],
    ['mantenimiento', 'Mantenimiento', 'Plan de la A1'], ['diario', 'Diario', 'Fallas, ajustes, ideas'],
    ['cuentas', 'Cuentas', 'Ingresos, gastos, Excel'], ['clientes', 'Clientes', 'Quién compra'],
    ['ajustes', 'Ajustes', 'Equipo, luz, tarifas'],
  ];
  v.innerHTML = `${cabecera('Más')}<div class="rejilla">${items.map(([k, t, s]) => `<a class="tarjeta enlace" href="#${k}"><b>${t}</b><small>${s}</small></a>`).join('')}</div>`;
  v.onclick = null;
}

// ================= ROLLOS =================
let verTerminados = false;
function vistaRollos(v) {
  const a = aj();
  const usados = C.gramosUsadosPorRollo(S.impresiones);
  const lista = S.rollos.filter((r) => verTerminados || r.estado !== 'terminado')
    .map((r) => ({ r, e: C.estadoRollo(r, usados) }))
    .sort((x, y) => (x.r.estado === 'terminado') - (y.r.estado === 'terminado') || x.e.restante - y.e.restante);
  const porMat = {};
  for (const r of S.rollos.filter((x) => x.estado !== 'terminado')) porMat[r.material] = (porMat[r.material] || 0) + C.estadoRollo(r, usados).restante;
  v.innerHTML = `
  ${cabecera('Rollos', '<button class="btn primario chico" data-acc="nuevo">＋ Rollo</button>')}
  ${Object.keys(porMat).length ? `<div class="tarjeta trio">${Object.entries(porMat).map(([m, g]) => `<div><span>${esc(m)} disponible</span><b>${num(g / 1000)} kg</b></div>`).join('')}</div>` : ''}
  ${lista.length ? `<ul class="tarjetas">${lista.map(({ r, e }) => `
    <li><div class="tarjeta rollo ${e.bajo ? 'bajo' : ''} ${r.estado === 'terminado' ? 'apagado' : ''}">
      <span class="muestra" style="background:${esc(r.color_hex || '#ddd')}"></span>
      <div class="crece">
        <div class="fila-entre"><b>${esc(nombreRollo(r))}</b><span class="sub">${r.estado === 'terminado' ? 'Terminado' : e.bajo ? 'Se acaba' : r.estado === 'nuevo' ? 'Nuevo' : 'Abierto'}</span></div>
        <div class="barra-prog fina"><span style="width:${Math.round(e.pct * 100)}%"></span></div>
        <small>Quedan ${gramos(e.restante)} de ${gramos(r.peso_inicial_g)} · ${plata(C.costoKgRollo(r, a))}/kg</small>
        <div class="acciones"><button class="link" data-a="pesar" data-id="${r.id}">Pesar</button><button class="link" data-a="editar" data-id="${r.id}">Editar</button>${r.estado !== 'terminado' ? `<button class="link" data-a="fin" data-id="${r.id}">Se acabó</button>` : ''}</div>
      </div></div></li>`).join('')}</ul>` : vacio('No hay rollos. Agrégalos aquí o desde una compra de filamento.')}
  <label class="check centro"><input type="checkbox" id="ver-term" ${verTerminados ? 'checked' : ''}> Ver rollos terminados</label>`;
  $('#ver-term', v).onchange = (e) => { verTerminados = e.target.checked; pintar(); };
  v.onclick = async (e) => {
    if (e.target.closest('[data-acc=nuevo]')) return formRollo();
    const b = e.target.closest('[data-a]'); if (!b) return;
    const r = rollo(b.dataset.id);
    if (b.dataset.a === 'editar') formRollo(r);
    if (b.dataset.a === 'pesar') formPesar(r, usados[r.id] || 0);
    if (b.dataset.a === 'fin' && await confirmar(`¿Marcar ${nombreRollo(r)} como terminado?`, { si: 'Sí, se acabó' })) {
      await guardar('rollos', r.id, { estado: 'terminado' }); pintar();
    }
  };
}

function formRollo(r = null) {
  abrirHoja(r ? 'Editar rollo' : 'Nuevo rollo', `<form id="f">
    <div class="tres">${campo('Material', select('material', MATERIALES, r?.material || 'PLA'))}${campo('Color', input('color', r?.color, 'placeholder="Negro mate"'))}${campo('Tono', `<input type="color" name="color_hex" value="${esc(r?.color_hex || '#222222')}">`)}</div>
    <div class="dos">${campo('Marca', input('marca', r?.marca, 'placeholder="Bambu, Sunlu…"'))}${campo('Fecha de compra', input('fecha_compra', r?.fecha_compra || hoyISO(), 'type="date"'))}</div>
    <div class="tres">${campo('Peso (g)', inputNum('peso_inicial_g', r?.peso_inicial_g ?? 1000))}${campo('Costo', inputNum('costo', r?.costo, 'placeholder="Con impuestos"'))}${campo('Avisar con (g)', inputNum('aviso_g', r?.aviso_g ?? 150))}</div>
    ${r ? campo('Estado', select('estado', [['nuevo', 'Nuevo'], ['abierto', 'Abierto'], ['terminado', 'Terminado']], r.estado)) : campo('¿Cuántos rollos iguales?', inputNum('copias', 1))}
    ${campo('Notas', area('notas', r?.notas))}
    <button class="btn primario ancho">Guardar</button>
    ${r ? '<button type="button" class="link peligro bloque" data-a="borrar">Borrar rollo</button>' : ''}</form>`, {
    alAbrir: (h) => {
      $('#f', h).onsubmit = (e) => {
        e.preventDefault();
        conBoton($('button.primario', e.target), async () => {
          const f = leerForm(e.target);
          const datos = { material: f.material, color: f.color.trim() || null, color_hex: f.color_hex, marca: f.marca.trim() || null,
            fecha_compra: f.fecha_compra || null, peso_inicial_g: n(f.peso_inicial_g) || 1000, costo: r2(f.costo), aviso_g: n(f.aviso_g), notas: f.notas.trim() || null };
          if (r) { datos.estado = f.estado; await guardar('rollos', r.id, datos); } else {
            Object.assign(datos, { estado: 'nuevo', ajuste_g: 0 });
            for (let i = 0; i < Math.max(1, Math.min(20, Math.round(n(f.copias) || 1))); i++) await guardar('rollos', null, datos);
          }
          cerrarHoja(); pintar();
        });
      };
      h.querySelector('[data-a=borrar]')?.addEventListener('click', async () => {
        if (await confirmar('¿Borrar este rollo? Las impresiones que lo usaron se quedan con su costo ya calculado.', { si: 'Borrar', peligro: true })) {
          await borrar('rollos', r.id); cerrarHoja(); pintar();
        }
      });
    },
  });
}

function formPesar(r, usados) {
  abrirHoja('Pesar rollo', `<form id="f"><p>Pon el rollo en la pesa, réstale lo que pesa el carrete vacío (unos 250 g en los de Bambu) y escribe lo que queda de filamento.</p>
    ${campo('Gramos que quedan', inputNum('g', '', 'required'))}
    <p class="nota">Según la app quedan ${gramos(C.estadoRollo(r, { [r.id]: usados }).restante)}.</p>
    <button class="btn primario ancho">Corregir</button></form>`, {
    alAbrir: (h) => $('#f', h).onsubmit = (e) => {
      e.preventDefault();
      conBoton($('button', e.target), async () => {
        await guardar('rollos', r.id, { ajuste_g: C.ajusteParaPeso(r, usados, leerForm(e.target).g) });
        cerrarHoja(); pintar(); aviso('Rollo corregido');
      });
    },
  });
}

// ================= COMPRAS =================
function vistaCompras(v) {
  const mes = mesDe(hoyISO());
  const delMes = S.compras.filter((c) => mesDe(c.fecha) === mes);
  const porCat = {};
  for (const c of delMes) porCat[c.categoria] = (porCat[c.categoria] || 0) + n(c.monto);
  const lista = [...S.compras].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  v.innerHTML = `
  ${cabecera('Compras', '<button class="btn primario chico" data-acc="nueva">＋ Compra</button>')}
  <div class="tarjeta"><div class="fila-entre"><h2>${esc(nombreMes(mes))}</h2><b>${plata(delMes.reduce((s, c) => s + n(c.monto), 0))}</b></div>
    ${Object.keys(porCat).length ? `<ul class="barras">${Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([k, val]) => `<li><span>${nombreCat[k]}</span><b>${plata(val)}</b></li>`).join('')}</ul>` : '<p class="sub">Sin compras este mes.</p>'}
  </div>
  ${lista.length ? `<ul class="lista tarjeta">${lista.map((c) => `<li><button class="fila" data-ver="${c.id}">
    <div><b>${esc(c.descripcion)}</b><small>${fecha(c.fecha)} · ${nombreCat[c.categoria]}${c.proveedor ? ' · ' + esc(c.proveedor) : ''}${c.foto_recibo ? ' · con recibo' : ''}</small></div>
    <div class="der"><b>${plata(c.monto)}</b>${n(c.cantidad) > 1 ? `<small>${num(c.cantidad)} u.</small>` : ''}</div></button></li>`).join('')}</ul>` : vacio('Aún no hay compras.')}`;
  v.onclick = (e) => {
    if (e.target.closest('[data-acc=nueva]')) return formCompra();
    const b = e.target.closest('[data-ver]'); if (b) formCompra(S.compras.find((c) => c.id === b.dataset.ver));
  };
}

function formCompra(c = null) {
  const d = c || { fecha: hoyISO(), categoria: 'filamento', cantidad: 1 };
  abrirHoja(c ? 'Compra' : 'Nueva compra', `<form id="f">
    <div class="dos">${campo('Categoría', select('categoria', CATEGORIAS, d.categoria))}${campo('Fecha', input('fecha', d.fecha, 'type="date" required'))}</div>
    ${campo('¿Qué compraste?', input('descripcion', d.descripcion, 'required placeholder="Ej. 4 rollos PLA Basic"'))}
    <div class="tres">${campo('Proveedor', input('proveedor', d.proveedor, 'list="dl-prov" placeholder="Bambu, Amazon…"'))}${campo('Cantidad', inputNum('cantidad', d.cantidad))}${campo('Total pagado', inputNum('monto', d.monto, 'required placeholder="Con impuestos y envío"'))}</div>
    <datalist id="dl-prov">${[...new Set(S.compras.map((x) => x.proveedor).filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
    ${c ? '' : `<div id="crear-rollos" class="caja-suave" ${d.categoria === 'filamento' ? '' : 'hidden'}>
      <label class="check"><input type="checkbox" name="crear_rollos" checked> Agregar estos rollos al inventario</label>
      <div class="tres">${campo('Material', select('r_material', MATERIALES, 'PLA'))}${campo('Color', input('r_color', '', 'placeholder="Si todos son iguales"'))}${campo('Marca', input('r_marca', ''))}</div>
      <small>Se crea un rollo de 1 kg por cada unidad, con el costo repartido. Después puedes cambiar el color de cada uno.</small></div>`}
    ${d.foto_recibo ? `<div class="fotos"><img data-foto="${esc(d.foto_recibo)}" alt="Recibo"></div>` : ''}
    ${campo(d.foto_recibo ? 'Cambiar foto del recibo' : 'Foto del recibo', '<input type="file" name="recibo" accept="image/*" class="archivo">')}
    ${campo('Notas', area('notas', d.notas))}
    <button class="btn primario ancho">Guardar</button>
    ${c ? '<button type="button" class="link peligro bloque" data-a="borrar">Borrar compra</button>' : ''}</form>`, {
    alAbrir: (h) => {
      const f = $('#f', h);
      hidratarFotos(h);
      f.onchange = () => { const cr = $('#crear-rollos', f); if (cr) cr.hidden = $('[name=categoria]', f).value !== 'filamento'; };
      f.onsubmit = (e) => {
        e.preventDefault();
        conBoton($('button.primario', f), async () => {
          const x = leerForm(f);
          const rec = await subirFotosDe($('[name=recibo]', f), 'recibos');
          const datos = { categoria: x.categoria, fecha: x.fecha, descripcion: x.descripcion.trim(), proveedor: x.proveedor.trim() || null,
            cantidad: n(x.cantidad) || 1, monto: r2(x.monto), notas: x.notas.trim() || null };
          if (rec[0]) { datos.foto_recibo = rec[0]; if (d.foto_recibo) await store.borrarFotos([d.foto_recibo]); }
          const g = await guardar('compras', c?.id, datos);
          if (!c && x.categoria === 'filamento' && x.crear_rollos) {
            const cant = Math.max(1, Math.min(20, Math.round(datos.cantidad)));
            for (let i = 0; i < cant; i++) {
              await guardar('rollos', null, { material: x.r_material, color: x.r_color.trim() || null, marca: x.r_marca.trim() || null,
                peso_inicial_g: 1000, costo: r2(datos.monto / cant), fecha_compra: datos.fecha, compra_id: g.id, color_hex: '#222222', estado: 'nuevo', aviso_g: 150, ajuste_g: 0 });
            }
            aviso(`Compra guardada y ${cant} rollo${cant > 1 ? 's' : ''} al inventario`);
          } else aviso('Compra guardada');
          cerrarHoja(); pintar();
        });
      };
      h.querySelector('[data-a=borrar]')?.addEventListener('click', async () => {
        if (await confirmar('¿Borrar esta compra?', { si: 'Borrar', peligro: true })) {
          if (c.foto_recibo) await store.borrarFotos([c.foto_recibo]);
          await borrar('compras', c.id); cerrarHoja(); pintar();
        }
      });
    },
  });
}

// ================= MANTENIMIENTO =================
function vistaMantenimiento(v) {
  const a = aj();
  const gt = C.gramosTotales(S.impresiones, a);
  const tareas = [...S.mant_tareas].sort((x, y) => x.orden - y.orden);
  const etqEstado = { vencida: 'Ya toca', hoy: 'Hoy', pronto: 'Pronto', ok: 'Al día' };
  v.innerHTML = `
  ${cabecera('Mantenimiento', '', `A1 Combo con AMS Lite · ${num(gt / 1000)} kg impresos en total`)}
  <details class="tarjeta regla"><summary><b>Regla de oro</b></summary>
    <ul><li><b>Aceite:</b> rieles X e Y y poleas.</li><li><b>Grasa:</b> solo los dos tornillos verticales Z.</li><li><b>Nunca grasa en el riel X.</b></li><li>Antes de tocarla: apagada, desenchufada y fría. Quita la placa para que no le caiga aceite.</li></ul>
  </details>
  <details class="tarjeta regla"><summary><b>Después de cada impresión (1 min)</b></summary>
    <ul><li>Retira los restos de purga y los hilos sueltos.</li><li>Revisa que la boquilla no tenga plástico pegado.</li><li>No toques la superficie de la placa con los dedos.</li><li>Si una pieza deja de pegarse, lava la placa con agua tibia y jabón de platos, sécala muy bien y vuelve a probar.</li></ul>
  </details>
  <ul class="tarjetas">${tareas.map((t) => {
    const e = C.estadoTarea(t, S.mant_registros, gt);
    const cuando = t.unidad === 'rollos'
      ? (e.faltanGramos <= 0 ? `Toca ya (pasó ${gramos(-e.faltanGramos)})` : `Faltan ${gramos(e.faltanGramos)} de impresión`)
      : `${e.estado === 'vencida' ? 'Tocaba' : 'Toca'} ${fecha(e.proxima)} · ${cuandoRelativo(e.proxima)}`;
    return `<li><button class="tarjeta tarea t-${e.estado} ${t.activa ? '' : 'apagado'}" data-ver="${t.id}">
      <div class="fila-entre"><b>${esc(t.nombre)}</b><span class="badge ${e.estado === 'vencida' || e.estado === 'hoy' ? 'fuerte' : e.estado === 'pronto' ? 'suave' : ''}">${etqEstado[e.estado]}</span></div>
      <small>${cuando}${e.ultimo ? ` · última vez ${fecha(e.ultimo.fecha)}${e.ultimo.hecho_por ? ' (' + esc(nombreDe(e.ultimo.hecho_por)) + ')' : ''}` : ''}</small></button></li>`;
  }).join('')}</ul>
  <button class="link centro bloque" data-acc="nueva">＋ Agregar tarea</button>`;
  v.onclick = (e) => {
    if (e.target.closest('[data-acc=nueva]')) return formTarea();
    const b = e.target.closest('[data-ver]'); if (b) verTarea(S.mant_tareas.find((t) => t.id === b.dataset.ver));
  };
}

function verTarea(t) {
  const a = aj();
  const gt = C.gramosTotales(S.impresiones, a);
  const e = C.estadoTarea(t, S.mant_registros, gt);
  const pasos = String(t.detalle || '').split('\n').filter(Boolean);
  abrirHoja(t.nombre, `
    ${pasos.length > 1 ? `<ol class="pasos-lista">${pasos.map((p, i) => `<li><label class="check"><input type="checkbox" data-paso="${i}"> ${esc(p)}</label></li>`).join('')}</ol>` : `<p>${esc(t.detalle || '')}</p>`}
    <form id="f">
      <div class="dos">${campo('Fecha', input('fecha', hoyISO(), 'type="date" required'))}${campo('Nota', input('notas', '', 'placeholder="Opcional"'))}</div>
      <button class="btn primario ancho">Marcar como hecho</button>
    </form>
    <h3>Historial</h3>
    ${e.regs.length ? `<ul class="lista">${e.regs.slice(0, 12).map((r) => `<li class="fila"><div><b>${fecha(r.fecha)}</b><small>${esc(nombreDe(r.hecho_por))}${r.notas ? ' · ' + esc(r.notas) : ''}${t.unidad === 'rollos' ? ' · a los ' + num(r.gramos_acumulados / 1000) + ' kg' : ''}</small></div><button class="link peligro" data-borrar="${r.id}">Quitar</button></li>`).join('')}</ul>` : '<p class="sub">Todavía no se ha hecho.</p>'}
    <button class="link bloque" data-a="editar">Cambiar frecuencia</button>`, {
    alAbrir: (h) => {
      $('#f', h).onsubmit = (ev) => {
        ev.preventDefault();
        conBoton($('button', ev.target), async () => {
          const x = leerForm(ev.target);
          await guardar('mant_registros', null, { tarea_id: t.id, fecha: x.fecha, notas: x.notas.trim() || null, gramos_acumulados: r2(gt) });
          cerrarHoja(); pintar(); aviso('Hecho ✓');
        });
      };
      h.addEventListener('click', async (ev) => {
        const bb = ev.target.closest('[data-borrar]')?.dataset.borrar;
        if (bb && await confirmar('¿Quitar este registro?', { si: 'Quitar', peligro: true })) { await borrar('mant_registros', bb); pintar(); verTarea(t); }
        if (ev.target.closest('[data-a=editar]')) formTarea(t);
      });
    },
  });
}

function formTarea(t = null) {
  abrirHoja(t ? 'Frecuencia' : 'Nueva tarea', `<form id="f">
    ${campo('Nombre', input('nombre', t?.nombre, 'required'))}
    <div class="dos">${campo('Cada', inputNum('cada', t?.cada ?? 1))}${campo('Unidad', select('unidad', [['semanas', 'Semanas'], ['meses', 'Meses'], ['rollos', 'Rollos (kg)']], t?.unidad || 'meses'))}</div>
    ${campo('Contar desde', input('desde', t?.desde || hoyISO(), 'type="date"'), 'Si nunca se ha hecho, la primera vez toca contando desde esta fecha.')}
    ${campo('Pasos (uno por línea)', area('detalle', t?.detalle))}
    ${t ? `<label class="check"><input type="checkbox" name="activa" ${t.activa ? 'checked' : ''}> Activa</label>` : ''}
    <button class="btn primario ancho">Guardar</button>
    ${t ? '<button type="button" class="link peligro bloque" data-a="borrar">Borrar tarea</button>' : ''}</form>`, {
    alAbrir: (h) => {
      $('#f', h).onsubmit = (e) => {
        e.preventDefault();
        conBoton($('button.primario', e.target), async () => {
          const x = leerForm(e.target);
          const datos = { nombre: x.nombre.trim(), cada: Math.max(1, Math.round(n(x.cada))), unidad: x.unidad, desde: x.desde || hoyISO(), detalle: x.detalle.trim() || null };
          if (t) datos.activa = !!x.activa; else { datos.grupo = 'propia'; datos.orden = 100 + S.mant_tareas.length; }
          await guardar('mant_tareas', t?.id, datos);
          cerrarHoja(); pintar();
        });
      };
      h.querySelector('[data-a=borrar]')?.addEventListener('click', async () => {
        if (await confirmar('¿Borrar la tarea y su historial?', { si: 'Borrar', peligro: true })) { await borrar('mant_tareas', t.id); S.mant_registros = S.mant_registros.filter((r) => r.tarea_id !== t.id); cerrarHoja(); pintar(); }
      });
    },
  });
}

// ================= DIARIO =================
let filtroDiario = 'todo';
function vistaDiario(v) {
  const lista = S.diario.filter((d) => filtroDiario === 'todo' ? true : filtroDiario === 'redes' ? d.para_redes : d.tipo === filtroDiario)
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.created_at).localeCompare(String(a.created_at)));
  v.innerHTML = `
  ${cabecera('Diario', '<button class="btn primario chico" data-acc="nueva">＋ Nota</button>')}
  <div class="chips">${[['todo', 'Todo'], ...TIPOS_DIARIO.filter(([k]) => k !== 'nota'), ['redes', 'Para redes']].map(([k, t]) => `<button class="chip ${filtroDiario === k ? 'activa' : ''}" data-f="${k}">${t}</button>`).join('')}</div>
  ${lista.length ? `<ul class="tarjetas">${lista.map((d) => `<li><button class="tarjeta nota-d" data-ver="${d.id}">
    <div class="fila-entre"><b>${esc(d.titulo || nombreTipo[d.tipo])}</b><span class="tipo t-${d.tipo}">${nombreTipo[d.tipo]}${d.para_redes ? ' · redes' : ''}</span></div>
    <small>${fecha(d.fecha)}${d.created_by ? ' · ' + esc(nombreDe(d.created_by)) : ''}</small>
    ${d.texto ? `<p>${esc(d.texto)}</p>` : ''}${miniFotos(d.fotos)}</button></li>`).join('')}</ul>` : vacio('Aquí van las fallas, los ajustes que funcionaron y lo que van aprendiendo.')}`;
  v.onclick = (e) => {
    const f = e.target.closest('[data-f]'); if (f) { filtroDiario = f.dataset.f; return pintar(); }
    if (e.target.closest('[data-acc=nueva]')) return formDiario();
    const b = e.target.closest('[data-ver]'); if (b) formDiario(S.diario.find((x) => x.id === b.dataset.ver));
  };
}

function formDiario(d = null) {
  const x0 = d || { fecha: hoyISO(), tipo: 'nota' };
  const recientes = [...S.impresiones].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 30);
  abrirHoja(d ? 'Nota del diario' : 'Nueva nota', `<form id="f">
    <div class="dos">${campo('Tipo', select('tipo', TIPOS_DIARIO, x0.tipo))}${campo('Fecha', input('fecha', x0.fecha, 'type="date" required'))}</div>
    ${campo('Título', input('titulo', x0.titulo, 'placeholder="Ej. PETG se pegaba demasiado"'))}
    ${campo('Qué pasó / qué aprendimos', area('texto', x0.texto, 'rows="5"'))}
    ${campo('Impresión relacionada', select('impresion_id', [['', 'Ninguna'], ...recientes.map((i) => [i.id, `${fecha(i.fecha)} · ${i.pieza}`])], x0.impresion_id))}
    <label class="check"><input type="checkbox" name="para_redes" ${x0.para_redes ? 'checked' : ''}> Sirve para redes</label>
    ${miniFotos(x0.fotos)}
    ${campoFotos()}
    <button class="btn primario ancho">Guardar</button>
    ${d ? '<button type="button" class="link peligro bloque" data-a="borrar">Borrar nota</button>' : ''}</form>`, {
    alAbrir: (h) => {
      hidratarFotos(h);
      $('#f', h).onsubmit = (e) => {
        e.preventDefault();
        conBoton($('button.primario', e.target), async () => {
          const x = leerForm(e.target);
          if (!x.titulo.trim() && !x.texto.trim()) throw new Error('Escribe un título o el texto.');
          const nuevas = await subirFotosDe($('[name=fotos]', e.target), 'diario');
          await guardar('diario', d?.id, { tipo: x.tipo, fecha: x.fecha, titulo: x.titulo.trim() || null, texto: x.texto.trim() || null,
            impresion_id: x.impresion_id || null, para_redes: !!x.para_redes, fotos: [...(x0.fotos || []), ...nuevas] });
          cerrarHoja(); pintar(); aviso('Nota guardada');
        });
      };
      h.querySelector('[data-a=borrar]')?.addEventListener('click', async () => {
        if (await confirmar('¿Borrar esta nota y sus fotos?', { si: 'Borrar', peligro: true })) { await store.borrarFotos(d.fotos || []); await borrar('diario', d.id); cerrarHoja(); pintar(); }
      });
    },
  });
}

// ================= CUENTAS =================
let mesCuentas = null;
function vistaCuentas(v) {
  const a = aj();
  const c = ctx();
  const meses = C.mesesConDatos(c);
  const mes = mesCuentas && meses.includes(mesCuentas) ? mesCuentas : meses[0];
  const res = C.resumenMes(mes, c);
  const meta = C.metaDelMes(a, mes);
  const te = C.techo(res, a, meta);
  const prods = C.porProducto(c, mes);
  const gastosCat = {};
  for (const x of S.compras.filter((y) => mesDe(y.fecha) === mes)) gastosCat[x.categoria] = (gastosCat[x.categoria] || 0) + n(x.monto);
  const hist = meses.slice(0, 12).map((m) => ({ m, r: C.resumenMes(m, c), meta: C.metaDelMes(a, m) }));
  v.innerHTML = `
  ${cabecera('Cuentas', '<button class="btn primario chico" data-acc="excel">Excel</button>')}
  <div class="chips">${meses.slice(0, 12).map((m) => `<button class="chip ${m === mes ? 'activa' : ''}" data-mes="${m}">${esc(nombreMes(m))}</button>`).join('')}</div>
  <section class="tarjeta">
    <div class="trio">
      <div><span>Ingresos</span><b>${plata(res.ingresos)}</b></div>
      <div><span>Gastos</span><b>${plata(res.gastos)}</b></div>
      <div><span>Ganancia</span><b class="${res.ganancia < 0 ? 'neg' : 'ok'}">${plata(res.ganancia)}</b></div>
    </div>
    <p class="sub">Meta ${plata0(meta)} · ${meta ? Math.round(res.ingresos / meta * 100) : 0}% · ${res.impresiones} impresiones · ${num(res.horas)} h de máquina · costo de producción ${plata(res.costoProduccion)}</p>
    <p class="techo">${te.conDatos ? `Cada hora de máquina dejó ${plata(te.porHora)} (ingresos menos costo de producción). Con ${te.horasMes} h, el techo de una A1 sería ${plata0(te.techo)}.` : `Para la meta, cada hora de máquina debe dejar ${plata(te.necesitaPorHora)}.`}</p>
    <p class="nota">Ingresos = pagos recibidos en el mes. Gastos = compras del mes. El filamento se cuenta como gasto cuando se compra, y como costo de producción cuando se imprime.</p>
  </section>
  <section class="tarjeta"><h2>Por producto</h2>
    ${prods.length ? `<table class="tabla"><thead><tr><th>Producto</th><th>Ingresos</th><th>Costo</th><th>Deja/h</th></tr></thead><tbody>${prods.map((p) => `<tr><td>${esc(p.producto)}</td><td>${plata0(p.ingresos)}</td><td>${plata0(p.costo)}</td><td>${p.porHora === null ? '—' : plata(p.porHora)}</td></tr>`).join('')}</tbody></table>` : '<p class="sub">Sin movimiento este mes.</p>'}
  </section>
  <section class="tarjeta"><h2>Gastos por categoría</h2>
    ${Object.keys(gastosCat).length ? `<ul class="barras">${Object.entries(gastosCat).sort((x, y) => y[1] - x[1]).map(([k, val]) => `<li><span>${nombreCat[k]}</span><b>${plata(val)}</b></li>`).join('')}</ul>` : '<p class="sub">Sin compras este mes.</p>'}
  </section>
  <section class="tarjeta"><h2>Mes a mes</h2>
    <table class="tabla"><thead><tr><th>Mes</th><th>Ingresos</th><th>Gastos</th><th>Ganancia</th><th>Meta</th></tr></thead><tbody>
    ${hist.map(({ m, r, meta: mt }) => `<tr><td>${esc(nombreMes(m))}</td><td>${plata0(r.ingresos)}</td><td>${plata0(r.gastos)}</td><td class="${r.ganancia < 0 ? 'neg' : ''}">${plata0(r.ganancia)}</td><td>${plata0(mt)}</td></tr>`).join('')}
    </tbody></table>
  </section>`;
  v.onclick = (e) => {
    const m = e.target.closest('[data-mes]'); if (m) { mesCuentas = m.dataset.mes; return pintar(); }
    if (e.target.closest('[data-acc=excel]')) exportarExcel();
  };
}

function exportarExcel() {
  const a = aj();
  const c = ctx();
  const meses = C.mesesConDatos(c).slice().reverse();
  const nomPed = (id) => pedido(id)?.titulo || '';
  const hojas = [
    { nombre: 'Resumen por mes', filas: [['Mes', 'Ingresos', 'Gastos', 'Ganancia', 'Meta', 'Impresiones', 'Horas de máquina', 'Costo de producción'],
      ...meses.map((m) => { const r = C.resumenMes(m, c); return [m, r.ingresos, r.gastos, r.ganancia, C.metaDelMes(a, m), r.impresiones, r.horas, r.costoProduccion]; })] },
    { nombre: 'Ingresos', filas: [['Fecha', 'Pedido', 'Cliente', 'Producto', 'Monto', 'Método'],
      ...[...S.pagos].sort((x, y) => String(x.fecha).localeCompare(String(y.fecha))).map((p) => { const pe = pedido(p.pedido_id); return [p.fecha, pe?.titulo || '', cliente(pe?.cliente_id)?.nombre || '', pe?.producto || '', n(p.monto), p.metodo || '']; })] },
    { nombre: 'Gastos', filas: [['Fecha', 'Categoría', 'Descripción', 'Proveedor', 'Cantidad', 'Monto', 'Recibo'],
      ...[...S.compras].sort((x, y) => String(x.fecha).localeCompare(String(y.fecha))).map((x) => [x.fecha, nombreCat[x.categoria], x.descripcion, x.proveedor || '', n(x.cantidad), n(x.monto), x.foto_recibo ? 'Sí' : 'No'])] },
    { nombre: 'Pedidos', filas: [['Creado', 'Pedido', 'Cliente', 'Producto', 'Piezas', 'Estado', 'Entrega', 'Precio', 'Pagado', 'Saldo', 'Costo', 'Ganancia', 'Costo real o estimado'],
      ...[...S.pedidos].sort((x, y) => String(x.created_at).localeCompare(String(y.created_at))).map((p) => { const r = C.resumenPedido(p, c); return [diaDe(p.created_at), p.titulo, cliente(p.cliente_id)?.nombre || '', p.producto || '', p.cantidad, nombreEstado[p.estado], p.fecha_entrega || '', n(p.precio), r.pagado, r.saldo, r.costo, r.ganancia, r.real ? 'Real' : 'Estimado']; })] },
    { nombre: 'Por producto', filas: [['Producto', 'Ingresos', 'Costo de producción', 'Ganancia', 'Horas', 'Deja por hora'],
      ...C.porProducto(c).map((p) => [p.producto, p.ingresos, p.costo, p.ganancia, p.horas, p.porHora ?? ''])] },
    { nombre: 'Impresiones', filas: [['Fecha', 'Pieza', 'Pedido', 'Producto', 'Gramos', 'Horas', 'Resultado', 'Costo', 'Motivo de falla'],
      ...[...S.impresiones].sort((x, y) => String(x.fecha).localeCompare(String(y.fecha))).map((i) => [i.fecha, i.pieza, nomPed(i.pedido_id), i.producto || '', C.gramosDeImpresion(i), n(i.horas), { bien: 'Bien', a_medias: 'A medias', falla: 'Falla' }[i.resultado], n(i.costo), i.motivo_falla || ''])] },
    { nombre: 'Rollos', filas: [['Material', 'Color', 'Marca', 'Compra', 'Peso inicial (g)', 'Quedan (g)', 'Costo', 'Costo por kg', 'Estado'],
      ...S.rollos.map((r) => { const e = C.estadoRollo(r, C.gramosUsadosPorRollo(S.impresiones)); return [r.material, r.color || '', r.marca || '', r.fecha_compra || '', n(r.peso_inicial_g), r2(e.restante), n(r.costo), r2(C.costoKgRollo(r, a)), r.estado]; })] },
  ];
  descargar(crearXlsx(hojas), `Explora3D-cuentas-${hoyISO()}.xlsx`);
  aviso('Excel descargado');
}

// ================= AJUSTES =================
function vistaAjustes(v) {
  const a = aj();
  const esDuena = S.yo?.rol === 'duena';
  const tf = C.tasaFalla(S.impresiones, a);
  const ext = (k) => C.costoExtra(a, S.compras, k);
  const kwh = C.precioKwh(a);
  v.innerHTML = `
  ${cabecera('Ajustes')}
  <form id="f-perfil" class="tarjeta"><h2>Tu perfil</h2>
    <div class="dos">${campo('Tu nombre', input('nombre', S.yo?.nombre))}<div class="campo"><span class="etq">Correo</span><p class="sub">${esc(S.yo?.email || S.usuario?.email || '')}</p></div></div>
    <button class="btn">Guardar nombre</button></form>

  <section class="tarjeta"><h2>Equipo</h2>
    <ul class="lista">${S.miembros.map((m) => `<li class="fila"><div><b>${esc(m.nombre || m.email)}</b><small>${esc(m.email)} · ${m.rol === 'duena' ? 'dueña' : 'miembro'}</small></div>${esDuena && m.user_id !== S.yo?.user_id ? `<button class="link peligro" data-quitar-m="${m.user_id}">Quitar</button>` : ''}</li>`).join('')}
    ${S.invitados.filter((i) => !S.miembros.some((m) => m.email === i.email.toLowerCase())).map((i) => `<li class="fila"><div><b>${esc(i.nombre || i.email)}</b><small>${esc(i.email)} · invitada, aún sin cuenta</small></div>${esDuena ? `<button class="link peligro" data-quitar-i="${esc(i.email)}">Quitar</button>` : ''}</li>`).join('')}</ul>
    <form id="f-inv"><div class="dos">${campo('Nombre', input('nombre', '', 'placeholder="Ana"'))}${campo('Correo a invitar', input('email', '', 'type="email" required'))}</div>
    <button class="btn">Invitar</button><p class="nota">La invitada abre la app, toca "Crear cuenta" con ese correo y pone su propia contraseña. No le llega ningún correo: avísale tú.</p></form>
  </section>

  <form id="f-aj" class="tarjeta">
    <h2>Meta y capacidad</h2>
    <div class="dos">${campo(`Meta de ${nombreMes(mesDe(hoyISO()))}`, inputNum('meta_mes', C.metaDelMes(a, mesDe(hoyISO()))))}${campo('Horas de máquina al mes', inputNum('horas_maquina_mes', a.horas_maquina_mes), 'Lo que la A1 puede trabajar de verdad')}</div>

    <h2>Luz (Hydro-Québec)</h2>
    <p class="nota">Pon el total y los kWh de tu última factura y la app saca el precio real del kWh.</p>
    <div class="dos">${campo('Total de la factura ($)', inputNum('factura_total', a.luz.factura_total))}${campo('kWh de la factura', inputNum('factura_kwh', a.luz.factura_kwh))}</div>
    <div class="tres">${campo('Watts PLA', inputNum('w_pla', a.watts.PLA), 'Bambu: 95 W')}${campo('Watts PETG', inputNum('w_petg', a.watts.PETG), 'Estimado')}${campo('Watts otro', inputNum('w_otro', a.watts.otro))}</div>
    <p class="resultado" id="r-luz">Precio: ${plata(kwh)} por kWh · 1 h de PLA = ${plata(C.wattsDe(a, 'PLA') / 1000 * kwh)}</p>

    <h2>Costos</h2>
    <div class="dos">${campo('Filamento sin rollo cargado ($/kg)', inputNum('costo_kg_defecto', a.costo_kg_defecto))}${campo('Purga y desperdicio (%)', inputNum('purga_pct', a.purga_pct))}</div>
    <div class="tres">${campo('Precio de la impresora', inputNum('precio_impresora', a.desgaste.precio_impresora))}${campo('Vida útil (horas)', inputNum('vida_horas', a.desgaste.vida_horas))}${campo('Repuestos por hora', inputNum('repuestos_hora', a.desgaste.repuestos_hora))}</div>
    <p class="resultado">Desgaste: ${plata(C.desgasteHora(a))} por hora de máquina</p>
    <div class="tres">${campo('Chip NFC c/u', inputNum('x_nfc', a.extras.nfc), ext('nfc').fuente === 'compra' ? `Usando la última compra: ${plata(ext('nfc').valor)}` : '')}${campo('Plato c/u', inputNum('x_platos', a.extras.platos), ext('platos').fuente === 'compra' ? `Usando la última compra: ${plata(ext('platos').valor)}` : '')}${campo('Empaque c/u', inputNum('x_empaque', a.extras.empaque), ext('empaque').fuente === 'compra' ? `Usando la última compra: ${plata(ext('empaque').valor)}` : '')}</div>

    <h2>Tarifas y márgenes</h2>
    <div class="dos">${campo('Su trabajo ($/h)', inputNum('tarifa_trabajo_hora', a.tarifa_trabajo_hora))}${campo('Diseño ($/h)', inputNum('tarifa_diseno_hora', a.tarifa_diseno_hora))}</div>
    <div class="tres">${campo('Margen sugerido %', inputNum('margen_sugerido_pct', a.margen_sugerido_pct))}${campo('Margen premium %', inputNum('margen_premium_pct', a.margen_premium_pct))}${campo('Pedido mínimo $', inputNum('pedido_minimo', a.pedido_minimo))}</div>
    ${campo('Colchón por fallas (%)', inputNum('falla_pct', a.falla_pct), tf.fuente === 'real' ? `Ya se usa la tasa real: ${Math.round(tf.tasa * 100)}% de ${tf.cuantas} impresiones.` : `Se usa hasta tener 10 impresiones registradas (van ${tf.cuantas}).`)}

    <h2>Mantenimiento</h2>
    ${campo('Gramos impresos antes de usar la app', inputNum('gramos_previos', a.gramos_previos), 'Para que la cuenta de rollos de la cuchilla, boquilla y PTFE arranque bien.')}
    <button class="btn primario ancho">Guardar ajustes</button>
  </form>

  <section class="tarjeta">
    <button class="btn ancho" data-acc="salir">Cerrar sesión</button>
    <p class="nota centro">Explora3D ${VERSION}${store.modo === 'prueba' ? ' · modo prueba (datos solo en este navegador)' : ''}</p>
  </section>`;

  $('#f-perfil', v).onsubmit = (e) => {
    e.preventDefault();
    conBoton($('button', e.target), async () => {
      await guardar('miembros', S.yo.user_id, { nombre: leerForm(e.target).nombre.trim() || null });
      S.yo = S.miembros.find((m) => m.user_id === S.yo.user_id); pintar(); aviso('Nombre guardado');
    });
  };
  $('#f-inv', v).onsubmit = (e) => {
    e.preventDefault();
    conBoton($('button', e.target), async () => {
      const x = leerForm(e.target);
      const email = x.email.trim().toLowerCase();
      if (S.invitados.some((i) => i.email.toLowerCase() === email) || S.miembros.some((m) => m.email === email)) throw new Error('Ese correo ya está en el equipo.');
      await guardar('invitados', null, { email, nombre: x.nombre.trim() || null });
      pintar(); aviso('Invitada. Avísale que cree su cuenta con ese correo.');
    });
  };
  const fa = $('#f-aj', v);
  fa.oninput = () => {
    const x = leerForm(fa);
    const tmp = C.conDefectos({ luz: { factura_total: n(x.factura_total), factura_kwh: n(x.factura_kwh), precio_kwh_defecto: a.luz.precio_kwh_defecto } });
    const p = C.precioKwh(tmp);
    $('#r-luz', v).textContent = `Precio: ${plata(p)} por kWh · 1 h de PLA = ${plata(n(x.w_pla) / 1000 * p)}`;
  };
  fa.onsubmit = (e) => {
    e.preventDefault();
    conBoton($('button.primario', fa), async () => {
      const x = leerForm(fa);
      const nv = (k, def) => (x[k] === '' ? def : n(x[k]));
      await guardarAjustes({
        metas: { ...a.metas, [mesDe(hoyISO())]: nv('meta_mes', a.meta_defecto) },
        horas_maquina_mes: nv('horas_maquina_mes', 300),
        luz: { ...a.luz, factura_total: x.factura_total === '' ? null : n(x.factura_total), factura_kwh: x.factura_kwh === '' ? null : n(x.factura_kwh) },
        watts: { PLA: nv('w_pla', 95), PETG: nv('w_petg', 140), otro: nv('w_otro', 120) },
        costo_kg_defecto: nv('costo_kg_defecto', 25), purga_pct: nv('purga_pct', 10),
        desgaste: { precio_impresora: nv('precio_impresora', 700), vida_horas: nv('vida_horas', 5000), repuestos_hora: nv('repuestos_hora', 0.1) },
        extras: { nfc: nv('x_nfc', 0), platos: nv('x_platos', 0), empaque: nv('x_empaque', 0) },
        tarifa_trabajo_hora: nv('tarifa_trabajo_hora', 20), tarifa_diseno_hora: nv('tarifa_diseno_hora', 30),
        margen_sugerido_pct: nv('margen_sugerido_pct', 60), margen_premium_pct: nv('margen_premium_pct', 120),
        pedido_minimo: nv('pedido_minimo', 15), falla_pct: nv('falla_pct', 10), gramos_previos: nv('gramos_previos', 0),
      });
      pintar(); aviso('Ajustes guardados');
    });
  };
  v.onclick = async (e) => {
    if (e.target.closest('[data-acc=salir]')) { await store.salir(); location.hash = ''; location.reload(); return; }
    const qi = e.target.closest('[data-quitar-i]')?.dataset.quitarI;
    if (qi && await confirmar(`¿Quitar la invitación de ${qi}?`, { si: 'Quitar', peligro: true })) {
      try { await borrar('invitados', qi); pintar(); } catch (err) { aviso(err.message, 'error'); }
    }
    const qm = e.target.closest('[data-quitar-m]')?.dataset.quitarM;
    if (qm && await confirmar('¿Quitarle el acceso a esta persona? Lo que registró se queda.', { si: 'Quitar acceso', peligro: true })) {
      try {
        const m = S.miembros.find((x) => x.user_id === qm);
        await borrar('miembros', qm);
        if (m && S.invitados.some((i) => i.email.toLowerCase() === m.email)) await borrar('invitados', S.invitados.find((i) => i.email.toLowerCase() === m.email).email);
        pintar();
      } catch (err) { aviso(err.message, 'error'); }
    }
  };
}

// ---------------- Service worker ----------------
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

iniciar().catch((e) => {
  console.error(e);
  $('#app').innerHTML = `<div class="pantalla-centro"><p>No pude cargar los datos: ${esc(e.message)}</p><button class="btn" onclick="location.reload()">Reintentar</button></div>`;
});
