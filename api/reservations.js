import { db, reply, body } from '../lib/server-db.js';
export default async function handler(req,res) {
  if (req.method !== 'POST') return reply(res,405,{error:'Method not allowed'});
  try {
    const input=await body(req);
    const name=String(input.customerName||'').trim().slice(0,80);
    const phone=String(input.customerPhone||'').trim().slice(0,30);
    const guests=Number(input.guests);
    const notes=String(input.notes||'').trim().slice(0,500);
    const visitAt=new Date(input.visitAt);
    if(name.length<2||phone.length<6||!Number.isInteger(guests)||guests<1||guests>50||!Number.isFinite(visitAt.getTime())||visitAt.getTime()<=Date.now()) return reply(res,400,{error:'Please check your details and visit time'});
    const branches=await db().query('SELECT id FROM public.branches WHERE is_active=true ORDER BY sort_order LIMIT 1');
    const rows=await db().query(
      'INSERT INTO public.reservations(branch_id,customer_name,customer_phone,visit_at,guests,notes) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,status,created_at',
      [branches[0]?.id||null,name,phone,visitAt.toISOString(),guests,notes]
    );
    return reply(res,201,{ok:true,reservation:rows[0]});
  } catch(error) { return reply(res,500,{error:'Could not save your reservation request. Please contact the restaurant directly.'}); }
}
