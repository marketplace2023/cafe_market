from pathlib import Path
p=Path('apps/api/src/services.ts');s=p.read_text(encoding='utf-8-sig').replace('assertNotBlocked(a:string,b:string)', 'assertNotBlocked(a:string,b:string,db:pg.Pool|pg.PoolClient=pool)').replace("const {rows}=await pool.query('SELECT 1 FROM blocks", "const {rows}=await db.query('SELECT 1 FROM blocks");p.write_text(s,encoding='utf-8')
p=Path('apps/api/src/commerce.ts');s=p.read_text(encoding='utf-8-sig').replace('await assertNotBlocked(deal.buyer_id,deal.seller_id)', 'await assertNotBlocked(deal.buyer_id,deal.seller_id,tx)');p.write_text(s,encoding='utf-8')
p=Path('apps/api/src/routes.ts');s=p.read_text(encoding='utf-8').replace('await assertNotBlocked(u.id,row.owner_id)', 'await assertNotBlocked(u.id,row.owner_id,tx)');p.write_text(s,encoding='utf-8')
p=Path('apps/api/src/api.test.ts');s=p.read_text(encoding='utf-8-sig');# common helper injecting accepted terms
s=s.replace('body: body === undefined ? undefined : JSON.stringify(body),', 'body: body === undefined ? undefined : JSON.stringify(path === "/auth/register" ? {...body as object,policyAccepted:true} : body),');p.write_text(s,encoding='utf-8')
p=Path('apps/web/tests/marketplace.spec.ts');s=p.read_text(encoding='utf-8-sig').replace('data: { name, email, password, role },','data: { name, email, password, role,policyAccepted:true },');s=s.replace('''  await dialog.getByRole("button", { name: "Crear mi cuenta" }).click()''','''  await dialog.getByRole('checkbox').check()
  await dialog.getByRole("button", { name: "Crear mi cuenta" }).click()''');# structured listing stock required
s=s.replace('''  await dialog.getByLabel("Precio en USD").fill("0.5")''','''  await dialog.getByLabel("Precio en USD").fill("0.5")
  await dialog.getByLabel('Capacidad por período',{exact:true}).fill('500')''')
p.write_text(s,encoding='utf-8')
