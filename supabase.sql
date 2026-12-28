-- FitCheck - Supabase veri tabanı kurulumu
-- NASIL ÇALIŞTIRILIR: Supabase paneli → SQL Editor → bu dosyanın tamamını yapıştır → Run.
-- YENİ, BOŞ bir projede BİR KERE çalıştırılır. Çalıştırmadan önce en alttaki davet kodunu değiştir.
-- Gerçek davet kodunu GitHub'a gönderme: panelde değiştir, bu dosyada örnek kod kalsın.
--
-- İÇİNDEKİLER
--   1. Yardımcı fonksiyon: bugünün tarihi
--   2. Tablolar (profiles, fits, comments, votes, notifications, davet kodu)
--   3. Kim giriş yapmış? (current_username)
--   4. Kayıt: davet kodu ve kullanıcı adı kontrolü; hesap silme
--   5. Oy kuralları ve oy sayısı
--   6. Bildirimler
--   7. Günün sıralaması (daily_results)
--   8. Yetkiler: kim neyi okuyup yazabilir
--   9. Fotoğraf deposu
--  10. Davet kodu


-- ================= 1. BUGÜNÜN TARİHİ =================
-- Sunucunun saati Türkiye saati değil. Gün, Türkiye'de gece 00:00'da değişsin diye saat dilimi açıkça yazılıyor.
create function public.today_tr() returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'Europe/Istanbul')::date $$;


-- ================= 2. TABLOLAR =================
-- check (...): kural. Uymayan kayıt, istek nereden gelirse gelsin (site, Console) reddedilir.

-- Kullanıcılar. E-posta ve şifre burada DEĞİL: onları Supabase kendi auth.users tablosunda (şifreyi karıştırılmış halde) tutar.
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,  -- auth.users'daki kişiyle aynı id
  username    text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),    -- küçük harf, rakam, alt çizgi; HTML kodu yazılamaz
  bio         text not null default '' check (char_length(bio) <= 150),       -- boş = bio yok
  avatar      text check (avatar ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),     -- depodaki dosya yolu; null = varsayılan resim
  created_at  timestamptz not null default now()
);

-- Kombinler. Sütun adları seed.js'teki adlarla aynı ki sayfa kodları değişmesin.
create table public.fits (
  id          uuid primary key default gen_random_uuid(),
  username    text not null references public.profiles (username) on delete cascade,
  date        date not null default public.today_tr(),                                            -- tarihi sunucu yazar
  time        text not null default to_char(now() at time zone 'Europe/Istanbul', 'HH24:MI'),     -- saati sunucu yazar
  photo       text not null check (photo ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),                 -- depodaki dosya yolu
  caption     text not null default '' check (char_length(caption) <= 300),
  vote_count  integer not null default 0,                                                         -- 5. bölümdeki trigger günceller
  created_at  timestamptz not null default now()
);
create index on public.fits (date);
create index on public.fits (username, date);

-- Yorumlar. on delete cascade: kombin silinince yorumları da silinir.
create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  fit_id      uuid not null references public.fits (id) on delete cascade,
  username    text not null references public.profiles (username) on delete cascade,
  text        text not null check (btrim(text) <> '' and char_length(text) <= 500),
  created_at  timestamptz not null default now()
);
create index on public.comments (fit_id);
create index on public.comments (username);

-- Oylar. primary key (voter, date): aynı kişi + aynı gün ikinci kez yazılamaz → GÜNDE 1 OY kuralı.
create table public.votes (
  voter   text not null references public.profiles (username) on delete cascade,
  date    date not null default public.today_tr(),
  fit_id  uuid not null references public.fits (id) on delete cascade,
  primary key (voter, date)
);
create index on public.votes (fit_id);

-- Bildirimler. actor: bildirime sebep olan kişi. Oyda actor boş: kimin oy verdiği gizli.
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  username    text not null references public.profiles (username) on delete cascade,   -- bildirimi alan
  type        text not null check (type in ('comment', 'reply', 'vote')),
  actor       text references public.profiles (username) on delete cascade,
  fit_id      uuid not null references public.fits (id) on delete cascade,
  comment_id  uuid references public.comments (id) on delete cascade,                  -- yorum silinirse bildirimi de silinir
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index on public.notifications (username, created_at desc);
create index on public.notifications (actor);
create index on public.notifications (comment_id);
create unique index on public.notifications (fit_id) where type = 'vote';              -- kombin başına tek oy bildirimi

-- Davet kodu: ayrı bir şemada, siteden okunamaz.
create schema private;
create table private.settings (
  only_row     boolean primary key default true check (only_row),   -- tabloda sadece 1 satır olabilir
  invite_code  text not null check (char_length(invite_code) >= 8)
);


-- ================= 3. KİM GİRİŞ YAPMIŞ? =================
-- auth.uid(): isteği yapan kişinin id'si (Supabase verir, siteden taklit edilemez). Bu fonksiyon onu kullanıcı adına çevirir.
create function public.current_username() returns text
language sql stable security definer set search_path = ''
as $$ select username from public.profiles where id = auth.uid() $$;

-- Kombin, yorum ve oyun sahibini site göndermez; veri tabanı kendisi yazar. Böylece başkası adına kayıt eklenemez.
alter table public.fits     alter column username set default public.current_username();
alter table public.comments alter column username set default public.current_username();
alter table public.votes    alter column voter    set default public.current_username();


-- ================= 4. KAYIT =================
-- Formda anlaşılır hata göstermek için ön kontrol. Dönüş: 'ok' / 'bad_code' / 'bad_username' / 'taken'
create function public.check_signup(p_username text, p_code text) returns text
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from private.settings where invite_code = p_code) then
    return 'bad_code';
  end if;
  if p_username is null or p_username !~ '^[a-z0-9_]{3,20}$' then
    return 'bad_username';
  end if;
  if exists (select 1 from public.profiles where username = p_username) then
    return 'taken';
  end if;
  return 'ok';
end $$;

-- ASIL kontrol: Supabase yeni üye oluştururken çalışır. Kod yanlışsa hata verir, üyelik hiç oluşmaz.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  result text := public.check_signup(new.raw_user_meta_data ->> 'username', new.raw_user_meta_data ->> 'invite_code');
begin
  if result <> 'ok' then
    raise exception 'signup rejected: %', result;
  end if;
  insert into public.profiles (id, username) values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();


-- Giriş yapan kişinin hesabını siler (siteden: profil → Hesabımı sil). Parametre yok: herkes sadece KENDİ hesabını silebilir.
-- Profil, kombinler, yorumlar, bildirimler "on delete cascade" ile birlikte silinir. Fotoğraf dosyalarını önce site siler (storage.js).
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = ''
as $$ delete from auth.users where id = auth.uid() $$;
revoke all on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;


-- ================= 5. OY KURALLARI VE OY SAYISI =================
-- Oy yazılmadan önce: kombin bugünün mü, kendi kombini mi? (gece yarısı sorunu ve Console'dan kendine oy burada engellenir)
-- Hata metinleri (vote_closed, own_fit) sitede Türkçe mesaja çevrilir.
create function private.check_vote() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  target public.fits;
begin
  select * into target from public.fits where id = new.fit_id;
  if target.id is null then
    raise exception 'fit_not_found';
  end if;
  if target.date <> public.today_tr() or new.date <> public.today_tr() then
    raise exception 'vote_closed';
  end if;
  if target.username = new.voter then
    raise exception 'own_fit';
  end if;
  return new;
end $$;

create trigger check_vote before insert or update on public.votes
for each row execute function private.check_vote();

-- Oy eklenince / taşınınca / geri alınınca: kombindeki vote_count'u ve oy bildirimini günceller.
create function private.after_vote() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- aynı kombine tekrar oy verildiyse hiçbir şey değişmedi
  if tg_op = 'UPDATE' and old.fit_id = new.fit_id then
    return null;
  end if;

  -- hesabı silinen kişinin biten günlerdeki oyları: sayılar aynı kalsın, geçmişteki kazanan değişmesin
  if tg_op = 'DELETE' and old.date <> public.today_tr() then
    return null;
  end if;

  -- eski kombinden 1 oy düş; oyu kalmadıysa bildirimi de sil
  if tg_op in ('UPDATE', 'DELETE') then
    update public.fits set vote_count = vote_count - 1 where id = old.fit_id;
    delete from public.notifications n using public.fits f
      where n.type = 'vote' and n.fit_id = old.fit_id and f.id = n.fit_id and f.vote_count = 0;
  end if;

  -- yeni kombine 1 oy ekle; bildirimi oluştur ya da "okunmadı" yapıp öne al
  if tg_op in ('INSERT', 'UPDATE') then
    update public.fits set vote_count = vote_count + 1 where id = new.fit_id;
    insert into public.notifications (username, type, fit_id)
      select f.username, 'vote', f.id from public.fits f where f.id = new.fit_id
      on conflict (fit_id) where type = 'vote' do update set is_read = false, created_at = now();
  end if;
  return null;
end $$;

create trigger after_vote after insert or update or delete on public.votes
for each row execute function private.after_vote();


-- ================= 6. YORUM BİLDİRİMLERİ =================
-- Yorum "@ad " ile başlıyorsa o kişiye 'reply', kombinin sahibine 'comment' bildirimi gider.
-- Kişi kendine bildirim almaz; yanıtlanan kişi kombinin sahibiyse iki değil tek bildirim alır.
create function private.after_comment() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  owner_name   text;
  replied_name text;
begin
  select username into owner_name from public.fits where id = new.fit_id;
  select username into replied_name from public.profiles
    where username = substring(new.text from '^@([a-z0-9_]{3,20})(?![a-z0-9_])');

  if replied_name is not null and replied_name <> new.username then
    insert into public.notifications (username, type, actor, fit_id, comment_id)
    values (replied_name, 'reply', new.username, new.fit_id, new.id);
  end if;

  if owner_name <> new.username and owner_name is distinct from replied_name then
    insert into public.notifications (username, type, actor, fit_id, comment_id)
    values (owner_name, 'comment', new.username, new.fit_id, new.id);
  end if;
  return null;
end $$;

create trigger after_comment after insert on public.comments
for each row execute function private.after_comment();


-- ================= 7. GÜNÜN SIRALAMASI =================
-- storage.js'teki getRanking hesabının aynısı: çok oydan aza, beraberlikte aynı sıra (3, 3, 1 oy → 1, 1, 2).
-- Tablo değil "view": veri saklamaz, her okunduğunda hesaplanır.
create view public.daily_results with (security_invoker = true) as
select id, username, date, time, photo, caption, vote_count,
       dense_rank() over (partition by date order by vote_count desc) as rank
from public.fits;


-- ================= 8. YETKİLER =================
-- İki kat koruma var:
--   grant : giriş yapmış kişi (authenticated) hangi tabloda ne yapabilir, hangi SÜTUNLARI yazabilir
--   policy: hangi SATIRLARA dokunabilir (ör. sadece kendi yorumu)
-- Giriş yapmamış kişi (anon) hiçbir tabloyu okuyamaz.

alter table public.profiles      enable row level security;
alter table public.fits          enable row level security;
alter table public.comments      enable row level security;
alter table public.votes         enable row level security;
alter table public.notifications enable row level security;
alter table private.settings     enable row level security;

-- Önce her şeyi kapat, sonra sadece gerekeni aç
revoke all on public.profiles, public.fits, public.comments, public.votes, public.notifications, public.daily_results from anon, authenticated;
revoke all on schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.today_tr(), public.current_username(), public.check_signup(text, text) from public, anon, authenticated;

grant usage on schema public to anon, authenticated;
grant execute on function public.check_signup(text, text) to anon, authenticated;   -- kayıt formu, girişten önce çağırır
grant execute on function public.today_tr(), public.current_username() to authenticated;

grant select, update (bio, avatar)          on public.profiles      to authenticated;  -- kullanıcı adı değiştirilemez
grant select, insert (photo, caption), update (caption), delete
                                            on public.fits          to authenticated;  -- sahibi, tarihi, oy sayısını site yazamaz
grant select, insert (fit_id, text), delete on public.comments      to authenticated;
grant select, insert (fit_id), update (fit_id), delete
                                            on public.votes         to authenticated;
grant select, update (is_read)              on public.notifications to authenticated;
grant select                                on public.daily_results to authenticated;

-- profiles: herkes görür, sadece kendini düzenler
create policy "profil: uyeler gorur" on public.profiles for select to authenticated using (true);
create policy "profil: kendini duzenler" on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and (avatar is null or split_part(avatar, '/', 1) = (select auth.uid())::text));

-- fits: herkes görür; ekleme, düzenleme, silme sadece kendi kombini
create policy "kombin: uyeler gorur" on public.fits for select to authenticated using (true);
create policy "kombin: kendi adina ekler" on public.fits for insert to authenticated
  with check (username = (select public.current_username()) and split_part(photo, '/', 1) = (select auth.uid())::text);
create policy "kombin: kendininkini duzenler" on public.fits for update to authenticated
  using (username = (select public.current_username())) with check (username = (select public.current_username()));
create policy "kombin: kendininkini siler" on public.fits for delete to authenticated
  using (username = (select public.current_username()));

-- comments: herkes görür; ekleme ve silme sadece kendi yorumu
create policy "yorum: uyeler gorur" on public.comments for select to authenticated using (true);
create policy "yorum: kendi adina ekler" on public.comments for insert to authenticated
  with check (username = (select public.current_username()));
create policy "yorum: kendininkini siler" on public.comments for delete to authenticated
  using (username = (select public.current_username()));

-- votes: herkes SADECE KENDİ oyunu görür (oy gizli; sayılar fits.vote_count'ta). Bitmiş günün oyu değiştirilemez.
create policy "oy: kendininkini gorur" on public.votes for select to authenticated
  using (voter = (select public.current_username()));
create policy "oy: kendi adina verir" on public.votes for insert to authenticated
  with check (voter = (select public.current_username()));
create policy "oy: bugunkunu tasir" on public.votes for update to authenticated
  using (voter = (select public.current_username()) and date = public.today_tr())
  with check (voter = (select public.current_username()));
create policy "oy: bugunkunu geri alir" on public.votes for delete to authenticated
  using (voter = (select public.current_username()) and date = public.today_tr());

-- notifications: sadece kendi bildirimlerini görür ve okundu yapar (ekleyen: 5. ve 6. bölümdeki trigger'lar)
create policy "bildirim: kendininkini gorur" on public.notifications for select to authenticated
  using (username = (select public.current_username()));
create policy "bildirim: okundu yapar" on public.notifications for update to authenticated
  using (username = (select public.current_username())) with check (username = (select public.current_username()));


-- ================= 9. FOTOĞRAF DEPOSU =================
-- Tek depo (bucket): "photos". Dosya yolu: kullanıcının-id'si/rastgele-ad.jpg
-- public = true: adresi bilen fotoğrafı açabilir ama adres tahmin edilemez ve liste dışarıya kapalı.
-- 2 MB üst sınır sadece güvenlik için; site fotoğrafı zaten 200-300 KB civarına küçültüp yolluyor.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg']);

-- Herkes sadece kendi klasörüne yükler, kendi klasöründen siler (silmek için dosyayı görebilmek de gerekir).
create policy "foto: kendi klasorune yukler" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text
              and exists (select 1 from public.profiles where id = (select auth.uid())));
create policy "foto: kendi klasorunu gorur" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "foto: kendi klasorunden siler" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);


-- ================= 10. DAVET KODU =================
-- BUNU DEĞİŞTİR (en az 8 karakter, tahmin edilmesi zor olsun).
insert into private.settings (invite_code) values ('BURAYA-KENDI-KODUNU-YAZ');

-- Sonradan değiştirmek için SQL Editor'da:
--   update private.settings set invite_code = 'YENI-KOD';
