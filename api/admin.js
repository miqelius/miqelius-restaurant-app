import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';
import { db, reply, body, requireAdmin, setSession, clearSession } from '../lib/server-db.js';

const allowedOrder=['pending','confirmed','preparing','ready','completed','cancelled'];
const allowedReservation=['pending','confirmed','declined','completed','cancelled'];
const slugify=value=>String(value||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48)||('item-'+crypto.randomUUID().slice(0,8));
async function issueSession(res,user) {
  const key=new TextEncoder().encode(process.env.ADMIN_JWT_SECRET||'');
  const token=await new SignJWT({email:user.email,role:user.role}).setProtectedHeader({alg:'HS256'}).setSubject(user.id).setIssuedAt().setExpirationTime('8h').sign(key);
  setSession(res,token);
}
export default async function handler(req,res) {
  try {
    const sql=db();
    if(req.method==='POST') {
      const input=await body(req);
      if(input.action==='setup') {
        if(!process.env.ADMIN_SETUP_TOKEN || input.setupToken!==process.env.ADMIN_SETUP_TOKEN) return reply(res,403,{error:'Invalid setup token'});
        const count=await sql.query('SELECT count(*)::int AS count FROM public.admin_users');
        if(Number(count[0].count)>0) return reply(res,409,{error:'Admin setup has already been completed'});
        const email=String(input.email||'').trim().toLowerCase();
        const password=String(input.password||'');
        if(!/^\S+@\S+\.\S+$/.test(email)||password.length<12) return reply(res,400,{error:'Use a valid email and a password of at least 12 characters'});
        const hash=await bcrypt.hash(password,12);
        const rows=await sql.query('INSERT INTO public.admin_users(email,password_hash,role) VALUES($1,$2,\'owner\') RETURNING id,email,role',[email,hash]);
        await issueSession(res,rows[0]);
        return reply(res,201,{ok:true,user:rows[0]});
      }
      if(input.action==='login') {
        const email=String(input.email||'').trim().toLowerCase(),password=String(input.password||'');
        const rows=await sql.query('SELECT id,email,role,password_hash FROM public.admin_users WHERE email=$1 AND is_active=true LIMIT 1',[email]);
        if(!rows.length||!(await bcrypt.compare(password,rows[0].password_hash))) return reply(res,401,{error:'Email or password is incorrect'});
        await issueSession(res,rows[0]);
        return reply(res,200,{ok:true,user:{id:rows[0].id,email:rows[0].email,role:rows[0].role}});
      }
      if(input.action==='logout') { clearSession(res); return reply(res,200,{ok:true}); }
      const user=await requireAdmin(req,res); if(!user) return;
      if(input.action==='product.save') {
        const id=String(input.id||slugify(input.names?.ka||input.names?.en)).slice(0,64);
        const names=input.names&&typeof input.names==='object'?input.names:{};
        const categoryId=String(input.categoryId||'')||null;
        const price=Number(input.price),image=String(input.imageUrl||'').trim().slice(0,1000);
        if(!names.ka||!Number.isFinite(price)||price<0) return reply(res,400,{error:'Georgian name and a valid price are required'});
        await sql.query('INSERT INTO public.products(id,category_id,names,descriptions,price,image_url,is_active,sort_order) VALUES($1,$2,$3::jsonb,$4::jsonb,$5,$6,true,$7) ON CONFLICT(id) DO UPDATE SET category_id=EXCLUDED.category_id,names=EXCLUDED.names,descriptions=EXCLUDED.descriptions,price=EXCLUDED.price,image_url=EXCLUDED.image_url,updated_at=now()',
          [id,categoryId,JSON.stringify(names),JSON.stringify(input.descriptions||{}),price,image,Number(input.sortOrder)||0]);
        return reply(res,200,{ok:true});
      }
      if(input.action==='product.toggle') {
        await sql.query('UPDATE public.products SET is_active=NOT is_active,updated_at=now() WHERE id=$1',[String(input.id||'')]);
        return reply(res,200,{ok:true});
      }
      if(input.action==='product.delete') {
        await sql.query('UPDATE public.products SET is_active=false,updated_at=now() WHERE id=$1',[String(input.id||'')]);
        return reply(res,200,{ok:true});
      }
      if(input.action==='category.save') {
        const id=String(input.id||slugify(input.names?.ka)).slice(0,48);
        await sql.query('INSERT INTO public.categories(id,names,sort_order,is_active) VALUES($1,$2::jsonb,$3,true) ON CONFLICT(id) DO UPDATE SET names=EXCLUDED.names,sort_order=EXCLUDED.sort_order,updated_at=now()',
          [id,JSON.stringify(input.names||{}),Number(input.sortOrder)||0]);
        return reply(res,200,{ok:true});
      }
      if(input.action==='branch.save') {
        const id=String(input.id||'00000000-0000-4000-8000-000000000001');
        await sql.query('UPDATE public.branches SET name_i18n=$1::jsonb,address=$2,map_url=$3,phone=$4,latitude=$5,longitude=$6,updated_at=now() WHERE id=$7',
          [JSON.stringify(input.nameI18n||{}),String(input.address||'').slice(0,240),String(input.mapUrl||'').slice(0,500),String(input.phone||'').slice(0,40),input.latitude===''?null:Number(input.latitude),input.longitude===''?null:Number(input.longitude),id]);
        return reply(res,200,{ok:true});
      }
      if(input.action==='order.status') {
        if(!allowedOrder.includes(input.status)) return reply(res,400,{error:'Invalid order status'});
        await sql.query('UPDATE public.orders SET status=$1,updated_at=now() WHERE id=$2',[input.status,String(input.id||'')]);
        return reply(res,200,{ok:true});
      }
      if(input.action==='reservation.status') {
        if(!allowedReservation.includes(input.status)) return reply(res,400,{error:'Invalid reservation status'});
        await sql.query('UPDATE public.reservations SET status=$1,updated_at=now() WHERE id=$2',[input.status,String(input.id||'')]);
        return reply(res,200,{ok:true});
      }
      if(input.action==='settings.save') {
        await sql.query('UPDATE public.site_settings SET settings=$1::jsonb,updated_at=now() WHERE id=1',[JSON.stringify(input.settings||{})]);
        return reply(res,200,{ok:true});
      }
      return reply(res,400,{error:'Unknown action'});
    }
    if(req.method==='GET') {
      const user=await requireAdmin(req,res); if(!user) return;
      const [categories,products,branches,orders,reservations,settings,stats]=await Promise.all([
        sql.query('SELECT * FROM public.categories ORDER BY sort_order,id'),
        sql.query('SELECT * FROM public.products ORDER BY sort_order,id'),
        sql.query('SELECT * FROM public.branches ORDER BY sort_order'),
        sql.query('SELECT * FROM public.orders ORDER BY created_at DESC LIMIT 100'),
        sql.query('SELECT * FROM public.reservations ORDER BY visit_at DESC LIMIT 100'),
        sql.query('SELECT settings FROM public.site_settings WHERE id=1'),
        sql.query('SELECT (SELECT count(*) FROM public.orders WHERE status NOT IN (\'completed\',\'cancelled\'))::int AS open_orders,(SELECT count(*) FROM public.reservations WHERE status=\'pending\')::int AS pending_reservations,(SELECT coalesce(sum(total),0) FROM public.orders WHERE status<>\'cancelled\' AND created_at>=date_trunc(\'month\',now()))::numeric(12,2) AS month_sales')
      ]);
      return reply(res,200,{user,categories,products,branches,orders,reservations,settings:settings[0]?.settings||{},stats:stats[0]});
    }
    return reply(res,405,{error:'Method not allowed'});
  } catch(error) { return reply(res,500,{error:'Admin request failed'}); }
}
