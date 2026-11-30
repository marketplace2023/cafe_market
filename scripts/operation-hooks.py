from pathlib import Path
p=Path('apps/api/src/app.ts');s=p.read_text(encoding='utf-8-sig');s=s.replace('export const app = new Hono<AppEnv>()', '''import { runtime } from './runtime.js'
import { inMaintenance } from './maintenance.js'
export const app = new Hono<AppEnv>()''');a=s.index('  if(process.env.MAINTENANCE_MODE');b=s.index('  c.header("Cache-Control"',a);s=s[:a]+'''  if(inMaintenance()&&!['GET','HEAD','OPTIONS'].includes(c.req.method))throw new HTTPException(503,{message:'El sitio está en mantenimiento. Intenta más tarde.'})
''' +s[b:]
s=s.replace('''  c.set("user", await loadSession(c))
  await next()''','''  c.set("user", await loadSession(c))
  const requestId=randomUUID();c.header('X-Request-ID',requestId)
  runtime.requests++;const start=Date.now();const write=!['GET','HEAD','OPTIONS'].includes(c.req.method)
  if(write)runtime.activeWrites++
  try{await next()}finally{if(write)runtime.activeWrites--;if(c.res.status>=500){runtime.failures++;console.error(JSON.stringify({event:'request_failed',requestId,path:c.req.path,method:c.req.method,status:c.res.status,durationMs:Date.now()-start}))}}''')
s=s.replace('console.error("API error:", e)', "console.error(JSON.stringify({event:'api_error',code:(e as {code?:string}).code||'internal'}))")
p.write_text(s,encoding='utf-8')
p=Path('apps/api/src/routes.ts');s=p.read_text(encoding='utf-8');s=s.replace('export const routes = new Hono<AppEnv>()', "import { runtime } from './runtime.js'\nimport { inMaintenance } from './maintenance.js'\nexport const routes = new Hono<AppEnv>()").replace('return c.json({ status: "ok", database: "postgresql" })','return c.json({ status: "ok", database: "postgresql",maintenance:inMaintenance(),activeWrites:runtime.activeWrites })');p.write_text(s,encoding='utf-8')
p=Path('apps/api/src/services.ts');s=p.read_text(encoding='utf-8');s=s.replace('let sending=false',"import { inMaintenance } from './maintenance.js'\nlet sending=false").replace(' if(sending)return;', ' if(sending||inMaintenance())return;');p.write_text(s,encoding='utf-8')
p=Path('apps/api/src/platform.ts');s=p.read_text(encoding='utf-8');s=s.replace("export const platform=new Hono<AppEnv>()", "import { runtime } from './runtime.js'\nexport const platform=new Hono<AppEnv>()\nplatform.get('/admin/operations',async c=>{admin(c);return c.json({...runtime,mail:await query(\"SELECT status,count(*)::int AS count FROM mail_outbox GROUP BY status\"),tickets:await query(\"SELECT status,count(*)::int AS count FROM tickets GROUP BY status\")})})\nplatform.post('/admin/mail/:id/retry',async c=>{admin(c);await query(\"UPDATE mail_outbox SET status='pendiente',attempts=0,next_attempt_at=now() WHERE id=$1 AND status='fallido'\",[uuid(c.req.param('id'))]);return c.json({ok:true})})")
p.write_text(s,encoding='utf-8')
