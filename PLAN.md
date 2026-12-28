# FitCheck → Supabase geçiş planı

localStorage'daki veriyi Supabase'e taşıma ve yeni özellikler. 5 adım. Her adım ayrı bir sohbette çalıştırılır; bir adımın kontrol listesi bitmeden sonrakine geçilmez.

**Her adımda Claude'a verilecek mesaj** (N yerine adım numarası):

> PLAN.md ve supabase.sql dosyalarını, sonra projedeki bütün html, js ve css dosyalarını oku. PLAN.md'deki "Kurallar" bölümüne uyarak SADECE Adım N'i yap. Mevcut kodu baştan yazma, sadece gereken yerleri ekle, çıkar, değiştir. Bitince Adım N'in kontrol listesini kendin gözden geçir; değişen dosyaları ve benim elle denemem gerekenleri kısaca yaz.

---

## Kararlar

| Konu | Karar |
|---|---|
| Veri tabanı | Supabase. Site düz HTML/CSS/JS kalır, framework ve npm yok |
| Üyelik | Davet kodu ile. Alanlar: davet kodu, kullanıcı adı, e-posta, şifre, şifre tekrar |
| Giriş | **E-posta + şifre.** Kullanıcı adıyla giriş, e-postaları dışarıya sızdıran bir sorgu gerektirirdi |
| Kullanıcı adı | 3–20 karakter, `a-z 0-9 _`. Sonradan değişmez |
| Fotoğraf | Kullanıcıya boyut sınırı yok. Yüklemeden önce tarayıcıda küçültülür |
| Bio | En fazla 150 karakter. Boş kaydetmek = silmek |
| Oy | Günde 1, kendi kombinine yok, biten güne yok. **Kimin oy verdiği gizli** |
| Bildirim | Ayrı sayfa. Yorum, @yanıt ve oy. Oyda isim yok: "Kombinin 1 oy aldı" |
| Demo kullanıcılar | `seed.js` silinir. Test hesapları kayıt formundan açılır |
| Gün | Türkiye saatiyle 00:00'da değişir, tarihi ve saati sunucu yazar |

## Kurallar (her adımda geçerli)

1. **Eski düzen korunur.** Dosya yapısı, fonksiyon adları, HTML iskeleti, class adları, renkler ve yazım tarzı aynı kalır. Çalışan kod güzelleştirmek için değiştirilmez.
2. **Supabase'e sadece `storage.js` dokunur.** Sayfa kodları (`feed.js` vb.) `db.` ile başlayan hiçbir şey yazmaz.
3. **Veri şekli korunur.** Fonksiyonlar eski alan adlarını döndürür (`user`, `fitId`, `voteCount`, `date`, `time`, `photo`, `caption`), böylece kart çizen kod değişmez. Dönüştürme sorguda yapılır: `select("id, user:username, fitId:fit_id")`.
4. **Kural kontrolü iki yerde.** Veri tabanı zaten engelliyor. Sitede de kullanıcıya anlaşılır mesaj çıkar.
5. **Hatalar yutulmaz.** Supabase hatayı fırlatmaz, `{ data, error }` döndürür. `storage.js`'te `error` varsa `throw` eden küçük bir yardımcı olur; sayfalar `try/catch` ile Türkçe mesaj gösterir. `alert()` kullanılmaz.
6. **Kullanıcının yazdığı her şey** (kullanıcı adı dahil) HTML'e `escapeHTML` ile girer, linkte `encodeURIComponent` kullanılır.
7. **Yorum satırları.** Türkçe, mevcut tarzda ve bol. Eski 🎥 notlarına dokunulmaz; anlattığı kod değiştiyse not da düzeltilir. Yeni eklenenler `🚀N️⃣` ile işaretlenir (N = adım). Dosya başındaki "PLAN → NEREDE" ve sonundaki fonksiyon listeleri güncellenir.
8. **`secret` / `service_role` anahtarı hiçbir dosyaya yazılmaz.** Siteye sadece `sb_publishable_...` anahtarı girer.
9. `supabase.sql`'deki sütun adları esastır. SQL'de değişiklik gerekirse önce sorulur.

---

## Adım 0 — Senin yapacakların (yaklaşık 15 dk)

1. **Branch aç:** `git checkout -b supabase`. `main` dersteki sürüm olarak kalsın.
2. supabase.com'da ücretsiz **yeni proje** aç. Bölge: Avrupa (ör. Frankfurt).
3. **Authentication → Sign In / Providers → Email:** "Confirm email" **kapat**, en az şifre uzunluğunu **8** yap.
   (Supabase'in hazır mail servisi sadece proje ekibine, saatte 2 mail yolluyor. Açık kalırsa arkadaşların kaydı tamamlayamaz.)
4. **SQL Editor:** `supabase.sql`'in tamamını yapıştır, **en alttaki davet kodunu değiştir**, Run. "Success" görmelisin.
5. Kontrol: **Table Editor**'de `profiles, fits, comments, votes, notifications`; **Storage**'da `photos` görünmeli.
6. **Project URL** ve **Publishable key**'i (`sb_publishable_...`) kopyala, Adım 1'de Claude'a ver. Bu ikisi gizli değil. Veri tabanı şifresini ve secret key'i kimseye verme.

---

## storage.js'in son hali

Fonksiyonların hepsi `async`. "Aynı" = adı ve döndürdüğü şekil değişmiyor.

| Fonksiyon | Durum | Not |
|---|---|---|
| `getToday()` | içi değişir, `async` değil | `new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" })` |
| `checkSignup(username, code)` | yeni | `db.rpc("check_signup", { p_username, p_code })` → `ok / bad_code / bad_username / taken` |
| `signUp(code, username, email, password)` | yeni | `db.auth.signUp({ email, password, options: { data: { username, invite_code: code } } })` |
| `signIn(email, password)` | `setSession` yerine | `db.auth.signInWithPassword` |
| `getSession()` | aynı | Kullanıcı **adını** ya da `null` döndürür. Oturum `db.auth.getSession()`'dan, ad `profiles`'tan; ad bir değişkende tutulur, her seferinde sorulmaz. İnternet hatası `null` sayılmaz, fırlatılır (yoksa kullanıcı atılır) |
| `clearSession()` | aynı | `db.auth.signOut()` |
| `getUsers()`, `getUser(ad)` | aynı | `username, bio, avatar`. Avatar boşsa `images/default-avatar.svg` |
| `getFits(date)` | parametre eklendi | Sadece o günün kombinleri |
| `getUserFits(username)` | yeni | Profildeki toplam sayı ve bugünkü kombinler |
| `addFit(file, caption)` | parametre değişti | Küçült → depoya yükle → kaydı ekle. Kayıt eklenemezse yüklenen dosyayı sil |
| `updateFit(id, caption)` | aynı | |
| `deleteFit(id)` | aynı | Önce kaydı, sonra fotoğraf dosyasını sil. Yorum, oy ve bildirimleri veri tabanı siler |
| `getMyVote()` | `getVotes` yerine | Bugünkü oyum: `{ fitId }` ya da `null`. Oy sayısı artık kombinin `voteCount` alanında |
| `addVote(fitId)` | parametre değişti | `upsert({ fit_id }, { onConflict: "voter,date" })`: oy yoksa ekler, varsa taşır |
| `removeVote()` | parametre değişti | Kendi bugünkü oyu |
| `getRanking(date)` | aynı şekil | `daily_results`'tan: `[{ fit, voteCount, rank }]` |
| `getHistory(username)` | yeni | `daily_results`, `date < bugün`, tek istek. Gün gün istek atılmaz |
| `getWinCount(username)` | yeni | `rank = 1`, `vote_count > 0`, `date < bugün`; **farklı gün** sayısı |
| `getComments(fitIds)` | parametre eklendi | `.in("fit_id", ...)`, 100'erli gruplar; `created_at` sırasıyla. (Supabase bir istekte en fazla 1000 satır verir, hepsi çekilmemeli) |
| `addComment(fitId, text)` | parametre değişti | Yazanı veri tabanı koyar |
| `deleteComment(id)` | aynı | |
| `updateProfile(...)` | yeni, Adım 3 | bio, yeni fotoğraf, fotoğrafı kaldır |
| `getNotifications()`, `getUnreadCount()`, `markNotificationsRead()` | yeni, Adım 4 | |

**Siteden gönderilmeyen alanlar:** `username`, `voter`, `date`, `time`, `vote_count`. Bunları veri tabanı yazar; gönderilirse istek reddedilir.

**Fotoğraf:** Tabloda dosya yolu durur (`kullanıcı-id/rastgele.jpg`, ad `crypto.randomUUID()` ile). `storage.js` bunu `db.storage.from("photos").getPublicUrl(yol)` ile adrese çevirip `photo` / `avatar` olarak verir. Yüklerken `contentType: "image/jpeg"` ve `cacheControl: "31536000"`.

**Hata karşılıkları**

| Gelen | Gösterilecek |
|---|---|
| `invalid_credentials` | E-posta veya şifre hatalı. |
| `user_already_exists` | Bu e-posta ile zaten üye olunmuş. |
| `bad_code` | Davet kodu yanlış. |
| `taken` | Bu kullanıcı adı alınmış. |
| `vote_closed` | Bu günün oylaması bitti. (akış yeniden çizilir) |
| `own_fit` | Kendi kombinine oy veremezsin. |
| internet yok / diğer | Bağlanılamadı, tekrar dene. |

---

## Adım 1 — Bağlantı, kayıt ve giriş

**Yeni dosyalar**
- `supabase-config.js`: `const db = supabase.createClient(URL, PUBLISHABLE_KEY);`
- `register.html`: `index.html`'in iskeletiyle kayıt formu
- `register.js`: `login.js`'in tarzında doğrulama
- `images/default-avatar.svg`: palete uygun, sade, özgün bir siluet

**Değişenler**
- Bütün sayfalar: script sırası `supabase-js (CDN)` → `supabase-config.js` → `storage.js` → sayfanın kendi dosyaları.
  CDN: `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js` (sürüm sabit, kendiliğinden değişip siteyi bozmasın)
- `index.html`: "Kullanıcı adı" alanı "E-posta" olur; formun altına "Hesabın yok mu? Kayıt ol"
- `login.js`: `signIn` kullanır. Zaten giriş yapılmışsa doğrudan akışa gider
- `storage.js`: sadece kullanıcı ve oturum fonksiyonları Supabase'e geçer. `seed.js` ve kombin/yorum/oy kısmı Adım 2'ye kadar durur
- `session.js`: bağlantı hatasında kullanıcıyı atmaz

**Kayıt sırası:** boş alan → kullanıcı adı biçimi → şifre en az 8 → şifreler aynı mı → `checkSignup` → `signUp` → akış. Gönderirken buton kilitlenir, "Kaydediliyor…" yazar. Kullanıcı adı yazılırken küçük harfe çevrilir.

**Kontrol listesi**
- [ ] Yanlış davet kodu, alınmış ad, kısa şifre ve farklı şifreler ayrı ayrı mesaj veriyor
- [ ] Doğru kayıt akışa götürüyor, Table Editor → `profiles`'ta satır oluşuyor
- [ ] Çıkış, tekrar giriş, sayfa yenileyince oturumun kalması
- [ ] Giriş yapmadan `feed.html` açılınca girişe dönüyor

> Bu adımda akış, profil ve geçmiş yeni hesapla **düzgün çalışmaz**, çünkü verileri hâlâ eski yerde. Adım 2'de düzelir. Test e-postası gerçek bir adres biçiminde olsun; `@example.com` reddediliyor. Tek Gmail ile çok hesap: `ad+1@gmail.com`, `ad+2@gmail.com`.

---

## Adım 2 — Bütün veriler Supabase'de, fotoğraf küçültme, yükleniyor yazıları

En büyük adım. `storage.js`'in kalanı tabloya göre geçer, üç sayfa ona uyar.

**storage.js**
- Kombin, oy, sıralama, yorum fonksiyonları. `seed.js` ve bütün script etiketleri silinir
- Eski `users, fits, comments, votes, currentUser` localStorage kayıtları bir kez temizlenir
- `resizeImage(file, max)`: en uzun kenar 1280 px, JPEG kalite 0.8, telefon fotoğrafının yönü korunur (`createImageBitmap(file, { imageOrientation: "from-image" })`), şeffaf PNG'nin arkası beyaz olur. Sonuç 2 MB'ı geçerse kalite düşürülür. Tarayıcı dosyayı açamazsa (ör. HEIC): "Bu fotoğraf açılamadı, JPG veya PNG dene."

**feed.js / feed.html**
- 500 KB kontrolü, `MAX_SIZE`, base64 ve ilgili yazılar kalkar. Resim türü kontrolü kalır. Önizleme `URL.createObjectURL` ile
- Paylaş: buton kilitlenir, "Paylaşılıyor…"; hata olursa form **silinmez**
- **Yükleniyor:** ilk açılışta akış ve tablo yerinde "Yükleniyor…". Oy ve yorum sonrası yeniden çizimde yazı çıkmaz, ekran titremez
- **Yarım yorum:** yeniden çizmeden önce kutulardaki yazılar kombin id'siyle saklanıp geri konur. Gönderilen yorumun kutusu boşalır
- **Üst üste istek:** `showFeed`'e çalışma numarası; sonradan gelen eski cevap çizilmez
- Oy ve yorum butonları istek bitene kadar kilitli
- İstekler `Promise.all` ile birlikte atılır. `getSession()` `null` ise çizim yapılmaz

**profile.js**: toplam `getUserFits`, kazanma `getWinCount`

**history.js / history.html**
- Elle yazılmış 10 isim kalkar, liste `getUsers()`'tan dolar
- `getHistory` ile tek istek, tarihe göre gruplama aynı kalır. Üst üste Göster'e basmaya karşı çalışma numarası
- Fotoğraflara `loading="lazy"`

**Kontrol listesi** (iki hesap: biri normal, biri gizli pencerede)
- [ ] A'nın paylaştığını B sayfayı yenileyince görüyor
- [ ] 5 MB'lık telefon fotoğrafı yükleniyor, yan dönmüyor, depoda 500 KB'ın altında
- [ ] Oy ver, taşı, geri al; tablo ve kart aynı sayıyı gösteriyor
- [ ] Yorum yaz, yanıtla, sil; yarım yorum başka karta oy verince kaybolmuyor
- [ ] Kombin silince depodaki dosya da siliniyor
- [ ] İnternet kapalıyken Paylaş: mesaj çıkıyor, form duruyor
- [ ] Hiç kombin yokken üç sayfa da hatasız, Console temiz

---

## Adım 3 — Profil düzenleme, tıklanan isimler, kart içi düzenleme

**Profil** (sadece kendi profilinde "Profili düzenle" butonu)
- Basınca profil kartı forma dönüşür: yuvarlak fotoğrafa tıkla → seç → önizle; "Fotoğrafı kaldır"; bio kutusu ve `0/150` sayacı; Kaydet / İptal
- Avatar seçilince yuvarlak pencerede sürüklenip yakınlaştırılır; seçilen kare en fazla 800×800 kaydedilir
- Profil ve kombin fotoğrafları tıklanınca büyük açılır (avatar kare görünür); akıştaki küçük avatar profile gider
- `updateProfile` sırası: yenisini yükle → profili güncelle → eski dosyayı sil. Güncelleme olmazsa yeni dosya silinir
- Bio boşsa kendi profilinde "Henüz bio eklemedin.", başkasında hiçbir şey yazmaz

**İsimler:** Yorumu yazan kişi (akış, profil, geçmiş), yorum başındaki `@ad` ve sıralama tablosundaki ad `profile.html?user=ad`'a gider. `@ad` yalnızca öyle bir üye varsa link olur. Önce `escapeHTML`, sonra link.

**Kart içi düzenleme (akış):** `prompt()` ve `confirm()` kalkar
- Düzenle: açıklama aynı yerde yazı kutusuna dönüşür, Kaydet / İptal
- Sil: aynı yerde "Bu kombin silinsin mi? Yorumları ve oyları da silinecek." Evet, sil / Vazgeç

**Hesap silme** ("Profili düzenle"nin en altında): şifre sorulur → fotoğraf dosyaları → `delete_my_account`. Biten günlerde verdiği oyların sayısı değişmez.

**Kontrol listesi**
- [ ] Bio ekle, değiştir, boşaltıp sil; yenileyince kalıcı
- [ ] Fotoğraf ekle, değiştir, kaldır; akıştaki avatar da değişiyor, depoda eski dosya kalmıyor
- [ ] Başkasının profilinde düzenleme butonu yok
- [ ] Yorumdaki isim ve @ad doğru profile gidiyor
- [ ] Yoruma `<b>test</b>` yazınca düz yazı görünüyor

---

## Adım 4 — Bildirimler sekmesi

Bildirimleri veri tabanı oluşturuyor (SQL'de hazır). Site sadece okur ve okundu yapar.

- Yeni: `notifications.html` (diğer sayfaların iskeleti), `notifications.js`
- Menüye (4 sayfa) "Bildirimler". Okunmamış varsa yanında sayı; sayıyı bütün sayfalarda `session.js` yazar. Sayı alınamazsa sayfa bozulmaz
- Liste en yeniden eskiye, son 50:

| `type` | Yazı |
|---|---|
| `comment` | **gece** kombinine yorum yaptı |
| `reply` | **gece** sana yanıt verdi |
| `vote` | Kombinin 3 oy aldı (sayı: `fits.vote_count`) |

- Her satırda küçük kombin fotoğrafı ve zaman; okunmamışlar farklı zeminde
- Sayfa açılınca liste çizilir, **ardından** hepsi okundu yapılır (yeniler o açılışta belli olsun)
- Tıklayınca: kombin bugünse `feed.html#fit-<id>` (akış çizilince o karta kaydırır), eskiyse `history.html?user=<sahibi>`
- Bildirim yoksa "Henüz bildirimin yok."

Anlık değil: sayı sayfa açılınca güncellenir.

**Kontrol listesi**
- [ ] B, A'ya yorum yazınca A'nın menüsünde (1)
- [ ] `@ad` ile yanıt o kişiye gidiyor; kendi kombinine yorum bildirim üretmiyor
- [ ] Oy bildiriminde isim yok; oy geri alınınca bildirim siliniyor
- [ ] Sayfayı açınca sayı sıfırlanıyor
- [ ] Menü 5 linkle telefonda taşmıyor

---

## Adım 5 — Son kontrol ve yayın

1. Bütün adımların kontrol listeleri baştan, iki hesapla
2. Telefon genişliği (375 px): kayıt, profil düzenleme, bildirimler
3. **Güvenlik denemesi** (giriş yapmışken Console'da), hepsi hata vermeli ya da `data` boş gelmeli:
   - `await db.from("votes").insert({ fit_id: "KENDİ_KOMBİNİNİN_ID'Sİ" })`
   - `await db.from("profiles").update({ bio: "x" }).eq("username", "BAŞKASI").select()`
   - `await db.from("fits").delete().eq("username", "BAŞKASI").select()`
4. Supabase → **Advisors → Security**: çıkan uyarılar tek tek değerlendirilir. `check_signup` ve `current_username` için "security definer" uyarısı beklenir, bilerek öyle
5. Kullanılmayan kod: `seed`, `localStorage`, `MAX_SIZE`, `prompt(`, `confirm(` proje içinde aranır
6. README: kurulum, klasör yapısı, sayfalar, notlar güncellenir; demo kullanıcı bölümü kalkar. `supabase.sql` depoya girer, **gerçek davet kodu girmez**
7. Yayın: GitHub Pages. Sonra Supabase → Authentication → URL Configuration → Site URL yeni adres yapılır
8. Test hesapları silinir: Authentication → Users. Yüklenen dosyalar Storage'dan ayrıca silinir

---

## Bu planda olmayanlar

- **Şifremi unuttum:** mail için ayrı bir servis (custom SMTP) bağlamak gerekiyor. O zamana kadar şifresini unutan üyeye panelden yardım edilir
- Kullanıcı arama, telefona düşen bildirim, ayrı gruplar

**Bilinen sınırlar:** Ücretsiz proje bir hafta kadar az kullanılırsa uykuya alınır, panelden uyandırılır. Fotoğrafın adresini bilen, üye olmasa da o fotoğrafı açabilir; adres rastgele olduğu için tahmin edilemez.
