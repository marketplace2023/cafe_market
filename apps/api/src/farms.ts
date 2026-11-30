import { Hono } from 'hono'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { HTTPException } from 'hono/http-exception'
import { states } from '@workspace/shared'
import { producer,type AppEnv } from './auth.js'
import { query } from './db/connection.js'
import { json,uuid,notFound } from './helpers.js'
export const farms = new Hono<AppEnv>()
const schema=z.object({name:z.string().trim().min(3).max(150),location:z.string().trim().max(150).refine(v=>states.some(s=>v.endsWith(', '+s)),'Selecciona una localidad y estado de Venezuela'),area:z.number().positive().max(1000000).multipleOf(.001),altitude:z.number().int().min(0).max(6000).nullable(),description:z.string().trim().min(20).max(3000),access:z.string().trim().min(4).max(500),water:z.string().trim().min(4).max(500),privateAddress:z.string().trim().min(4).max(500),documents:z.array(z.uuid()).max(5).default([])})
farms.get('/me/farms',async c=>{const u=producer(c);return c.json(await query('SELECT * FROM farms WHERE owner_id=$1 ORDER BY created_at DESC',[u.id]))})
for(const method of ['post','put'] as const)farms[method](method==='post'?'/me/farms':'/me/farms/:id',async c=>{
 const u=producer(c),d=await json(c,schema),id=method==='post'?randomUUID():uuid(c.req.param('id')!);
 if(method==='put'&&!(await query('SELECT id FROM farms WHERE id=$1 AND owner_id=$2',[id,u.id])).length)throw notFound()
 for(const doc of d.documents)if(!(await query('SELECT id FROM documents WHERE id=$1 AND owner_id=$2',[doc,u.id])).length)throw new HTTPException(400,{message:'Documento no disponible'})
 await query(`INSERT INTO farms(id,owner_id,name,location,area,altitude,description,access,water,private_address,documents) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(id) DO UPDATE SET name=$3,location=$4,area=$5,altitude=$6,description=$7,access=$8,water=$9,private_address=$10,documents=$11,updated_at=now()`,[id,u.id,d.name,d.location,d.area,d.altitude,d.description,d.access,d.water,d.privateAddress,JSON.stringify(d.documents)]);return c.json({id},method==='post'?201:200)
})
farms.get('/farms/:id',async c=>{const id=uuid(c.req.param('id'));const [row]=await query("SELECT f.id,f.owner_id,f.name,f.location,f.area,f.altitude,f.description,f.access,f.water FROM farms f JOIN users u ON u.id=f.owner_id WHERE f.id=$1 AND u.status='activo'",[id]);if(!row)throw notFound();return c.json(row)})
export async function validateFarm(attributes:Record<string,string|number>,owner:string){if(!attributes.farmId)return;if(typeof attributes.farmId!=='string'||!z.uuid().safeParse(attributes.farmId).success||!(await query('SELECT id FROM farms WHERE id=$1 AND owner_id=$2',[attributes.farmId,owner])).length)throw new HTTPException(400,{message:'Selecciona una finca de tu cuenta'})}
