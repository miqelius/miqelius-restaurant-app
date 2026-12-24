import { db, reply } from '../lib/server-db.js';
export default async function handler(req,res) {
  if (req.method !== 'GET') return reply(res,405,{error:'Method not allowed'});
  try {
    const sql=db();
    const [categories,products,branches,settings]=await Promise.all([
      sql.query('SELECT id,names,sort_order FROM public.categories WHERE is_active=true ORDER BY sort_order,id'),
      sql.query('SELECT id,category_id,names,descriptions,price,image_url,tag FROM public.products WHERE is_active=true ORDER BY sort_order,id'),
      sql.query('SELECT id,name_i18n,address,map_url,phone,latitude,longitude,opening_hours FROM public.branches WHERE is_active=true ORDER BY sort_order'),
      sql.query('SELECT settings FROM public.site_settings WHERE id=1')
    ]);
    return reply(res,200,{categories,products,branches,settings:settings[0]?.settings||{}});
  } catch(error) {
    return reply(res,500,{error:'Menu is temporarily unavailable'});
  }
}
