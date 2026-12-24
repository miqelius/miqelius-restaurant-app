import { db, reply, body } from '../lib/server-db.js';
export default async function handler(req,res) {
  if (req.method !== 'POST') return reply(res,405,{error:'Method not allowed'});
  try {
    const input=await body(req);
    const name=String(input.customerName||'').trim().slice(0,80);
    const phone=String(input.customerPhone||'').trim().slice(0,30);
    const orderType=['take','delivery','dine_in'].includes(input.orderType)?input.orderType:'take';
    const address=String(input.deliveryAddress||'').trim().slice(0,250);
    const notes=String(input.notes||'').trim().slice(0,500);
    const channel=['whatsapp','viber','messenger','phone'].includes(input.contactChannel)?input.contactChannel:'whatsapp';
    const visitAt=new Date(input.visitAt);
    const items=Array.isArray(input.items)?input.items:[];
    if(name.length<2 || phone.length<6 || !Number.isFinite(visitAt.getTime()) || visitAt.getTime()<=Date.now()) return reply(res,400,{error:'Please check the name, phone and pickup time'});
    if(orderType==='delivery' && address.length<4) return reply(res,400,{error:'Delivery address is required'});
    if(!items.length || items.length>40) return reply(res,400,{error:'Your cart is empty or too large'});
    const ids=[...new Set(items.map(x=>String(x.id||'')))];
    const products=await db().query('SELECT id,names,price FROM public.products WHERE id=ANY($1::text[]) AND is_active=true',[ids]);
    const map=new Map(products.map(p=>[p.id,p]));
    if(map.size!==ids.length) return reply(res,400,{error:'One or more menu items are unavailable'});
    let total=0;
    const normalized=[];
    for(const item of items) {
      const id=String(item.id),qty=Number(item.quantity),product=map.get(id);
      if(!Number.isInteger(qty)||qty<1||qty>99) return reply(res,400,{error:'Invalid item quantity'});
      const price=Number(product.price),line=Number((price*qty).toFixed(2)); total+=line;
      normalized.push({id,names:product.names,quantity:qty,unit_price:price,line_total:line});
    }
    const branches=await db().query('SELECT id FROM public.branches WHERE is_active=true ORDER BY sort_order LIMIT 1');
    const branchId=branches[0]?.id||null;
    const rows=await db().query(
      'INSERT INTO public.orders(branch_id,customer_name,customer_phone,order_type,delivery_address,visit_at,contact_channel,notes,items,total) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10) RETURNING id,status,created_at',
      [branchId,name,phone,orderType,address,visitAt.toISOString(),channel,notes,JSON.stringify(normalized),Number(total.toFixed(2))]
    );
    return reply(res,201,{ok:true,order:rows[0]});
  } catch(error) { return reply(res,500,{error:'Could not save your order. Please contact the restaurant directly.'}); }
}
