from pathlib import Path
p=Path('apps/web/src/App.tsx');s=p.read_text(encoding='utf-8');s=s.replace('import type { ListingInput, RequestInput } from "@workspace/shared"','import { subcategories, priceLabel, type ListingInput, type RequestInput } from "@workspace/shared"\nimport { Workspace,WorkspaceLinks,SupplierPage,RecoveryPage } from "./commerce-ui"\nimport { LegalPage } from "./legal-page"')
s=s.replace('  | "no-encontrado"','  | "workspace"\n  | "supplier"\n  | "recovery"\n  | "verify"\n  | "legal"\n  | "no-encontrado"')
s=s.replace('const money = (n: number) =>','const money = (n: number | null) =>')
s=s.replace('maximumFractionDigits: 2 }).format(n)', 'maximumFractionDigits: 2 }).format(n ?? 0)')
s=s.replace('      : paths[location.pathname] || "no-encontrado"','''      : location.pathname.startsWith('/mi-espacio/') ? 'workspace' : location.pathname.startsWith('/proveedores/') ? 'supplier' : location.pathname==='/recuperar' ? 'recovery' : location.pathname==='/verificar' ? 'verify' : ['/terminos','/privacidad','/reclamaciones'].includes(location.pathname) ? 'legal' : paths[location.pathname] || 'no-encontrado' ''')
s=s.replace('  const [sort, setSort] = useState("recent")','''  const [sort, setSort] = useState("recent")
  const [subcat,setSubcat]=useState(''),[species,setSpecies]=useState(''),[process,setProcess]=useState('')
  const [catalogPage,setCatalogPage]=useState(1),[catalog,setCatalog]=useState<{items:Listing[];total:number}>({items:[],total:0}),[catalogError,setCatalogError]=useState(''),[catalogLoading,setCatalogLoading]=useState(false)
  useEffect(()=>{setCatalogPage(1)},[category,query,region,sort,subcat,species,process])
  useEffect(()=>{
    if(page!=='catalogo')return
    let active=true;setCatalogLoading(true)
    const timer=setTimeout(()=>{
      const p=new URLSearchParams({page:String(catalogPage),limit:'12',q:query,category,region,sort:sort==='title'?'title':'recent',subcategory:subcat,species,process})
      api<{items:Listing[];total:number}>('/catalog?'+p).then(r=>{if(active){setCatalog(r);setCatalogError('')}}).catch(e=>{if(active)setCatalogError(e.message)}).finally(()=>{if(active)setCatalogLoading(false)})
    },200)
    return()=>{active=false;clearTimeout(timer)}
  },[page,catalogPage,category,query,region,sort,subcat,species,process])''')
s=s.replace('  const filtered = items\n', '  const filtered = (page===\'catalogo\'?catalog.items:items)\n')
s=s.replace('`${filtered.length} anuncios disponibles · precios en USD`','`${page===\'catalogo\'?catalog.total:filtered.length} anuncios disponibles · precios en USD`')
needle='''                  <span className="eyebrow">'''
# Catalog extended filters before clear control.
s=s.replace('''                      Limpiar filtros''','''                      Limpiar filtros''')
s=s.replace('''              <div className="listing-grid">''','''              {page==='catalogo'&&<div className="catalog-extra-filters"><label>Subcategoría<select aria-label="Subcategoría" value={subcat} onChange={e=>setSubcat(e.target.value)}><option value="">Todas</option>{(category?subcategories[category]:[]).map(v=><option key={v}>{v}</option>)}</select></label>{category==='cafe'&&<><label>Especie<select aria-label="Especie" value={species} onChange={e=>setSpecies(e.target.value)}><option value="">Todas</option><option>Arábica</option><option>Robusta</option></select></label><label>Proceso<select aria-label="Proceso" value={process} onChange={e=>setProcess(e.target.value)}><option value="">Todos</option>{['Lavado','Natural','Honey','Otro'].map(v=><option key={v}>{v}</option>)}</select></label></>}{catalogLoading&&<span role="status">Buscando en todo el catálogo…</span>}{catalogError&&<p className="form-error" role="alert">{catalogError}</p>}</div>}
              <div className="listing-grid">''')
a=s.index('                      <div className="price">');b=s.index('                      <div className="seller">',a);block=s[a:b];i=block.index('                        <button');block='''                      <div className="price"><strong className="price-label">{priceLabel(item)}</strong>
'''+block[i:];s=s[:a]+block+s[b:]
s=s.replace('''              {!loading && !error && !shown.length && (''','''              {page==='catalogo'&&<div className="pagination"><button className="btn outline" disabled={catalogPage===1||catalogLoading} onClick={()=>setCatalogPage(p=>p-1)}>Anterior</button><span>Página {catalogPage} de {Math.max(1,Math.ceil(catalog.total/12))}</span><button className="btn outline" disabled={catalogPage*12>=catalog.total||catalogLoading} onClick={()=>setCatalogPage(p=>p+1)}>Siguiente</button></div>}
              {!loading && !error && !catalogLoading && !shown.length && (''')
s=s.replace('    setCategory(cat)\n', '    setCategory(cat)\n    setSubcat(\'\');setSpecies(\'\');setProcess(\'\')\n',1)
s=s.replace('''                    <span className="eyebrow">MI ESPACIO · {user.role}</span>''','''                    <span className="eyebrow">MI ESPACIO · {user.role}</span>''')
s=s.replace('''                <div className="panel-stats">''','''                <WorkspaceLinks user={user}/>
                <div className="panel-stats">''',1)
s=s.replace('''        {page === "admin" &&''','''        {page==='workspace'&&(privateGate||<Workspace user={user!} section={location.pathname.split('/')[2]||'cuenta'}/>)}
        {page==='supplier'&&<SupplierPage id={location.pathname.split('/')[2]||''}/>}
        {page==='recovery'&&<RecoveryPage/>}
        {page==='verify'&&<RecoveryPage verify/>}
        {page==='legal'&&<LegalPage page={location.pathname}/>}
        {page === "admin" &&''')
s=s.replace('''            <button onClick={() => setModal({ type: "guide" })}>''','''            <Link to="/terminos">Condiciones de uso</Link><Link to="/privacidad">Privacidad</Link><Link to="/reclamaciones">Atención de incidencias</Link>
            <button onClick={() => setModal({ type: "guide" })}>''')
# Link import currently has Navigate, useLocation...
s=s.replace('import { Navigate, useLocation, useNavigate }','import { Link, Navigate, useLocation, useNavigate }')
# Technical publishing fields and default values are delegated to reusable editor.
s=s.replace('import { LegalPage }','import { ListingFields, readListingFields } from "./listing-fields"\nimport { LegalPage }')
s=s.replace('''        price: Number(get("price")),''','''        price: get('priceKind')==='cotizar'?null:Number(get("price")),
        ...readListingFields(d),
        version:initial?.version,''')
s=s.replace('''      <form ref={formRef} className="publish-form" onSubmit={submit}>''','''      <form ref={formRef} className="publish-form" onSubmit={submit}>
        <ListingFields category={cat} initial={initial}/>''')
s=s.replace('''      Number(get("price")) <= 0 ||''','''      (get('priceKind')!=='cotizar'&&Number(get("price")) <= 0) ||''')
s=s.replace('''              required
              min="0.01"
              step="0.01"
              placeholder="0,00"''','''              min="0.01"
              step="0.01"
              placeholder="Dejar vacío para cotizar"''')
s=s.replace('''              description: get("description"),
            })''','''              description: get("description"),
              deadline:get('deadline')?new Date(get('deadline')).toISOString():null,
              quantityValue:get('quantityValue')?Number(get('quantityValue')):undefined,
              quantityUnit:get('quantityUnit')||undefined,
              budgetValue:get('budgetValue')?Number(get('budgetValue')):undefined,
            })''')
s=s.replace('''          ¿Qué buscas?''','''          ¿Qué buscas?''')
s=s.replace('''        <label>
          Detalles''','''        <div className="form-grid"><label>Cantidad numérica<input name="quantityValue" type="number" min="0.001" step="0.001"/></label><label>Unidad<input name="quantityUnit" maxLength={40}/></label><label>Presupuesto numérico (USD)<input name="budgetValue" type="number" min="0.01" step="0.01"/></label><label>Fecha límite<input name="deadline" type="datetime-local"/></label></div>
        <label>
          Detalles''')
p.write_text(s,encoding='utf-8')
p=Path('apps/web/src/real-market.tsx');s=p.read_text(encoding='utf-8-sig');s=s.replace('const money = (n: number) =>','const money = (n: number | null) =>').replace('maximumFractionDigits: 2 }).format(n)','maximumFractionDigits: 2 }).format(n ?? 0)');s=s.replace('import { api } from "./api"','import { api } from "./api"\nimport { priceLabel } from "@workspace/shared"\nimport { BusinessRequest,AdminOperations } from "./commerce-ui"')
s=s.replace('''                USD {money(item.price)}
                <span> / {item.unit}</span>''','''                {priceLabel(item)}''')
s=s.replace('''                  <strong>{item.seller}</strong>''','''                  <strong><Link to={'/proveedores/'+item.ownerId}>{item.seller}</Link></strong>''')
s=s.replace('''                  <small>
                    {item.own ? "Tu publicación" : "Productor o prestador"}
                  </small>''','''                  <small>{item.own?'Tu publicación':'Productor o prestador'} · Identidad: {item.verification||'sin_verificar'}</small>''')
s=s.replace('''                  <ContactForm
                    listingId={item.id}''','''                  <BusinessRequest item={item} user={user} onLogin={onLogin}/>
                  <ContactForm
                    listingId={item.id}''')
s=s.replace('''            <h2>Características y condiciones</h2>''','''            <h2>Características y condiciones</h2>
            <p className="notice">{item.stock===null?'Disponibilidad cuantitativa pendiente de confirmar':`Disponibilidad / capacidad: ${item.available} ${item.stockUnit} · mínimo ${item.minQuantity}`}. En servicios y alquileres, la capacidad se valida para las fechas del acuerdo.</p>
            {Object.keys(item.attributes||{}).length>0&&<div className="specs">{Object.entries(item.attributes||{}).map(([key,value])=><div key={key}><span>{key}</span><strong>{value}</strong></div>)}</div>}
            <p className="muted">Datos técnicos declarados por el anunciante. Solicita muestras o informes antes de acordar calidad. Verificar identidad comercial no certifica un lote.</p>''')
s=s.replace('''              <p className="muted">
                Verifica identidad''','''              <Link className="text-link" to={'/mi-espacio/soporte?oferta='+item.id}>Denunciar esta publicación</Link>
              <p className="muted">
                Verifica identidad''')
s=s.replace('''          ) : request.own ? (''','''          ) : request.own ? (''')
s=s.replace('''            <ContactForm
              requestId={id}''','''            <><Link className="btn primary" to={'/mi-espacio/negocios?solicitud='+id}>Enviar propuesta vinculada</Link><ContactForm
              requestId={id}''').replace('''              onSent={onSent}
            />
          )}''','''              onSent={onSent}
            /></>
          )}''')
s=s.replace('''        <button className="btn primary" disabled={busy}>
          {busy ? "Procesando…" : register ? "Crear mi cuenta" : "Entrar"}''','''        {register&&<label className="checkbox"><input type="checkbox" required name="policyAccepted"/>Acepto las <Link to="/terminos">condiciones</Link> y la <Link to="/privacidad">política de privacidad</Link>.</label>}
        <button className="btn primary" disabled={busy}>
          {busy ? "Procesando…" : register ? "Crear mi cuenta" : "Entrar"}''')
s=s.replace('body: JSON.stringify(Object.fromEntries(d)),','body: JSON.stringify({...Object.fromEntries(d),policyAccepted:d.get(\'policyAccepted\')===\'on\'}),',1)
s=s.replace('''      <button
        className="text-link auth-switch"''','''      <Link className="text-link auth-switch" to="/recuperar">Olvidé mi contraseña</Link>
      <button
        className="text-link auth-switch"''',1)
# block controls inside conversations
s=s.replace('''          <p>{i.message}</p>''','''          <p>{i.message}</p><button className="text-link" onClick={async()=>{try{const me=await api<User>('/auth/me');await api('/blocks/'+(i.senderId===me.id?i.recipientId:i.senderId),{method:'PUT'});await onRefresh()}catch(e){setError((e as Error).message)}}}>Bloquear interlocutor</button>''')
s=s.replace('''      <span className="eyebrow">ADMINISTRACIÓN</span>''','''      <AdminOperations/>
      <span className="eyebrow">ADMINISTRACIÓN</span>''')
p.write_text(s,encoding='utf-8')
