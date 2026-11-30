from pathlib import Path
p=Path('apps/web/src/App.tsx');s=p.read_text(encoding='utf-8').replace('      price: initial.price,','      price: initial.price ?? "",');p.write_text(s,encoding='utf-8')
p=Path('apps/api/src/platform.ts');s=p.read_text(encoding='utf-8-sig');s=s.replace("export const platform=new Hono<AppEnv>()",'''export const platform=new Hono<AppEnv>()
platform.get('/public-config',c=>c.json({operator:process.env.OPERATOR_NAME||'CaféMarket · entorno local',support:process.env.SUPPORT_EMAIL||'',reviewed:process.env.LEGAL_REVIEWED==='true'}))
platform.post('/auth/accept-policy',async c=>{const u=requireUser(c);await query("UPDATE users SET policy_version='2026-11-27',policy_accepted_at=now() WHERE id=$1",[u.id]);return c.json({ok:true})})
platform.get('/me/export',async c=>{const u=requireUser(c);c.header('Content-Disposition','attachment; filename="mis-datos-cafemarket.json"');return c.json({account:u,profile:(await query('SELECT * FROM business_profiles WHERE owner_id=$1',[u.id]))[0]||null,listings:await query('SELECT * FROM listings WHERE owner_id=$1',[u.id]),requests:await query('SELECT * FROM requests WHERE owner_id=$1',[u.id]),deals:await query('SELECT * FROM deals WHERE buyer_id=$1 OR seller_id=$1',[u.id]),inquiries:await query('SELECT * FROM inquiries WHERE sender_id=$1 OR recipient_id=$1',[u.id]),tickets:await query('SELECT * FROM tickets WHERE reporter_id=$1',[u.id])})})''')
s=s.replace("SELECT p.owner_id,p.business_name,p.description,p.coverage,p.verification,", "SELECT u.id AS owner_id,COALESCE(p.business_name,u.name) AS business_name,COALESCE(p.description,'') AS description,COALESCE(p.coverage,'') AS coverage,COALESCE(p.verification,'sin_verificar') AS verification,")
s=s.replace('FROM business_profiles p JOIN users u ON u.id=p.owner_id WHERE p.owner_id=$1', 'FROM users u LEFT JOIN business_profiles p ON u.id=p.owner_id WHERE u.id=$1')
p.write_text(s,encoding='utf-8')
p=Path('packages/shared/src/index.ts');s=p.read_text(encoding='utf-8');s=s.replace('  role: z.enum(["comprador", "productor"]).default("comprador"),', '''  role: z.enum(["comprador", "productor"]).default("comprador"),
  policyAccepted:z.literal(true, 'Debes aceptar las condiciones y privacidad'),''');s=s.replace("['altitude',0,6000]","['altitude',0,6000],['germination',0,100]");p.write_text(s,encoding='utf-8')
p=Path('apps/api/src/routes.ts');s=p.read_text(encoding='utf-8');s=s.replace('INSERT INTO users(id,name,email,password_hash,phone,role) VALUES($1,$2,$3,$4,$5,$6)',"INSERT INTO users(id,name,email,password_hash,phone,role,policy_version,policy_accepted_at) VALUES($1,$2,$3,$4,$5,$6,'2026-11-27',now())");p.write_text(s,encoding='utf-8')
p=Path('apps/api/src/create-admin.ts');s=p.read_text(encoding='utf-8-sig').replace('  name: process.env.ADMIN_NAME','  policyAccepted:true,\n  name: process.env.ADMIN_NAME');p.write_text(s,encoding='utf-8')
p=Path('apps/api/src/index.ts');s=p.read_text(encoding='utf-8-sig');s=s.replace('const server = serve', '''import { checkProduction } from './production.js'
import { deliverMail } from './services.js'
await checkProduction()
const mailTimer=setInterval(()=>{void deliverMail().catch(()=>console.error('Mail worker failed'))},15000);mailTimer.unref()
const server = serve''');p.write_text(s,encoding='utf-8')
p=Path('docker-compose.yml');s=p.read_text(encoding='utf-8-sig').replace('volumes:\n  cafe_postgres:', '''  mailpit:
    image: axllent/mailpit:v1.27
    ports:
      - '127.0.0.1:1025:1025'
      - '127.0.0.1:8025:8025'
volumes:
  cafe_postgres:''');p.write_text(s,encoding='utf-8')
