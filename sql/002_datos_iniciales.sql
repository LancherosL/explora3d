-- Ajustes iniciales del negocio (todo editable en la app)
insert into public.ajustes (clave, valor) values ('negocio', '{
  "meta_defecto": 1000,
  "metas": {"2027-01": 1000},
  "horas_maquina_mes": 300,
  "luz": {"factura_total": null, "factura_kwh": null, "precio_kwh_defecto": 0.08},
  "watts": {"PLA": 95, "PETG": 140, "otro": 120},
  "costo_kg_defecto": 25,
  "purga_pct": 10,
  "desgaste": {"precio_impresora": 700, "vida_horas": 5000, "repuestos_hora": 0.10},
  "tarifa_trabajo_hora": 20,
  "tarifa_diseno_hora": 30,
  "margen_sugerido_pct": 60,
  "margen_premium_pct": 120,
  "falla_pct": 10,
  "pedido_minimo": 15,
  "extras": {"nfc": 0.60, "platos": 0, "empaque": 1.00},
  "gramos_previos": 0,
  "inicio_impresora": "2026-12-13"
}'::jsonb)
on conflict (clave) do nothing;

-- Plan de mantenimiento de la A1 Combo con AMS Lite (del plan de Laura, dic 2026)
insert into public.mant_tareas (grupo, nombre, detalle, unidad, cada, desde, orden) values
('semanal', 'Revisión semanal (5 min)',
 'Limpia los dos ventiladores del cabezal con pinzas y paño seco.
Vacía y limpia la zona de purga si hay acumulación.
Mira los tubos PTFE del AMS Lite: sin dobleces, sin desgaste y bien encajados.
Aspira las migas de plástico alrededor de la impresora, sin meter la aspiradora en el cabezal.',
 'semanas', 1, '2026-12-27', 1),
('mensual', 'Revisión mensual (20 a 30 min)',
 'Limpia el riel X con pinzas y paño sin pelusa, pon una capa fina de ACEITE y mueve el cabezal de lado a lado.
Haz lo mismo en los rieles Y, a ambos lados, y mueve la cama hacia adelante y atrás.
Con la boquilla fría, quita la funda de silicona, limpia el hotend y el conjunto calefactor con paño sin pelusa y alcohol. Vuelve a poner la funda.
Revisa cables, correas a la vista, funda de silicona y limpiador de boquilla. Las correas solo se tensan cuando la impresora avise por HMS.',
 'meses', 1, '2026-12-03', 2),
('trimestral', 'Grasa en tornillos Z y aceite en poleas',
 'Pon GRASA en la zona de trabajo de los dos tornillos Z y sube y baja el eje X a mano para repartirla.
Una gota de ACEITE en las poleas X e Y.',
 'meses', 3, '2026-12-13', 3),
('rollos', 'Revisar la cuchilla cortadora de filamento', 'Cada 3 rollos de PLA/PETG.', 'rollos', 3, '2026-12-13', 4),
('rollos', 'Limpiar boquilla y engranaje del extrusor', 'Cada 5 rollos.', 'rollos', 5, '2026-12-13', 5),
('rollos', 'Cambiar tubos PTFE si muestran desgaste', 'Cada 6 rollos.', 'rollos', 6, '2026-12-13', 6);
