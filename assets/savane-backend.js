(() => {
  const labels = {
    ka:{saved:'მოთხოვნა შენახულია. ახლა დაადასტურეთ გაგზავნა WhatsApp-ში.',failed:'მოთხოვნა ონლაინ ვერ შეინახა. WhatsApp-ში გაგზავნა მაინც შეგიძლიათ.'},
    ru:{saved:'Запрос сохранён. Подтвердите отправку в WhatsApp.',failed:'Не удалось сохранить запрос онлайн. Вы всё ещё можете отправить его через WhatsApp.'},
    en:{saved:'Request saved. Please confirm sending it in WhatsApp.',failed:'The request could not be saved online. You can still send it through WhatsApp.'}
  };
  async function loadMenu() {
    try {
      const response=await fetch('/api/menu',{cache:'no-store'});
      if(!response.ok) return;
      const data=await response.json();
      if(!Array.isArray(data.products)||!data.products.length) return;
      const previousItems=ITEMS.slice(),previousCart=cart.slice();
      ITEMS=data.products.map(p=>({id:p.id,cat:p.category_id||'other',price:Number(p.price),names:p.names||{},photo:p.image_url||'',description:p.descriptions||{}}));
      prices=ITEMS.map(p=>p.price);
      cart=ITEMS.map(p=>{const i=previousItems.findIndex(old=>old.id?old.id===p.id:old.names?.ka===p.names?.ka);return i>=0?Number(previousCart[i])||0:0;});
      try { localStorage.setItem('savane-restaurant-cart-v1',JSON.stringify(cart)); } catch {}
      for(const l of ['ka','ru','en']) {
        if(data.categories?.length) T[l].categories=Object.fromEntries(data.categories.map(c=>[c.id,c.names?.[l]||c.names?.ka||c.id]));
        T[l].item=ITEMS.map(p=>p.names?.[l]||p.names?.ka||'');
      }
      renderDishes();update();
      const branch=data.branches?.[0];
      if(branch?.address) {
        const addressNode=document.querySelector('[data-t="address"]');
        if(addressNode) addressNode.textContent=branch.address;
      }
    } catch {}
  }
  const originalSend=window.send;
  if(typeof originalSend==='function') {
    window.send=async function(event) {
      const t=T[lang],value=id=>document.getElementById(id)?.value?.trim()||'';
      const rawWhen=value('when'),when=new Date(rawWhen);
      if(!Number.isFinite(when.getTime())||when.getTime()<=Date.now()) return originalSend(event);
      const customerName=value('customer'),customerPhone=value('phone'),notes=value('notes');
      let payload;
      if(mode==='order') {
        const selected=cart.map((quantity,index)=>quantity?{id:ITEMS[index].id,quantity}:null).filter(Boolean);
        payload={customerName,customerPhone,orderType:document.getElementById('fulfil')?.value||'take',deliveryAddress:value('address'),visitAt:when.toISOString(),contactChannel:document.getElementById('channel')?.value||'whatsapp',notes,items:selected};
      } else {
        payload={customerName,customerPhone,guests:Number(value('guests')||2),visitAt:when.toISOString(),notes};
      }
      originalSend(event);
      const status=document.getElementById('status');
      try {
        const endpoint=mode==='order'?'/api/orders':'/api/reservations';
        const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
        const result=await response.json().catch(()=>({}));
        if(!response.ok) throw new Error(result.error||'save failed');
        if(status) status.textContent=labels[lang]?.saved||labels.ka.saved;
      } catch {
        if(status) status.textContent=labels[lang]?.failed||labels.ka.failed;
      }
    };
  }
  document.addEventListener('DOMContentLoaded',()=>{
    const footer=document.querySelector('footer');
    if(footer&&!document.querySelector('.savane-admin-link')) {
      const a=document.createElement('a');a.href='/admin.html';a.className='savane-admin-link';a.textContent='Admin';a.rel='nofollow';footer.appendChild(a);
    }
  });
  loadMenu();
})();
