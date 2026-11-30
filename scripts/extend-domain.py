from pathlib import Path
p=Path('apps/api/migrations/002_commerce.sql');p.write_text(p.read_text(encoding='utf-8-sig'),encoding='utf-8')
p=Path('packages/shared/src/index.ts');s=p.read_text(encoding='utf-8-sig');s=s.replace('  price: number\n','  price: number | null\n  priceKind?: "fijo" | "desde" | "negociable" | "cotizar"\n  stock?: number | null\n  minQuantity?: number\n  stockUnit?: string\n  available?: number | null\n  subcategory?: string\n  attributes?: Record<string, string | number>\n  version?: number\n  verification?: string\n');s=s.replace('  isDemo: boolean\n}', '  isDemo: boolean\n  deadline?: string | null\n}',1) if False else s
s=s.replace('    price: z.number().finite().positive().max(100000000),','''    price: z.number().finite().positive().max(100000000).multipleOf(0.01, 'El precio admite dos decimales').nullable(),
    priceKind: z.enum(['fijo','desde','negociable','cotizar']).default('fijo'),
    stock: z.number().finite().min(0).max(100000000).multipleOf(0.001).nullable().default(null),
    minQuantity: z.number().finite().positive().max(100000000).multipleOf(0.001).default(1),
    stockUnit: text(1,40).default('unidad'),
    subcategory: text(0,60).default(''),
    attributes: z.record(text(1,60),z.union([text(0,500),z.number().finite()])).default({}),
    version: z.number().int().positive().optional(),''')
s=s.replace('    const units: Record<Category, string[]> = {','''    if ((v.priceKind==='cotizar') !== (v.price===null)) add('Indica un precio o selecciona a cotizar')
    if(v.stock!==null && v.stock>0 && v.minQuantity>v.stock) add('El mínimo no puede superar la disponibilidad total')
    if(v.subcategory && !subcategories[v.category].includes(v.subcategory)) add('La subcategoría no corresponde a la oferta')
    if(v.category==='cafe') {
      if(!['Verde / almendra','Pergamino seco','Cereza','Tostado en grano','Molido'].includes(v.specs.Presentación)) add('Presentación de café inválida')
      if(!['Lavado','Natural','Honey','Otro'].includes(v.specs.Proceso)) add('Proceso de café inválido')
      const h=v.specs.Humedad
      if(h && h!=='No declarada' && (!/^\\d+(?:[.,]\\d+)?\\s*%?$/.test(h)||Number(h.replace('%','').replace(',','.'))>100)) add('Humedad inválida')
    }
    if(Object.values(v.specs).some(value=>/^\\s*-\\d/.test(value))) add('Las cantidades y características numéricas no pueden ser negativas')
    const a=v.attributes
    for(const [key,min,max]of [['moisture',0,100],['score',0,100],['harvestYear',2000,2100],['altitude',0,6000]] as const)if(a[key]!==undefined&&(typeof a[key]!=='number'||a[key]<min||a[key]>max))add('Valor inválido: '+key)
    if(a.species!==undefined&&!['Arábica','Robusta'].includes(String(a.species)))add('Especie inválida')
    const units: Record<Category, string[]> = {''')
s=s.replace('  description: text(20, 4000),\n})','''  description: text(20, 4000),
  deadline: z.iso.datetime().nullable().optional(),
  quantityValue:z.number().positive().multipleOf(0.001).optional(),
  quantityUnit:text(1,40).optional(),
  budgetValue:z.number().positive().multipleOf(0.01).optional(),
})''')
s+='''
export const subcategories: Record<Category,string[]> = {
 cafe:['verde','pergamino','cereza','tostado','molido'],semillas:['semillas','plantulas','viveros'],terrenos:['venta','alquiler'],servicios:['secado','beneficio','trilla','tueste','empaque','laboratorio','transporte','agronomia','cosecha','almacenamiento','mantenimiento','formacion','turismo','infraestructura'],equipos:['despulpadoras','tostadoras','molinos','laboratorio','barismo','herramientas'],insumos:['abonos','sustratos','empaques','cultivo']
}
export const moneySchema=z.number().finite().positive().max(100000000).multipleOf(0.01)
export const proposalSchema=z.object({listingId:z.uuid(),requestId:z.uuid().optional(),serviceRequestId:z.uuid().optional(),buyerId:z.uuid(),kind:z.enum(['producto','servicio','alquiler','muestra','visita']),quantity:z.number().positive().max(100000000).multipleOf(0.001),unitPrice:moneySchema,shippingPrice:z.number().min(0).max(100000000).multipleOf(0.01).default(0),validUntil:z.iso.datetime(),startsAt:z.iso.datetime().nullable().default(null),endsAt:z.iso.datetime().nullable().default(null),terms:text(10,4000),deliveryAddress:text(4,500),logisticsResponsible:text(2,200),expectedResult:text(0,2000).default('')}).superRefine((d,c)=>{if((d.startsAt===null)!==(d.endsAt===null)||d.startsAt&&d.endsAt&&d.endsAt<=d.startsAt)c.addIssue({code:'custom',message:'El período no es válido'});if(['servicio','alquiler','visita'].includes(d.kind)&&!d.startsAt)c.addIssue({code:'custom',message:'Indica inicio y fin del período'})})
export type Deal={id:string;listing_id:string;seller_id:string;buyer_id:string;kind:string;status:string;quantity:string;quantity_unit:string;unit_price:string;shipping_price:string;total:string;valid_until:string;starts_at:string|null;ends_at:string|null;terms:string;delivery_address:string;logistics_responsible:string;expected_result:string;outcome:string;title:string;buyer:string;seller:string;events:{status:string;note:string;created_at:string}[];documents:{id:string;filename:string}[]}
export type Notice={id:string;title:string;body:string;link:string;read_at:string|null;created_at:string}
export const priceLabel=(item:{price:number|null;priceKind?:string;unit:string})=>item.price===null?'Precio a consultar':(item.priceKind==='desde'?'Desde ':item.priceKind==='negociable'?'Negociable · ':'')+'USD '+new Intl.NumberFormat('es-VE',{maximumFractionDigits:2}).format(item.price)+' / '+item.unit
'''
p.write_text(s,encoding='utf-8')
