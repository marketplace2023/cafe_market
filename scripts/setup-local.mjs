import { existsSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
if(!existsSync('.env')) { const password=randomBytes(24).toString('hex');writeFileSync('.env',`POSTGRES_PASSWORD=${password}\nDATABASE_URL=postgresql://cafe:${password}@localhost:5436/cafemarket\nPORT=4001\nAPP_ORIGIN=http://localhost:5173\nNODE_ENV=development\n`);console.log('Configuración local creada en .env (ignorada por Git).') }
const result=spawnSync('docker',['compose','up','-d','--wait'],{stdio:'inherit'});if(result.status!==0)process.exit(result.status||1)
