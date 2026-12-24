-- Savane Restaurant: Neon PostgreSQL backend
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('owner','admin','editor')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.categories (
  id text PRIMARY KEY,
  names jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.products (
  id text PRIMARY KEY,
  category_id text REFERENCES public.categories(id) ON DELETE SET NULL,
  names jsonb NOT NULL,
  descriptions jsonb NOT NULL DEFAULT '{}'::jsonb,
  price numeric(12,2) NOT NULL CHECK (price >= 0),
  image_url text NOT NULL DEFAULT '',
  tag jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_i18n jsonb NOT NULL DEFAULT '{}'::jsonb,
  address text NOT NULL,
  map_url text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  latitude double precision CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude double precision CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  opening_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  order_type text NOT NULL DEFAULT 'take' CHECK (order_type IN ('take','delivery','dine_in')),
  delivery_address text NOT NULL DEFAULT '',
  visit_at timestamptz NOT NULL,
  contact_channel text NOT NULL DEFAULT 'whatsapp' CHECK (contact_channel IN ('whatsapp','viber','messenger','phone')),
  notes text NOT NULL DEFAULT '',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total numeric(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','preparing','ready','completed','cancelled')),
  source text NOT NULL DEFAULT 'website',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  visit_at timestamptz NOT NULL,
  guests integer NOT NULL DEFAULT 2 CHECK (guests BETWEEN 1 AND 50),
  notes text NOT NULL DEFAULT '',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','declined','completed','cancelled')),
  source text NOT NULL DEFAULT 'website',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.site_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_category_active_sort_idx ON public.products(category_id,is_active,sort_order);
CREATE INDEX IF NOT EXISTS orders_status_created_idx ON public.orders(status,created_at DESC);
CREATE INDEX IF NOT EXISTS reservations_visit_status_idx ON public.reservations(visit_at,status);
CREATE INDEX IF NOT EXISTS branches_active_sort_idx ON public.branches(is_active,sort_order);

INSERT INTO public.categories(id,names,sort_order) VALUES
 ('grill','{"ka":"გრილი","ru":"Гриль","en":"Grill"}',1),
 ('khinkali','{"ka":"ხინკალი","ru":"Хинкали","en":"Khinkali"}',2),
 ('salad','{"ka":"სალათები","ru":"Салаты","en":"Salads"}',3),
 ('bake','{"ka":"ცომეული","ru":"Выпечка","en":"Bakery"}',4),
 ('side','{"ka":"გარნირი","ru":"Гарниры","en":"Sides"}',5),
 ('main','{"ka":"ძირითადი კერძები","ru":"Основные блюда","en":"Main dishes"}',6),
 ('fastfood','{"ka":"სწრაფი კვება","ru":"Фастфуд","en":"Fast food"}',7),
 ('drink','{"ka":"სასმელები","ru":"Напитки","en":"Drinks"}',8)
 ON CONFLICT (id) DO NOTHING;

INSERT INTO public.branches(id,name_i18n,address,map_url,phone,sort_order)
 VALUES ('00000000-0000-4000-8000-000000000001',
 '{"ka":"სავანე — მთავარი ფილიალი","ru":"Savane — главный филиал","en":"Savane — Main branch"}',
 'აფრიკა, სავანის დასახლება, გიორგი ოდიშელიძის ქუჩა №9, თბილისი',
 'https://www.google.com/maps/search/?api=1&query=Giorgi+Odishlidze+St+9+Tbilisi',
 '+995 592 078 078',1)
 ON CONFLICT (id) DO NOTHING;

INSERT INTO public.products(id,category_id,names,price,image_url,sort_order) VALUES
 ('kebab','grill','{"ka":"ქაბაბი","en":"Kebab","ru":"Кебаб"}',18,'/assets/kebab.jpg',1),
 ('khinkali-city-10','khinkali','{"ka":"ხინკალი ქალაქური · 10 ცალი","en":"City khinkali · 10 pieces","ru":"Хинкали городские · 10 шт."}',22,'/assets/khinkali.jpg',2),
 ('greek-salad','salad','{"ka":"ბერძნული სალათი","en":"Greek salad","ru":"Греческий салат"}',17,'/assets/salad.jpg',3),
 ('pork-skewers','grill','{"ka":"ღორის მწვადი","en":"Pork skewers","ru":"Шашлык из свинины"}',20,'/assets/kebab.jpg',4),
 ('adjarian-khachapuri','bake','{"ka":"აჭარული ხაჭაპური","en":"Adjarian khachapuri","ru":"Хачапури по-аджарски"}',20,'/assets/khachapuri.jpg',5),
 ('imeretian-khachapuri','bake','{"ka":"ხაჭაპური იმერული","en":"Imeretian khachapuri","ru":"Хачапури по-имеретински"}',25,'/assets/khachapuri.jpg',6),
 ('lobiani','bake','{"ka":"ლობიანი","en":"Lobiani","ru":"Лобиани"}',15,'/assets/lobiani.jpg',7),
 ('homestyle-potatoes','side','{"ka":"კარტოფილი ოჯახურად","en":"Homestyle potatoes","ru":"Картофель по-домашнему"}',8,'/assets/potatoes.jpg',8),
 ('eggplant-walnuts','salad','{"ka":"ბადრიჯანი ნიგვზით","en":"Eggplant with walnuts","ru":"Баклажаны с орехами"}',16,'/assets/eggplant.jpg',9),
 ('shkmeruli','main','{"ka":"წიწილა შქმერულად","en":"Shkmeruli chicken","ru":"Цыплёнок шкмерули"}',35.5,'/assets/shkmeruli.jpg',10),
 ('chikhirtma','main','{"ka":"ჩიხირთმა","en":"Chikhirtma soup","ru":"Чихиртма"}',14,'/assets/chikhirtma.jpg',11),
 ('borjomi','drink','{"ka":"ბორჯომი · 0.5 ლ","en":"Borjomi · 0.5 L","ru":"Боржоми · 0,5 л"}',4,'/assets/borjomi.jpg',12),
 ('shawarma','fastfood','{"ka":"შაურმა","en":"Shawarma","ru":"Шаурма"}',12,'/assets/shawarma.jpg',13),
 ('coca-cola','fastfood','{"ka":"კოკა-კოლა · 0.33 ლ","en":"Coca-Cola · 0.33 L","ru":"Кока-Кола · 0,33 л"}',3,'/assets/coca-cola.jpg',14),
 ('coca-cola-zero','fastfood','{"ka":"კოკა-კოლა ზერო · 0.33 ლ","en":"Coca-Cola Zero · 0.33 L","ru":"Кока-Кола Зеро · 0,33 л"}',3,'/assets/coca-cola-zero.jpg',15),
 ('hot-pepper','fastfood','{"ka":"წიწაკა","en":"Hot pepper","ru":"Острый перец"}',1,'/assets/kebab.jpg',16),
 ('fries','fastfood','{"ka":"კარტოფილი ფრი","en":"French fries","ru":"Картофель фри"}',6,'/assets/potatoes.jpg',17),
 ('red-wine','drink','{"ka":"წითელი ღვინო · 0.75 ლ","en":"Red wine · 0.75 L","ru":"Красное вино · 0,75 л"}',16,'/assets/wine.jpg',18),
 ('vodka','drink','{"ka":"არაყი · 0.5 ლ","en":"Vodka · 0.5 L","ru":"Водка · 0,5 л"}',8,'/assets/vodka.jpg',19)
 ON CONFLICT (id) DO NOTHING;

INSERT INTO public.site_settings(id,settings) VALUES (1,
 '{"restaurant":"სავანე","brand":"Savane Restaurant","phone":"+995 592 078 078","whatsapp":"99592078078","messenger":"miqelius88","languages":["ka","ru","en"],"default_language":"ka","currency":"GEL","theme":"brown","booking_enabled":true,"ordering_enabled":true,"delivery_enabled":true}')
 ON CONFLICT (id) DO NOTHING;
