from pathlib import Path
p=Path('apps/api/src/commerce.ts');s=p.read_text(encoding='utf-8');s=s.replace("if(l.owner_id===u.id)throw conflict('Esta es tu propia publicación');", "if(l.owner_id===u.id)throw conflict('Esta es tu propia publicación');if(d.kind==='muestra'&&l.category!=='cafe'||d.kind==='visita'&&l.category!=='terrenos')throw conflict('Solicitud no disponible para esta categoría');")
s=s.replace("if(d.kind==='servicio'&&l.category!=='servicios'||d.kind==='alquiler'&&!['terrenos','equipos'].includes(l.category))throw conflict('La operación no corresponde a esta oferta')", """const allowed=l.category==='servicios'?['servicio']:l.category==='cafe'?['producto','muestra']:l.category==='terrenos'?(l.specs.Operación==='Alquiler'?['alquiler','visita']:['producto','visita']):l.category==='equipos'&&l.unit==='día de alquiler'?['alquiler']:['producto']
  if(!allowed.includes(d.kind))throw conflict('La operación no corresponde a esta oferta')""")
s=s.replace("   status='aceptada';", """   if(deal.request_id){const {rows:[r]}=await tx.query("SELECT id FROM requests WHERE id=$1 AND status='activo' AND (deadline IS NULL OR deadline>now()) FOR UPDATE",[deal.request_id]);if(!r)throw conflict('La solicitud de compra ya fue cerrada o adjudicada')}
   if(deal.service_request_id){const {rows:[r]}=await tx.query("SELECT id FROM service_requests WHERE id=$1 AND status<>'cerrada' FOR UPDATE",[deal.service_request_id]);if(!r)throw conflict('Esta solicitud ya tiene un acuerdo aceptado')}
   status='aceptada';""")
p.write_text(s,encoding='utf-8')
