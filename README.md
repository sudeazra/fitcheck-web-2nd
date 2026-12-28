# FitCheck

Küçük bir arkadaş grubunun günlük kombinlerini paylaştığı, birbirinin kombinine
yorum yaptığı ve her gün en beğenilen kombini oyladığı bir web sitesi.
HTML, CSS ve JavaScript ile yapıldı; framework yok. Veriler, üyelik ve fotoğraflar
[Supabase](https://supabase.com)'de (PostgreSQL) tutuluyor.

BLM2537 Ağ Tabanlı Programlamaya Giriş dersi projesinin devamı. Dersteki sürüm verileri
tarayıcının localStorage'ında tutuyordu; bu sürümde veri tabanına geçildi ve üyelik,
profil düzenleme ve bildirimler eklendi.

## Özellikler
- Davet kodu ile kayıt, e-posta ve şifre ile giriş
- Fotoğraf paylaşma (yüklemeden önce tarayıcıda küçültülür), açıklama düzenleme, silme
- Yorum yazma, `@kullanıcı` ile yanıtlama, kendi yorumunu silme
- Günde 1 oy, günün sıralaması; kimin oy verdiği gizli
- Profil fotoğrafı (yakınlaştırıp konumlandırma), bio, hesabı silme
- Kişilerin geçmiş kombinleri ve "Günün kazananı" rozeti
- Yorum, yanıt ve oy bildirimleri

## Sayfalar
| Sayfa | İçerik |
|---|---|
| `index.html` | Giriş formu, uygulama tanıtımı |
| `register.html` | Davet kodu ile kayıt |
| `feed.html` | Kombin paylaşma formu, bugünün sıralaması, bugünün kombinleri (oy, yorum) |
| `profile.html` | Profil bilgileri ve düzenleme, istatistikler, bugünkü kombinler, hesap silme |
| `history.html` | Üye seçimi, tarihe göre geçmiş kombinler, günün kazananı rozeti |
| `notifications.html` | Bildirimler |

## Klasör yapısı
- `style.css`: bütün sayfaların ortak stil dosyası
- `supabase.sql`: veri tabanı kurulumu (tablolar, kurallar, yetkiler, fotoğraf deposu)
- `supabase-config.js`: Supabase projesinin adresi ve publishable key'i
- `storage.js`: veri katmanı; Supabase'e sadece bu dosya dokunur
- `session.js`: giriş kontrolü, çıkış, menüdeki bildirim sayısı, hata kutusu
- `links.js`: kullanıcı adı linkleri, bildirimden gelinen karta kaydırma
- `photo-viewer.js`: fotoğrafı büyük açma
- `login.js`, `register.js`, `feed.js`, `profile.js`, `profile-edit.js`, `history.js`, `notifications.js`: sayfaların kendi kodları
- `images/`: logo, site ikonu, varsayılan profil resmi, kenar süsleri
- `PLAN.md`: localStorage'dan Supabase'e geçiş planı

## Kendi kopyanı kurmak
1. [supabase.com](https://supabase.com)'da yeni ve boş bir proje aç.
2. Authentication → Email ayarlarında "Confirm email"i kapat, en az şifre uzunluğunu 8 yap.
3. `supabase.sql`'in en altındaki davet kodunu değiştirip SQL Editor'da bir kere çalıştır. Gerçek kodu depoya gönderme.
4. `supabase-config.js`'e kendi Project URL'ini ve publishable key'ini yaz. `sb_secret_` ile başlayan anahtar siteye konmaz.
5. `index.html`'i VS Code'da **Open with Live Server** ile aç.

Davet kodunu sonradan değiştirmek için SQL Editor'da:
```sql
update private.settings set invite_code = 'YENI-KOD';
```

## Notlar
- Publishable key'in kodda görünmesi normaldir. Neyin okunup yazılabileceğini veri tabanındaki yetki kuralları (RLS) belirler.
- Gün, Türkiye saatiyle 00:00'da değişir.
- Ücretsiz Supabase projesi bir hafta kadar az kullanılırsa uykuya alınır, panelden uyandırılır.
- Fotoğrafın adresini bilen, üye olmasa da o fotoğrafı açabilir. Adresler rastgele olduğu için tahmin edilemez.
- "Şifremi unuttum" henüz yok; mail göndermek için ayrı bir servis bağlamak gerekiyor.

## Haftalık İlerleme (ders sürümü)

Bu bölüm, projenin localStorage kullanan ders sürümünün haftalık kaydıdır.

### Hafta 1 
- Yapılanlar: GitHub deposu ve klasör yapısı, örnek görseller, favicon, `index.html`, `feed.html` (kazananlar tablosu dahil)
- Öğrenilenler: semantik HTML, form-label-input ilişkisi, tablo

### Hafta 2 
- Yapılanlar: `profile.html`, fotoğrafların kullanıcılarla eşleştirilmesi, `.gitignore`, README
- Öğrenilenler: textarea, article kartları, Git commit düzeni

### Hafta 3 
- Yapılanlar: `history.html` yazıldı (kullanıcı seçimi, tarihe göre gruplanmış geçmiş kombinler, "Günün kazananı" rozeti, sadece okunur yorumlar); böylece 4 sayfa tamamlandı. Harici `style.css` oluşturulup bütün sayfalara bağlandı: renk paleti (CSS değişkenleri), yazı tipleri, kutu modeli ile kart görünümü ve kartlar arası boşluk. Ortak menü Flexbox ile yatay hale getirildi.
- Düzeltmeler: profil sayfasındaki yorum bölümü hatası ve Sil butonunun yeri düzeltildi, streak kaldırılıp yerine toplam paylaşılan kombin sayısı eklendi, footer'lar ortaklaştırıldı, kartlar arasındaki `<hr>` çizgileri kaldırıldı.
Akıştaki "dünün kazananları" tablosu, oy verildiğinde anında değişsin diye "Bugünün sıralaması" oldu; tabloya kombin fotoğrafı sütunu eklendi. Günün kesin kazananı geçmiş sayfasında rozetle görünüyor.
- Öğrenilenler: `select`/`option`, CSS seçicileri, CSS değişkenleri, kutu modeli (margin, border, padding), Flexbox.

### Hafta 4
- Yapılanlar: Akıştaki kombin kartı başlığı ve profil bilgisi Flexbox ile düzenlendi; profil sayfasındaki bölümler kart görünümüne alındı; geçmiş sayfasında günler Grid ile iki sütuna dizildi; "Bugünün sıralaması" tablosuna stil verildi; medya sorgularıyla telefon görünümü düzenlendi (geçmiş tek sütun, başlık küçülüyor, form alanları ekrandan taşmıyor). JavaScript başlangıcı: 10 demo kullanıcının bilgileri `seed.js` dosyasında tanımlandı ve giriş sayfasına bağlandı.
- Plandan sapma: giriş formu doğrulaması ve oturum açma/kapatma 5. haftaya kaydırıldı.
- Öğrenilenler: Flexbox hizalama (`align-items`), class seçicisi, Grid (`grid-template-columns`, `fr`), tablo stili (`border-collapse`), medya sorguları, JavaScript nesne ve dizi, tarayıcı konsolu.

### Hafta 5 
- Yapılanlar: Giriş formu JavaScript ile doğrulanıyor (boş alan, hatalı kullanıcı adı veya şifre). Oturum açma ve kapatma eklendi; giriş yapmadan akış, profil ve geçmiş sayfalarına girilemiyor. Veri katmanı (`storage.js`) localStorage üzerinde kuruldu: örnek kullanıcılar ilk açılışta localStorage'a kopyalanıyor, giriş yapan kullanıcı burada tutuluyor.
- Öğrenilenler: değişken, fonksiyon, if, `find`, DOM (`getElementById`, `textContent`), olaylar (`addEventListener`, `preventDefault`), localStorage, JSON, `async`/`await`.

### Hafta 6 
- Not: Bu haftanın son günü, bölümden bir hocamızın danışmanlığında hazırladığımız makalenin bir yarışmaya son başvuru tarihine denk geldi. O hafta işleri yetiştiremediğim için 6. haftanın işleri sonraki günlerde yapıldı ve 19 Aralık'ta GitHub'a gönderildi; videosu da geç yüklendi.
- Yapılanlar: Akış sayfasındaki kombin kartları artık elle yazılmıyor; bugünün kombinleri localStorage'daki verilerden JavaScript ile oluşturuluyor (feed.js). Örnek veriye (seed.js) kullanıcıların kombinleri, yorumları ve oyları eklendi; site ilk açıldığında bunlar da localStorage'a kopyalanıyor ve "kaç gün önce" bilgisi gerçek tarihe çevriliyor. Yorumlar: yorum ekleme (boş yorum JavaScript ile engelleniyor), listeleme, kendi yorumunu silme ve "Yanıtla" ile @kullanıcı yanıtlama.

### Hafta 7
- Not: 6. haftadaki gecikme nedeniyle bu haftanın işleri de geç yapıldı
- Yapılanlar: Akıştaki "Bugünün kombinini paylaş" formu çalışır hale geldi: fotoğraf seçilince türü (sadece resim) ve boyutu (en fazla 500 KB) JavaScript ile kontrol ediliyor, uygunsa fotoğraf önizleniyor; Paylaş'a basınca fotoğraf metne (base64) çevrilip localStorage'a kaydediliyor ve kombin akışa ekleniyor. Kullanıcı kendi kombininin açıklamasını düzenleyebiliyor ve kombinini silebiliyor (silinen kombinin yorumları ve oyları da siliniyor). Paylaşma formunun görünümü yenilendi. Kombin kartlarındaki kullanıcı adları o kişinin profil adresine bağlandı.

### Hafta 8
- Yapılanlar: Oylama: akıştaki "Günün en iyisi seç" butonu çalışır hale geldi. Her kullanıcı günde bir oy verebiliyor; başka bir kombine oy verince oyu oraya taşınıyor, "✓ Oyun burada" butonuna basınca oyu geri alınıyor. Kullanıcı kendi kombinine oy veremiyor (kendi kartında oy butonu çıkmıyor). Günün sıralaması oylardan hesaplanıyor (beraberlikte aynı sıra) ve akıştaki "Bugünün sıralaması" tablosu artık bu hesaptan oluşturuluyor: tabloda oy almış kombinler görünüyor ve oy verilince tablo anında güncelleniyor. Örnek verideki bazı açıklama ve yorumlar güncellendi.
- Plandan sapma: profil sayfasının verilerden oluşturulması 9. haftaya ertelendi.

### Hafta 9
- Yapılanlar: Profil sayfası verilerden oluşturuluyor (`profile.js`): profil bilgileri, toplam paylaşım sayısı, kazanma sayısı ve bugünkü kombinler; akıştaki bir isme tıklayınca o kişinin profili açılıyor. Geçmiş sayfası verilerden oluşturuluyor (`history.js`): seçilen kullanıcının eski kombinleri tarihe göre gruplanıyor, o günün birincisi olan kombinde "Günün kazananı" rozeti çıkıyor. Akıştaki kombinler saate göre sıralanıyor. 1. gösterimdeki geri bildirim üzerine sayfaların görünümü geliştirildi: logo, kareli arka plan, başlık kutuları, kombin kartlarında bantlar, daha büyük fotoğraflar, yeni tablo stili (1. sıra sarı) ve geniş ekranda kenar süsleri. Genel test ve telefon görünümü kontrolü yapıldı, README güncellendi.

### Not
4.HAFTA VIDEOSU AKSILIKLERDEN DOLAYI 22KASIM 23.59'DA YUKLENEMEYIP 23 KASIM TARIHINDE YUKLENDI 
ama commitler ve yapılanların heps 22 kasımda tamamlandı. commit geçmişinden bakılabilir.
