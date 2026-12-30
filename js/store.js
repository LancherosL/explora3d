// Acceso a datos: Supabase en producción, y un modo de prueba local (solo en localhost o con ?demo=1)
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const TABLAS = ['miembros', 'invitados', 'ajustes', 'clientes', 'rollos', 'pedidos', 'pagos',
  'impresiones', 'compras', 'mant_tareas', 'mant_registros', 'diario', 'cotizaciones'];
const PK = { miembros: 'user_id', invitados: 'email', ajustes: 'clave' };
const pkDe = (t) => PK[t] || 'id';
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now() + Math.random().toString(16).slice(2));

export function modoPrueba() {
  const h = location.hostname;
  return new URLSearchParams(location.search).has('demo') || h === 'localhost' || h === '127.0.0.1';
}

// ---------------- Supabase ----------------
class SupabaseStore {
  constructor() {
    this.modo = 'nube';
    this.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'explora3d-sesion' },
    });
    this.urlCache = {};
  }
  async usuario() {
    const { data } = await this.sb.auth.getSession();
    return data.session?.user || null;
  }
  async entrar(email, clave) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email: email.trim(), password: clave });
    if (error) throw traducirError(error);
    return data.user;
  }
  async crearCuenta(nombre, email, clave) {
    const { data, error } = await this.sb.auth.signUp({
      email: email.trim(), password: clave, options: { data: { nombre: nombre.trim() } },
    });
    if (error) throw traducirError(error);
    if (data.session) return data.user;
    return this.entrar(email, clave);
  }
  async salir() { await this.sb.auth.signOut(); }
  async cargarTodo() {
    const out = {};
    const res = await Promise.all(TABLAS.map((t) => this.sb.from(t).select('*')));
    res.forEach((r, i) => {
      if (r.error) throw traducirError(r.error);
      out[TABLAS[i]] = r.data || [];
    });
    return out;
  }
  async crear(tabla, fila) {
    const { data, error } = await this.sb.from(tabla).insert(fila).select().single();
    if (error) throw traducirError(error);
    return data;
  }
  async cambiar(tabla, id, cambios) {
    const { data, error } = await this.sb.from(tabla).update(cambios).eq(pkDe(tabla), id).select().single();
    if (error) throw traducirError(error);
    return data;
  }
  async borrar(tabla, id) {
    const { error } = await this.sb.from(tabla).delete().eq(pkDe(tabla), id);
    if (error) throw traducirError(error);
  }
  async guardarAjuste(clave, valor) {
    const { data, error } = await this.sb.from('ajustes').upsert({ clave, valor, updated_at: new Date().toISOString() }).select().single();
    if (error) throw traducirError(error);
    return data;
  }
  async subirFoto(blob, carpeta) {
    const ruta = `${carpeta}/${uid()}.jpg`;
    const { error } = await this.sb.storage.from('fotos').upload(ruta, blob, { contentType: 'image/jpeg', upsert: false });
    if (error) throw traducirError(error);
    return ruta;
  }
  async urlsFotos(rutas) {
    const faltan = rutas.filter((r) => r && !this.urlCache[r]);
    if (faltan.length) {
      const { data, error } = await this.sb.storage.from('fotos').createSignedUrls(faltan, 60 * 60 * 6);
      if (!error) for (const x of data || []) if (x.signedUrl) this.urlCache[x.path] = x.signedUrl;
    }
    return Object.fromEntries(rutas.map((r) => [r, this.urlCache[r]]));
  }
  async borrarFotos(rutas) {
    if (rutas.length) await this.sb.storage.from('fotos').remove(rutas);
  }
}

function traducirError(e) {
  const m = String(e?.message || e || '');
  let t = m;
  if (/Invalid login credentials/i.test(m)) t = 'Correo o contraseña incorrectos.';
  else if (/Database error saving new user|EXPLORA3D_NO_INVITADA/i.test(m)) t = 'Ese correo no está invitado. Pídele a quien ya tiene cuenta que lo agregue en Ajustes.';
  else if (/already registered|already been registered/i.test(m)) t = 'Ese correo ya tiene cuenta. Entra con tu contraseña.';
  else if (/Password should be at least|weak/i.test(m)) t = 'La contraseña es muy corta: usa al menos 8 caracteres.';
  else if (/Email not confirmed/i.test(m)) t = 'El correo no quedó confirmado. Hay que apagar la confirmación de correo en Supabase (Authentication > Sign In / Providers > Email).';
  else if (/sending confirmation|Error sending/i.test(m)) t = 'Supabase intentó mandar un correo de confirmación y no pudo. Hay que apagar "Confirm email" en Supabase (Authentication > Sign In / Providers > Email).';
  else if (/Failed to fetch|NetworkError|network/i.test(m)) t = 'Sin conexión. Revisa el internet y vuelve a intentar.';
  else if (/row-level security|permission denied/i.test(m)) t = 'Tu cuenta todavía no tiene acceso a los datos del negocio.';
  const err = new Error(t); err.original = m; return err;
}

// ---------------- Modo prueba (localStorage) ----------------
class LocalStore {
  constructor(semilla) {
    this.modo = 'prueba';
    this.clave = 'explora3d-prueba';
    this.fotos = {};
    let d = null;
    try { d = JSON.parse(localStorage.getItem(this.clave)); } catch { d = null; }
    if (!d) { d = semilla(); localStorage.setItem(this.clave, JSON.stringify(d)); }
    this.d = d;
  }
  _g() { localStorage.setItem(this.clave, JSON.stringify(this.d)); }
  async usuario() { return this.d.sesion ? { id: this.d.sesion, email: this.d.miembros.find((m) => m.user_id === this.d.sesion)?.email } : null; }
  async entrar(email) {
    const m = this.d.miembros.find((x) => x.email === email.trim().toLowerCase());
    if (!m) throw new Error('Correo o contraseña incorrectos.');
    this.d.sesion = m.user_id; this._g(); return { id: m.user_id, email: m.email };
  }
  async crearCuenta(nombre, email) {
    const e = email.trim().toLowerCase();
    if (this.d.miembros.some((m) => m.email === e)) throw new Error('Ese correo ya tiene cuenta. Entra con tu contraseña.');
    const inv = this.d.invitados.find((i) => i.email === e);
    if (!inv && this.d.miembros.length) throw new Error('Ese correo no está invitado. Pídele a quien ya tiene cuenta que lo agregue en Ajustes.');
    const m = { user_id: uid(), email: e, nombre: nombre || inv?.nombre, rol: this.d.miembros.length ? 'miembro' : 'duena', created_at: new Date().toISOString() };
    this.d.miembros.push(m); this.d.sesion = m.user_id; this._g(); return { id: m.user_id, email: e };
  }
  async salir() { this.d.sesion = null; this._g(); }
  async cargarTodo() {
    const out = {};
    for (const t of TABLAS) out[t] = JSON.parse(JSON.stringify(this.d[t] || []));
    return out;
  }
  async crear(tabla, fila) {
    const pk = pkDe(tabla);
    const f = { created_at: new Date().toISOString(), created_by: this.d.sesion, ...fila };
    if (!f[pk]) f[pk] = uid();
    this.d[tabla] = this.d[tabla] || [];
    if (this.d[tabla].some((x) => x[pk] === f[pk])) throw new Error('Ya existe.');
    this.d[tabla].push(f); this._g(); return JSON.parse(JSON.stringify(f));
  }
  async cambiar(tabla, id, cambios) {
    const pk = pkDe(tabla);
    const f = (this.d[tabla] || []).find((x) => x[pk] === id);
    if (!f) throw new Error('No se encontró.');
    Object.assign(f, cambios); this._g(); return JSON.parse(JSON.stringify(f));
  }
  async borrar(tabla, id) {
    const pk = pkDe(tabla);
    this.d[tabla] = (this.d[tabla] || []).filter((x) => x[pk] !== id); this._g();
  }
  async guardarAjuste(clave, valor) {
    const f = this.d.ajustes.find((a) => a.clave === clave);
    if (f) f.valor = valor; else this.d.ajustes.push({ clave, valor });
    this._g(); return { clave, valor };
  }
  async subirFoto(blob, carpeta) {
    const ruta = `${carpeta}/${uid()}.jpg`;
    this.fotos[ruta] = URL.createObjectURL(blob);
    return ruta;
  }
  async urlsFotos(rutas) {
    return Object.fromEntries(rutas.map((r) => [r, this.fotos[r] || '']));
  }
  async borrarFotos(rutas) { for (const r of rutas) delete this.fotos[r]; }
}

export function crearStore(semilla) {
  if (modoPrueba()) return new LocalStore(semilla);
  if (!window.supabase) throw new Error('No se pudo cargar la conexión con la base de datos. Recarga la página.');
  return new SupabaseStore();
}
