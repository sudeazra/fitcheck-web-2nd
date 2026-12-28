// FitCheck - veri katmanı
// Veriyle ilgili bütün işler bu dosyada; sayfa kodları localStorage'a doğrudan dokunmaz.
// Fonksiyonlar async: ileride veritabanına geçilirse sadece bu dosya değişir.
// 🚀 Veri tabanına (Supabase) geçiş başladı. Supabase'e sadece bu dosya dokunur: db (supabase-config.js) başka dosyada kullanılmaz.
//
// SUPABASE GEÇİŞİ
//   🚀1️⃣ Adım 1  Kullanıcılar, kayıt, giriş, oturum .......... Supabase'de  ("--- Hatalar ---", "--- Kullanıcılar ---", "--- Kayıt ve oturum ---")
//   Adım 2       Kombinler, yorumlar, oylar, sıralama ........ şimdilik hâlâ localStorage'da
//
// PLANA GORE İŞLER
//   5. hafta  Veri katmanı (localStorage) ..................... bu dosyanın tamamı
//   6. hafta  Akışın verisi (kombin, yorum, oy) ............... "--- Tarih ---" + ilk açılış kopyaları, getFits / getVotes
//   6. hafta  Yorumlar: ekleme, listeleme, silme .............. "--- Yorumlar ---"
//   7. hafta  Fotoğraf yükleyerek kombin ekleme ............... "--- Kombinler ---" → addFit
//   7. hafta  Kendi kombininin açıklamasını düzenleme, silme .. "--- Kombinler ---" → updateFit, deleteFit
//   8. hafta  Oylama (günde bir oy) ........................... "--- Oylar ---" → addVote, removeVote
//   8. hafta  Günün sıralaması (beraberlikler dahil) .......... "--- Günün sıralaması ---" → getRanking

// 🚀1️⃣ Kullanıcılar ve oturum artık Supabase'de; eski sürümün tarayıcıda bıraktığı kayıtları temizle (yoksa bir şey yapmaz)
localStorage.removeItem("users");
localStorage.removeItem("currentUser");

// --- Hatalar ---
// 🚀1️⃣ Supabase hatayı fırlatmaz, cevabın içinde verir: { data: ..., error: ... }.
// check: cevapta hata varsa fırlatır (sayfadaki catch yakalar), yoksa sadece veriyi döndürür.
function check(result) {
  if (result.error) {
    throw result.error;
  }
  return result.data;
}

// Hata kodu → kullanıcıya gösterilecek mesaj. İlk üçü supabase.sql'deki check_signup'tan, diğerleri Supabase'in üyelik sisteminden gelir.
const ERROR_MESSAGES = {
  bad_code: "Davet kodu yanlış.",
  taken: "Bu kullanıcı adı alınmış.",
  bad_username: "Bu kullanıcı adı kullanılamaz.",
  signup_failed: "Kayıt tamamlanamadı. Davet kodunu ve kullanıcı adını kontrol edip tekrar dene.",
  invalid_credentials: "E-posta veya şifre hatalı.",
  user_already_exists: "Bu e-posta ile zaten üye olunmuş.",
  email_exists: "Bu e-posta ile zaten üye olunmuş.",
  email_address_invalid: "Bu e-posta adresi kabul edilmedi, başka bir adres dene.",
  email_not_confirmed: "Bu hesabın e-posta onayı bekliyor.",
  weak_password: "Şifre çok zayıf, en az 8 karakter kullan.",
  over_request_rate_limit: "Çok fazla deneme yapıldı, birkaç dakika sonra tekrar dene."
};

// Hatayı Türkçe mesaja çevirir. Listede yoksa (ör. internet yok) genel mesaj verir; asıl hata Console'da görünür.
function errorMessage(error) {
  console.error(error);
  return ERROR_MESSAGES[error.code] || "Bağlanılamadı, tekrar dene.";
}

// Kendi hatamızı üretir: Supabase'inkiler gibi code'u olsun ki errorMessage ikisini de tanısın
function makeError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

// --- Tarih ---
// 🎥6️⃣ Seed'de tarih yerine daysAgo var (0 = bugün, 1 = dün). Bu fonksiyon onu gerçek tarihe çevirir.
// Sonuç "2026-12-13" biçiminde, bilgisayarın yerel saatine göre (gün gece 00:00'da değişir).
// Akış "tarihi bugün olan kombinler"i göstermek için getToday'i kullanır (feed.js).
function daysAgoToDate(daysAgo) {
  const d = new Date();                      // şu an
  d.setDate(d.getDate() - daysAgo);          // daysAgo gün geri git
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");   // ay 0'dan başlar → +1; tek haneyse başına 0
  const day = String(d.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

// Bugünün tarihi ("2026-12-13")
function getToday() {
  return daysAgoToDate(0);
}

// 🎥6️⃣ İlk açılış: kombinler, yorumlar, oylar da yoksa SEED'den kopyala (her biri ayrı kontrol edilir).
// Kombin ve oylarda daysAgo yerine gerçek tarih (date) yazılır; localStorage'da hep tarih durur.
if (localStorage.getItem("fits") === null) {
  const fits = [];
  SEED.fits.forEach(function (fit) {
    fits.push({ id: fit.id, user: fit.user, date: daysAgoToDate(fit.daysAgo), time: fit.time, photo: fit.photo, caption: fit.caption });
  });
  localStorage.setItem("fits", JSON.stringify(fits));
}

if (localStorage.getItem("comments") === null) {
  localStorage.setItem("comments", JSON.stringify(SEED.comments));   // yorumlarda tarih yok, olduğu gibi kopyalanır
}

if (localStorage.getItem("votes") === null) {
  const votes = [];
  SEED.votes.forEach(function (vote) {
    votes.push({ voter: vote.voter, fitId: vote.fitId, date: daysAgoToDate(vote.daysAgo) });
  });
  localStorage.setItem("votes", JSON.stringify(votes));
}

// --- Kullanıcılar ---

// 🚀1️⃣ Kullanıcılar Supabase'deki profiles tablosundan geliyor. Şifre ve e-posta bu tabloda yok, siteye hiç gelmez.

// Profil fotoğrafı eklememiş kişilerin resmi
const DEFAULT_AVATAR = "images/default-avatar.svg";

// Tablodaki avatar sütununda dosya yolu durur (ya da boş). Sayfalar img src'ye koyabilsin diye adrese çevirir.
function avatarURL(path) {
  if (path === null) {
    return DEFAULT_AVATAR;
  }
  return db.storage.from("photos").getPublicUrl(path).data.publicUrl;
}

// Bütün kullanıcıları döndürür (ada göre sıralı): { username, bio, avatar }
async function getUsers() {
  const users = check(await db.from("profiles").select("username, bio, avatar").order("username"));
  users.forEach(function (user) {
    user.avatar = avatarURL(user.avatar);
  });
  return users;
}

// Kullanıcı adına göre tek kullanıcıyı döndürür (yoksa undefined)
async function getUser(username) {
  const users = await getUsers();
  return users.find(u => u.username === username);
}

// --- Kayıt ve oturum (şu an giriş yapmış kişi) ---
// 🚀1️⃣ Oturumu Supabase tutuyor: giriş yapınca tarayıcıya bir giriş belgesi (token) yazar, süresi dolunca kendisi yeniler.
// Eskiden Console'dan currentUser'ı değiştiren herkes başkası olabiliyordu; bu belge taklit edilemez.

// Giriş yapan kişinin adı. Bir kere öğrenince burada durur, her soruşta internete gidilmez.
let currentUsername = null;

// Kayıttan önce: davet kodu doğru mu, kullanıcı adı uygun ve boşta mı? Değilse hata fırlatır.
// db.rpc: supabase.sql'deki check_signup fonksiyonunu çalıştırır. Kodun doğrusu siteye gelmez, sadece sonuç gelir.
async function checkSignup(username, code) {
  const result = check(await db.rpc("check_signup", { p_username: username, p_code: code }));
  if (result !== "ok") {
    throw makeError(result);   // "bad_code", "taken" ya da "bad_username"
  }
}

// Yeni üye oluşturur, oturumunu da açar. profiles satırını veri tabanı kendisi ekler (supabase.sql, handle_new_user).
async function signUp(code, username, email, password) {
  const result = await db.auth.signUp({
    email: email,
    password: password,
    options: { data: { username: username, invite_code: code } }   // veri tabanı kodu burada bir kez daha kontrol eder
  });
  // Veri tabanı kaydı reddettiyse (ör. aynı adı o anda başkası aldı) Supabase sadece "unexpected_failure" der
  if (result.error && result.error.code === "unexpected_failure") {
    throw makeError("signup_failed");
  }
  const data = check(result);
  // Oturum gelmediyse Supabase panelinde "Confirm email" açık kalmış demektir
  if (data.session === null) {
    throw makeError("email_not_confirmed");
  }
  currentUsername = username;
}

// Giriş: e-posta ve şifre doğruysa oturum açılır, yanlışsa hata fırlatır
async function signIn(email, password) {
  currentUsername = null;
  check(await db.auth.signInWithPassword({ email: email, password: password }));
}

// Giriş yapan kişinin kullanıcı adını döndürür (giriş yapılmamışsa null)
async function getSession() {
  if (currentUsername !== null) {
    return currentUsername;
  }

  // 1) Tarayıcıda oturum var mı? (internet yüzünden cevap alınamazsa check hata fırlatır; null dönmez, kişi atılmaz)
  const data = check(await db.auth.getSession());
  if (data.session === null) {
    return null;
  }

  // 2) Oturumda kişinin id'si var; adını profiles tablosundan bul. maybeSingle: bir satır ya da null
  const profile = check(await db.from("profiles").select("username").eq("id", data.session.user.id).maybeSingle());
  if (profile === null) {
    await clearSession();   // hesap panelden silinmiş ama tarayıcıda oturumu kalmış: oturumu kapat
    return null;
  }

  currentUsername = profile.username;
  return currentUsername;
}

// Çıkış. scope "local": sadece bu tarayıcıdan çık, telefondaki oturum açık kalsın
async function clearSession() {
  check(await db.auth.signOut({ scope: "local" }));
  currentUsername = null;
}

// --- Kombinler ---
// 🎥6️⃣ Plan 6. hafta "akışın verilerden oluşturulması": feed.js kartları bu listeden çizer.
// 🎥7️⃣ Plan 7. hafta: kombin ekleme (addFit), açıklamayı düzenleme (updateFit), silme (deleteFit).

// Bütün kombinleri döndürür
async function getFits() {
  return JSON.parse(localStorage.getItem("fits"));
}

// 🎥7️⃣ Yeni kombini listenin sonuna ekler (feed.js'teki Paylaş formu çağırır).
// id = "fit" + şu anki zaman (tekrar etmez); tarih = bugün; saat = şu an ("14:05").
// photo: fotoğrafın yazıya (base64) çevrilmiş hali; img src'ye doğrudan konabiliyor.
async function addFit(user, photo, caption) {
  const fits = await getFits();
  const now = new Date();
  const time = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  fits.push({ id: "fit" + Date.now(), user: user, date: getToday(), time: time, photo: photo, caption: caption });
  localStorage.setItem("fits", JSON.stringify(fits));
}

// 🎥7️⃣ id'si verilen kombinin açıklamasını değiştirir (feed.js'teki Düzenle butonu çağırır).
// find, listedeki kombinin kendisini verir; onun caption'ını değiştirince listedeki de değişir.
async function updateFit(fitId, newCaption) {
  const fits = await getFits();
  const fit = fits.find(f => f.id === fitId);
  fit.caption = newCaption;
  localStorage.setItem("fits", JSON.stringify(fits));
}

// 🎥7️⃣ id'si verilen kombini siler; o kombine ait yorumları ve oyları da siler (sahipsiz kayıt kalmasın).
// Üçünde de aynı yöntem: filter ile "bu kombine ait olmayanları" tut, listeyi geri yaz.
async function deleteFit(fitId) {
  const fits = await getFits();
  localStorage.setItem("fits", JSON.stringify(fits.filter(f => f.id !== fitId)));

  const comments = await getComments();
  localStorage.setItem("comments", JSON.stringify(comments.filter(c => c.fitId !== fitId)));

  const votes = await getVotes();
  localStorage.setItem("votes", JSON.stringify(votes.filter(v => v.fitId !== fitId)));
}

// --- Oylar ---
// 🎥6️⃣ Karttaki "N oy" = o kombine ait oy kayıtlarının sayısı (getVotes).
// 🎥8️⃣ Plan 8. hafta "oylama (günde bir oy)": oy verme (addVote), oyu geri alma (removeVote).

// Bütün oyları döndürür
async function getVotes() {
  return JSON.parse(localStorage.getItem("votes"));
}

// 🎥8️⃣ Oy verir (feed.js'teki "Günün en iyisi seç" butonu çağırır).
// Önce bu kişinin bugünkü oyu (varsa) silinir, sonra bu kombine yeni oy eklenir.
// Böylece herkesin bir günde en fazla 1 oyu olur; başka karta basınca oy oraya taşınır.
async function addVote(voter, fitId) {
  const votes = await getVotes();
  const today = getToday();
  const remaining = votes.filter(v => !(v.voter === voter && v.date === today));
  remaining.push({ voter: voter, fitId: fitId, date: today });
  localStorage.setItem("votes", JSON.stringify(remaining));
}

// 🎥8️⃣ Oyu geri alır (feed.js'teki "✓ Oyun burada" butonu çağırır): kişinin bugünkü oyu silinir.
// addVote'un ilk yarısıyla aynı; sadece yeni oy eklenmiyor.
async function removeVote(voter) {
  const votes = await getVotes();
  const today = getToday();
  const remaining = votes.filter(v => !(v.voter === voter && v.date === today));
  localStorage.setItem("votes", JSON.stringify(remaining));
}

// --- Günün sıralaması ---
// 🎥8️⃣ Plan 8. hafta "günün sıralaması (beraberlikler dahil)".
// Verilen günün kombinlerini oy sayısına göre çoktan aza sıralar ve sıra numarası verir.
// Beraberlikte aynı sıra: oylar 3, 3, 1 ise sıralar 1, 1, 2.
// Kazanan hiçbir yere kaydedilmez, her seferinde buradan hesaplanır.
// Kullananlar: akıştaki sıralama tablosu (feed.js), profildeki kazanma sayısı (profile.js, 9. hafta).
async function getRanking(date) {
  const fits = await getFits();
  const votes = await getVotes();
  const dayFits = fits.filter(f => f.date === date);   // sadece o günün kombinleri

  // Her kombin için bir satır: kombin + oy sayısı (sıra numarası aşağıda konacak)
  const ranking = [];
  dayFits.forEach(function (fit) {
    const voteCount = votes.filter(v => v.fitId === fit.id).length;
    ranking.push({ fit: fit, voteCount: voteCount, rank: 0 });
  });

  // Çok oydan aza sırala
  ranking.sort((a, b) => b.voteCount - a.voteCount);

  // Sıra numarası: oy sayısı bir öncekinden farklıysa sıra 1 artar, aynıysa aynı kalır
  let rank = 0;
  let previousCount = -1;
  ranking.forEach(function (row) {
    if (row.voteCount !== previousCount) {
      rank = rank + 1;
      previousCount = row.voteCount;
    }
    row.rank = rank;
  });

  return ranking;
}

// --- Yorumlar ---
// 🎥6️⃣ Plan 6. hafta "yorumlar: ekleme, listeleme, kendi yorumunu silme".

// Bütün yorumları döndürür (listeleme)
async function getComments() {
  return JSON.parse(localStorage.getItem("comments"));
}

// Yeni yorum ekler. id burada üretilir: "c" + şu anki zaman (milisaniye), hiç tekrar etmez.
async function addComment(fitId, user, text) {
  const comments = await getComments();
  comments.push({ id: "c" + Date.now(), fitId: fitId, user: user, text: text });
  localStorage.setItem("comments", JSON.stringify(comments));
}

// id'si verilen yorumu siler (o yorum hariç diğerlerini tutar)
async function deleteComment(commentId) {
  const comments = await getComments();
  const remaining = comments.filter(c => c.id !== commentId);
  localStorage.setItem("comments", JSON.stringify(remaining));
}


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   daysAgoToDate(n)      "n gün önce"yi "2026-12-17" gibi tarih metnine çevirir
//   getToday()            bugünün tarihi
//   getUsers()            bütün kullanıcıları verir
//   getUser(ad)           adı verilen tek kullanıcıyı bulur (yoksa undefined)
//   check(cevap)          🚀1️⃣ Supabase cevabında hata varsa fırlatır, yoksa veriyi verir
//   errorMessage(hata)    🚀1️⃣ hatayı Türkçe mesaja çevirir
//   makeError(kod)        🚀1️⃣ kodu olan hata üretir
//   avatarURL(yol)        🚀1️⃣ depodaki dosya yolunu resim adresine çevirir (boşsa varsayılan resim)
//   checkSignup(ad, kod)  🚀1️⃣ davet kodu ve kullanıcı adı uygun mu; değilse hata fırlatır
//   signUp(kod, ad, eposta, şifre)  🚀1️⃣ yeni üye oluşturur, oturumunu açar
//   signIn(eposta, şifre) 🚀1️⃣ oturum açar (setSession'ın yerine)
//   getSession()          şu an kim giriş yapmış (yoksa null)
//   clearSession()        çıkış: oturumu kapatır
//   getFits()             bütün kombinleri verir
//   addFit(user, photo, caption)    🎥7️⃣ yeni kombini (bugün, şu anki saatle) listenin sonuna ekler
//   updateFit(fitId, caption)       🎥7️⃣ o kombinin açıklamasını değiştirir
//   deleteFit(fitId)                🎥7️⃣ kombini, yorumlarını ve oylarını siler
//   getVotes()            bütün oyları verir
//   addVote(voter, fitId)           🎥8️⃣ kişinin bugünkü eski oyunu silip bu kombine yeni oy ekler
//   removeVote(voter)               🎥8️⃣ kişinin bugünkü oyunu siler (oyu geri alma)
//   getRanking(tarih)               🎥8️⃣ o günün kombinlerini oya göre sıralar, sıra numarası verir (beraberlikte aynı)
//   getComments()         bütün yorumları verir
//   addComment(fitId, user, text)   yeni yorumu id vererek listenin sonuna ekler
//   deleteComment(id)     o id'li yorumu siler
//
// SUPABASE KÜTÜPHANESİNDEN KULLANILANLAR (🚀1️⃣)
//   db.from("tablo").select("sütunlar")           tablodan satırları okur
//   .order("sütun") / .eq("sütun", değer)         sıralar / sadece değeri eşit olan satırları alır
//   .maybeSingle()                                liste yerine tek satır (yoksa null) verir
//   db.rpc("fonksiyon", { ... })                  supabase.sql'deki bir fonksiyonu çalıştırır
//   db.auth.signUp / signInWithPassword / getSession / signOut   kayıt / giriş / oturum var mı / çıkış
//   db.storage.from("photos").getPublicUrl(yol)   depodaki dosyanın adresini verir
//
// KULLANILAN HAZIR FONKSİYONLAR
//   localStorage.getItem / setItem / removeItem   tarayıcı deposundan oku / yaz / sil
//   JSON.stringify / JSON.parse                   diziyi metne çevir / metni diziye çevir
//   liste.find(...)        koşula uyan ilk elemanı bulur
//   liste.filter(...)      koşula uyanların hepsinden yeni liste yapar
//   liste.forEach(...)     her eleman için bir iş yapar
//   liste.push(x)          listenin sonuna ekler
//   new Date()             şu anki tarih ve saat
//   getDate / setDate / getMonth / getFullYear    tarihten gün / ay / yıl okur, günü ayarlar
//   String(sayı)           sayıyı metne çevirir
//   metin.padStart(2, "0") "5" yi "05" yapar
//   Date.now()             şu anın milisaniye sayısı (yorum ve kombin id'si için)
//   getHours / getMinutes  🎥7️⃣ şu anki saat ve dakika (yeni kombinin saati)
//   liste.sort((a, b) => b.x - a.x)   🎥8️⃣ listeyi yerinde sıralar; b - a → büyükten küçüğe
// ----------------------------------------------------------------------