// Ayudas de interfaz
import { n, parseISO, hoyISO, diasEntre } from './calc.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmtPlata = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'CAD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtNum = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
export const plata = (v) => fmtPlata.format(n(v));
export const plata0 = (v) => (n(v) < 0 ? '-$' : '$') + new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Math.abs(Math.round(n(v))));
export const num = (v) => fmtNum.format(n(v));
export const gramos = (v) => `${fmtNum.format(Math.round(n(v)))} g`;
export const horas = (v) => {
  const h = n(v);
  const hh = Math.floor(h); const mm = Math.round((h - hh) * 60);
  if (hh === 0) return `${mm} min`;
  return mm ? `${hh} h ${mm} min` : `${hh} h`;
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const fecha = (iso) => {
  if (!iso) return '';
  const d = parseISO(iso);
  const y = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : '';
  return `${d.getDate()} ${MESES[d.getMonth()]}${y}`;
};
export const nombreMes = (mes) => {
  const [y, m] = mes.split('-').map(Number);
  return `${MESES_L[m - 1]} ${y}`;
};
export const cuandoRelativo = (iso) => {
  const d = diasEntre(hoyISO(), iso);
  if (d === 0) return 'hoy';
  if (d === 1) return 'mañana';
  if (d === -1) return 'ayer';
  if (d < 0) return `hace ${-d} días`;
  return `en ${d} días`;
};

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---------- Avisos cortos ----------
let tToast;
export function aviso(texto, tipo = '') {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.className = `toast show ${tipo}`;
  el.textContent = texto;
  clearTimeout(tToast);
  tToast = setTimeout(() => { el.className = 'toast'; }, tipo === 'error' ? 5000 : 2600);
}

// ---------- Hoja inferior (formularios) ----------
export function abrirHoja(titulo, cuerpoHTML, { alAbrir, ancha } = {}) {
  cerrarHoja();
  const fondo = document.createElement('div');
  fondo.className = 'hoja-fondo';
  fondo.innerHTML = `<div class="hoja ${ancha ? 'ancha' : ''}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
    <div class="hoja-cab"><h2>${esc(titulo)}</h2><button class="btn-icono" data-cerrar aria-label="Cerrar">✕</button></div>
    <div class="hoja-cuerpo">${cuerpoHTML}</div></div>`;
  document.body.appendChild(fondo);
  document.body.classList.add('con-hoja');
  fondo.addEventListener('click', (e) => {
    if (e.target === fondo || e.target.closest('[data-cerrar]')) cerrarHoja();
  });
  requestAnimationFrame(() => fondo.classList.add('abierta'));
  const hoja = $('.hoja', fondo);
  if (alAbrir) alAbrir(hoja);
  return hoja;
}
export function cerrarHoja() {
  $$('.hoja-fondo').forEach((x) => x.remove());
  document.body.classList.remove('con-hoja');
}

export function confirmar(texto, { si = 'Sí', no = 'Cancelar', peligro = false } = {}) {
  return new Promise((resolve) => {
    const fondo = document.createElement('div');
    fondo.className = 'dialogo-fondo';
    fondo.innerHTML = `<div class="dialogo" role="alertdialog"><p>${esc(texto)}</p>
      <div class="fila-botones"><button class="btn" data-r="no">${esc(no)}</button>
      <button class="btn ${peligro ? 'peligro' : 'primario'}" data-r="si">${esc(si)}</button></div></div>`;
    document.body.appendChild(fondo);
    fondo.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (!b && e.target !== fondo) return;
      fondo.remove();
      resolve(b?.dataset.r === 'si');
    });
  });
}

// ---------- Formularios ----------
export function leerForm(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else if (el.type === 'file') continue;
    else o[el.name] = el.value;
  }
  return o;
}

export const campo = (etq, html, ayuda = '') =>
  `<label class="campo"><span class="etq">${esc(etq)}</span>${html}${ayuda ? `<small>${ayuda}</small>` : ''}</label>`;
export const input = (name, valor = '', attrs = '') =>
  `<input name="${name}" value="${esc(valor ?? '')}" ${attrs}>`;
export const inputNum = (name, valor = '', attrs = '') =>
  `<input name="${name}" type="text" inputmode="decimal" autocomplete="off" value="${valor === null || valor === undefined ? '' : esc(String(valor).replace('.', ','))}" ${attrs}>`;
export const select = (name, opciones, valor, attrs = '') =>
  `<select name="${name}" ${attrs}>${opciones.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(valor ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
export const area = (name, valor = '', attrs = '') => `<textarea name="${name}" rows="3" ${attrs}>${esc(valor ?? '')}</textarea>`;

// ---------- Fotos ----------
export async function comprimirFoto(file, max = 1600, calidad = 0.8) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', calidad));
  } finally { URL.revokeObjectURL(url); }
}

export function descargar(blob, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
