// FitCheck - veri katmanı
// Veriyle ilgili bütün işler bu dosyada; sayfa kodları veri tabanına doğrudan dokunmaz.
// 🚀 Veriler Supabase'de. Supabase'e sadece bu dosya dokunur: db (supabase-config.js) başka dosyada kullanılmaz.
// Fonksiyonlar async: cevap internetten geliyor, await ile beklenir.
//
// SUPABASE GEÇİŞİ
//   🚀1️⃣ Adım 1  Kullanıcılar, kayıt, giriş, oturum .......... Supabase'de  ("--- Hatalar ---", "--- Kullanıcılar ---", "--- Kayıt ve oturum ---")
//   🚀2️⃣ Adım 2  Kombinler, yorumlar, oylar, sıralama ........ Supabase'de  ("--- Fotoğraflar ---" ve sonrası)
//   🚀3️⃣ Adım 3  Profil düzenleme, hesap silme ............... "--- Profil düzenleme ve hesap silme ---"
//   🚀4️⃣ Adım 4  Bildirimler ................................. "--- Bildirimler ---"
//
// PLANA GORE İŞLER
//   5. hafta  Veri katmanı .................................... bu dosyanın tamamı
//   6. hafta  Akışın verisi (kombin, yorum, oy) ............... "--- Tarih ---", getFits
//   6. hafta  Yorumlar: ekleme, listeleme, silme .............. "--- Yorumlar ---"
//   7. hafta  Fotoğraf yükleyerek kombin ekleme ............... "--- Kombinler ---" → addFit
//   7. hafta  Kendi kombininin açıklamasını düzenleme, silme .. "--- Kombinler ---" → updateFit, deleteFit
//   8. hafta  Oylama (günde bir oy) ........................... "--- Oylar ---" → addVote, removeVote
//   8. hafta  Günün sıralaması (beraberlikler dahil) .......... "--- Günün sıralaması ---" → getRanking

// 🚀2️⃣ Bütün veriler artık Supabase'de; eski sürümün tarayıcıda bıraktığı kayıtları temizle (yoksa bir şey yapmaz)
["users", "fits", "comments", "votes", "currentUser"].forEach(function (key) {
  localStorage.removeItem(key);
});

// --- Hatalar ---
// 🚀1️⃣ Supabase hatayı fırlatmaz, cevabın içinde verir: { data: ..., error: ... }.
// check: cevapta hata varsa fırlatır (sayfadaki catch yakalar), yoksa sadece veriyi döndürür.
function check(result) {
  if (result.error) {
    throw result.error;
  }
  return result.data;
}

// Hata kodu → kullanıcıya gösterilecek mesaj. Kodlar supabase.sql'deki kurallardan, Supabase'in üyelik sisteminden ya da bizden (makeError) gelir.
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
  photo_unreadable: "Bu fotoğraf açılamadı, JPG veya PNG dene.",
  delete_failed: "Hesap silinemedi, tekrar dene.",
  not_logged_in: "Oturumun kapanmış, tekrar giriş yap.",
  vote_closed: "Bu günün oylaması bitti.",
  own_fit: "Kendi kombinine oy veremezsin.",
  fit_not_found: "Bu kombin silinmiş.",
  23503: "Bu kombin silinmiş.",   // 23503: olmayan bir kombine yorum yazılmaya çalışıldı (PostgreSQL'in hata numarası)
  over_request_rate_limit: "Çok fazla deneme yapıldı, birkaç dakika sonra tekrar dene."
};

// Hatayı Türkçe mesaja çevirir. Listede yoksa (ör. internet yok) genel mesaj verir; asıl hata Console'da görünür.
function errorMessage(error) {
  console.error(error);
  // 🚀2️⃣ supabase.sql'deki kendi kurallarımızda kod error.message'da gelir (ör. "vote_closed"), o yüzden ikisine de bakılır
  return ERROR_MESSAGES[error.code] || ERROR_MESSAGES[error.message] || "Bağlanılamadı, tekrar dene.";
}

// Kendi hatamızı üretir: Supabase'inkiler gibi code'u olsun ki errorMessage ikisini de tanısın
function makeError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

// --- Tarih ---
// Bugünün tarihi ("2026-12-13"). Akış "tarihi bugün olan kombinler"i göstermek için kullanır (feed.js).
// 🚀2️⃣ Bilgisayarın saati yerine Türkiye saati: gün, veri tabanındakiyle aynı anda (gece 00:00) değişsin.
// "sv-SE" (İsveç) tarih biçimi yıl-ay-gün, yani tablodaki tarihle aynı yazılış.
function getToday() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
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

// --- Fotoğraflar ---
// 🚀2️⃣ Fotoğraflar artık yazıya (base64) çevrilmiyor; Supabase'in "photos" deposuna dosya olarak yükleniyor, tabloda sadece dosya yolu duruyor.

// Fotoğrafı yüklemeden önce küçültür: en uzun kenarı maxSide piksel, biçimi JPEG olur (5 MB'lık fotoğraf 200-300 KB civarına iner).
// Kullanıcıya boyut sınırı bu yüzden yok; sayfa da hızlı açılır.
// 🚀3️⃣ crop verilirse fotoğrafın sadece o karesi alınır (profil fotoğrafı): { x, y, size } = sol, üst, kenar uzunluğu (fotoğrafın kendi pikseliyle)
async function resizeImage(file, maxSide, crop = null) {
  // 1) Dosyayı resim olarak aç. "from-image": telefonun yan çektiği fotoğraf düz dursun
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (error) {
    throw makeError("photo_unreadable");   // bozuk dosya ya da tarayıcının tanımadığı tür (ör. HEIC)
  }

  // 🚀3️⃣ Resmin hangi parçası alınacak? Normalde tamamı; crop verildiyse sadece o kare
  let partX = 0;
  let partY = 0;
  let partWidth = bitmap.width;
  let partHeight = bitmap.height;
  if (crop !== null) {
    partX = crop.x;
    partY = crop.y;
    partWidth = crop.size;
    partHeight = crop.size;
  }

  // 2) Yeni ölçü: en uzun kenar maxSide olacak kadar küçült. Math.min(1, ...): zaten küçük olan büyütülmesin
  const scale = Math.min(1, maxSide / Math.max(partWidth, partHeight));
  const canvas = document.createElement("canvas");   // canvas: üstüne resim çizilebilen boş alan (sayfaya eklenmiyor)
  canvas.width = Math.max(1, Math.round(partWidth * scale));
  canvas.height = Math.max(1, Math.round(partHeight * scale));

  // 3) Önce beyaz zemin (JPEG'de saydamlık yok, saydam PNG'nin arkası siyah çıkardı), sonra resim
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, partX, partY, partWidth, partHeight, 0, 0, canvas.width, canvas.height);   // alınacak parça → çizilecek yer

  // 4) JPEG dosyasına çevir (kalite 0.8). Depo 2 MB'tan büyüğünü almıyor: geçerse kaliteyi düşürüp tekrar dene
  for (const quality of [0.8, 0.6, 0.4]) {
    // toBlob cevabı await ile değil fonksiyonla veriyor; Promise ile await edilebilir hale getiriyoruz
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob !== null && blob.size <= 2 * 1024 * 1024) {
      return blob;
    }
  }
  throw makeError("photo_unreadable");
}

// Küçültülmüş fotoğrafı depoya yükler, dosya yolunu döndürür: "kullanıcının-id'si/rastgele-ad.jpg"
// Herkes sadece kendi klasörüne yükleyebilir (supabase.sql, 9. bölüm).
async function uploadPhoto(blob) {
  const data = check(await db.auth.getSession());
  if (data.session === null) {
    throw makeError("not_logged_in");
  }

  // Rastgele ad: 18 rastgele sayı, her biri 2 haneli yazıya çevrilir ("0a", "f3"...) → 36 karakter, tahmin edilemez
  const numbers = crypto.getRandomValues(new Uint8Array(18));
  const name = Array.from(numbers, n => n.toString(16).padStart(2, "0")).join("");
  const path = data.session.user.id + "/" + name + ".jpg";

  // cacheControl: tarayıcı fotoğrafı 1 yıl saklasın (saniye olarak), her açılışta tekrar indirmesin
  check(await db.storage.from("photos").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" }));
  return path;
}

// Depodaki dosyayı siler. Silinemezse sadece Console'a yazar: asıl iş (kombini silmek gibi) zaten bitmiş oluyor.
async function removePhoto(path) {
  const result = await db.storage.from("photos").remove([path]);
  if (result.error) {
    console.error(result.error);
  }
}

// --- Profil düzenleme ve hesap silme ---
// 🚀3️⃣ Sadece kendi profilinde kullanılır (profile-edit.js). Başkasınınkini değiştirmeyi veri tabanı da engeller.

// Bio ve profil fotoğrafını kaydeder, profilin yeni halini döndürür: { username, bio, avatar }
// file: yeni fotoğraf (yoksa null) · crop: fotoğrafın hangi karesi alınacak (profile-edit.js, getCrop) · removeAvatar: true ise fotoğraf kaldırılır. İkisi de yoksa fotoğrafa dokunulmaz.
// Sıra: yeni fotoğrafı yükle → profili güncelle → eski dosyayı sil. Arada hata olursa eski fotoğraf yerinde kalır.
async function updateProfile(bio, file, crop, removeAvatar) {
  const username = await getSession();
  const old = check(await db.from("profiles").select("avatar").eq("username", username).single());

  const changes = { bio: bio };
  if (file !== null) {
    changes.avatar = await uploadPhoto(await resizeImage(file, 800, crop));   // en fazla 800x800 kare (tıklanınca büyük açılıyor, net görünsün)
  } else if (removeAvatar) {
    changes.avatar = null;   // boş = varsayılan resim
  }

  const result = await db.from("profiles").update(changes).eq("username", username).select("username, bio, avatar").single();
  if (result.error && changes.avatar) {
    await removePhoto(changes.avatar);   // profil güncellenemedi: yeni yüklenen dosya sahipsiz kalmasın
  }
  const profile = check(result);

  // Fotoğraf değiştiyse ya da kaldırıldıysa eskisini depodan sil
  if (old.avatar !== null && old.avatar !== profile.avatar) {
    await removePhoto(old.avatar);
  }
  profile.avatar = avatarURL(profile.avatar);
  return profile;
}

// Giriş yapan kişinin hesabını kalıcı olarak siler. Şifre yanlışsa hata fırlatır, hiçbir şey silinmez.
async function deleteAccount(password) {
  const data = check(await db.auth.getSession());
  if (data.session === null) {
    throw makeError("not_logged_in");
  }
  const user = data.session.user;

  // 1) Şifre doğru mu? Aynı e-posta ile tekrar giriş deneyerek anlıyoruz
  check(await db.auth.signInWithPassword({ email: user.email, password: password }));

  // 2) Fotoğraf dosyaları. Hesaptan ÖNCE siliniyor: hata olursa hesap durur, kişi tekrar deneyebilir.
  // list en fazla 100 dosya verir; klasör boşalana kadar al-sil, al-sil
  const photos = db.storage.from("photos");
  let files = check(await photos.list(user.id, { limit: 100 }));
  while (files.length > 0) {
    const removed = check(await photos.remove(files.map(file => user.id + "/" + file.name)));
    if (removed.length === 0) {
      throw makeError("delete_failed");   // hiçbiri silinemedi: sonsuza kadar denemesin
    }
    files = check(await photos.list(user.id, { limit: 100 }));
  }

  // 3) Hesap: supabase.sql'deki delete_my_account. Profil, kombinler, yorumlar ve bildirimler de onunla birlikte silinir
  check(await db.rpc("delete_my_account"));

  // 4) Tarayıcıdaki oturumu kapat. Hata olursa önemli değil: hesap silindiği için getSession zaten oturumu kapatır
  try {
    await clearSession();
  } catch (error) {
    console.error(error);
  }
}

// --- Kombinler ---
// 🎥6️⃣ Plan 6. hafta "akışın verilerden oluşturulması": feed.js kartları bu listeden çizer.
// 🎥7️⃣ Plan 7. hafta: kombin ekleme (addFit), açıklamayı düzenleme (updateFit), silme (deleteFit).
// 🚀2️⃣ Kombinler Supabase'deki fits tablosunda. Sahibini, tarihi ve saati site göndermez, veri tabanı kendisi yazar (sahte kayıt eklenemesin).

// Okunacak sütunlar. "user:username" = username sütununu user adıyla ver: sayfa kodlarındaki eski adlar değişmesin diye
const FIT_COLUMNS = "id, user:username, date, time, photo, caption, voteCount:vote_count";

// Tablodan gelen satırdaki fotoğraf yolunu, img src'ye konabilen adrese çevirir
function toFit(row) {
  row.photo = db.storage.from("photos").getPublicUrl(row.photo).data.publicUrl;
  return row;
}

// 🚀2️⃣ Verilen günün kombinlerini döndürür, önce paylaşılan başta (eskiden hepsi gelirdi; artık internetten geldiği için sadece gereken gün)
async function getFits(date) {
  const rows = check(await db.from("fits").select(FIT_COLUMNS).eq("date", date).order("created_at"));
  return rows.map(toFit);
}

// 🚀2️⃣ Bir kişinin bütün kombinlerini döndürür (profil sayfası)
async function getUserFits(username) {
  const rows = check(await db.from("fits").select(FIT_COLUMNS).eq("username", username).order("created_at"));
  return rows.map(toFit);
}

// 🎥7️⃣ Yeni kombin ekler (feed.js'teki Paylaş formu çağırır).
// 🚀2️⃣ Sıra: fotoğrafı küçült → depoya yükle → kaydı ekle. Kayıt eklenemezse yüklenen dosya geri silinir (sahipsiz dosya kalmasın).
async function addFit(file, caption) {
  const blob = await resizeImage(file, 1280);
  const path = await uploadPhoto(blob);
  const result = await db.from("fits").insert({ photo: path, caption: caption });
  if (result.error) {
    await removePhoto(path);
  }
  check(result);
}

// 🎥7️⃣ id'si verilen kombinin açıklamasını değiştirir (feed.js'teki Düzenle butonu çağırır).
async function updateFit(fitId, newCaption) {
  check(await db.from("fits").update({ caption: newCaption }).eq("id", fitId));
}

// 🎥7️⃣ id'si verilen kombini siler; o kombine ait yorumlar ve oylar da silinir (sahipsiz kayıt kalmasın).
// 🚀2️⃣ Yorum ve oyları veri tabanı kendisi siliyor (supabase.sql'deki "on delete cascade"). Biz ayrıca fotoğraf dosyasını siliyoruz.
// .select("photo"): silinen satırın fotoğraf yolunu geri ver, hangi dosyayı sileceğimizi bilelim
async function deleteFit(fitId) {
  const deleted = check(await db.from("fits").delete().eq("id", fitId).select("photo"));
  for (const row of deleted) {
    await removePhoto(row.photo);
  }
}

// --- Oylar ---
// 🎥8️⃣ Plan 8. hafta "oylama (günde bir oy)": oy verme (addVote), oyu geri alma (removeVote).
// 🚀2️⃣ Karttaki "N oy" artık kombinin voteCount alanında hazır geliyor. Oy listesi siteye hiç gelmiyor: kimin kime oy verdiği gizli,
// herkes sadece kendi oyunu görebilir (getMyVote).

// 🚀2️⃣ Giriş yapan kişinin bugünkü oyu: { fitId } (oy vermediyse null). Veri tabanı zaten sadece kişinin kendi oyunu verir.
async function getMyVote() {
  return check(await db.from("votes").select("fitId:fit_id").eq("date", getToday()).maybeSingle());
}

// 🎥8️⃣ Oy verir (feed.js'teki "Günün en iyisi seç" butonu çağırır).
// 🚀2️⃣ upsert: bugün oyum yoksa ekler, varsa bu kombine taşır (voter + date aynı olan ikinci satır yazılamaz).
// "Kendine oy yok" ve "biten güne oy yok" kurallarını da veri tabanı kontrol eder; uymuyorsa hata fırlatır (own_fit, vote_closed).
async function addVote(fitId) {
  check(await db.from("votes").upsert({ fit_id: fitId }, { onConflict: "voter,date" }));
}

// 🎥8️⃣ Oyu geri alır (feed.js'teki "✓ Oyun burada" butonu çağırır): kişinin bugünkü oyu silinir.
async function removeVote() {
  const voter = await getSession();
  check(await db.from("votes").delete().eq("voter", voter).eq("date", getToday()));
}

// --- Günün sıralaması ---
// 🎥8️⃣ Plan 8. hafta "günün sıralaması (beraberlikler dahil)".
// Kombinleri oy sayısına göre çoktan aza sıralar ve sıra numarası verir.
// Beraberlikte aynı sıra: oylar 3, 3, 1 ise sıralar 1, 1, 2.
// Kazanan hiçbir yere kaydedilmez, her seferinde hesaplanır.
// 🚀2️⃣ Hesabı artık veri tabanı yapıyor (supabase.sql, daily_results); bu fonksiyonlar sadece sonucu alıyor.
// Kullananlar: akıştaki sıralama tablosu (feed.js), profildeki kazanma sayısı (profile.js), geçmiş (history.js).

// Tablodan gelen satırı sayfaların kullandığı şekle çevirir: { fit, voteCount, rank }
function toRankingRow(row) {
  return { fit: toFit(row), voteCount: row.voteCount, rank: row.rank };
}

// Verilen günün sıralaması
async function getRanking(date) {
  const rows = check(await db.from("daily_results").select(FIT_COLUMNS + ", rank").eq("date", date).order("rank").order("time"));
  return rows.map(toRankingRow);
}

// 🚀2️⃣ Bir kişinin bugünden önceki bütün kombinleri, o günkü sıralarıyla (geçmiş sayfası). En yeni gün başta.
// lt: "less than", bugünden küçük tarihler. Gün gün istek atmamak için hepsi tek seferde alınır.
async function getHistory(username) {
  const rows = check(await db.from("daily_results").select(FIT_COLUMNS + ", rank")
    .eq("username", username).lt("date", getToday())
    .order("date", { ascending: false }).order("rank").order("time"));
  return rows.map(toRankingRow);
}

// 🚀2️⃣ Kişi kaç gün kazandı? Sadece bitmiş günler, en az 1 oy (gt: "greater than", 0'dan büyük).
// Set: tekrar edenleri bir kere tutan liste. Aynı gün iki kombini birden 1. olduysa 1 gün sayılır.
async function getWinCount(username) {
  const rows = check(await db.from("daily_results").select("date")
    .eq("username", username).eq("rank", 1).gt("vote_count", 0).lt("date", getToday()));
  return new Set(rows.map(row => row.date)).size;
}

// --- Yorumlar ---
// 🎥6️⃣ Plan 6. hafta "yorumlar: ekleme, listeleme, kendi yorumunu silme".

// 🚀2️⃣ id'leri verilen kombinlerin yorumlarını döndürür, önce yazılan başta.
// Dıştaki döngü: id'ler adrese yazılıyor, adres çok uzamasın diye 100'er 100'er sorulur.
// İçteki döngü: Supabase bir seferde en fazla 1000 satır verir; tam 1000 geldiyse devamı da olabilir, sonrakini iste.
async function getComments(fitIds) {
  const comments = [];
  for (let i = 0; i < fitIds.length; i += 100) {
    const ids = fitIds.slice(i, i + 100);
    let from = 0;
    let page;
    do {
      page = check(await db.from("comments").select("id, fitId:fit_id, user:username, text")
        .in("fit_id", ids).order("created_at").order("id").range(from, from + 999));
      comments.push(...page);
      from += 1000;
    } while (page.length === 1000);
  }
  return comments;
}

// Yeni yorum ekler. 🚀2️⃣ id'yi ve yazan kişiyi veri tabanı koyar.
async function addComment(fitId, text) {
  check(await db.from("comments").insert({ fit_id: fitId, text: text }));
}

// id'si verilen yorumu siler. 🚀2️⃣ Veri tabanı sadece kişinin kendi yorumunu sildirir.
async function deleteComment(commentId) {
  check(await db.from("comments").delete().eq("id", commentId));
}

// --- Bildirimler ---
// 🚀4️⃣ Bildirimleri veri tabanı ekler (supabase.sql, 5. ve 6. bölüm). Herkes sadece kendi bildirimlerini okuyabilir.

// Son 50 bildirim, en yeni başta: { id, type, actor, isRead, createdAt, fit }
// type: "comment" / "reply" / "vote" · actor: yapan kişi (oyda null, gizli)
// fit:fits(...): bildirimin ait olduğu kombini de aynı istekte getirir (fit_id ile bağlı oldukları için)
async function getNotifications() {
  const rows = check(await db.from("notifications")
    .select(`id, type, actor, isRead:is_read, createdAt:created_at, fit:fits(${FIT_COLUMNS})`)
    .order("created_at", { ascending: false }).limit(50));
  rows.forEach(function (row) {
    toFit(row.fit);   // fotoğraf yolunu adrese çevir
  });
  return rows;
}

// Okunmamış bildirim sayısı (menüdeki sayı). count: say · head: satırları gönderme, sadece sayıyı ver
async function getUnreadCount() {
  const result = await db.from("notifications").select("id", { count: "exact", head: true }).eq("is_read", false);
  check(result);
  return result.count;
}

// Verilen zamana kadarki (o an dahil) bildirimleri okundu yapar. lte: "less than or equal", küçük ya da eşit
async function markNotificationsRead(until) {
  check(await db.from("notifications").update({ is_read: true }).eq("is_read", false).lte("created_at", until));
}


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   getToday()            bugünün tarihi (Türkiye saatiyle, "2026-12-17")
//   check(cevap)          🚀1️⃣ Supabase cevabında hata varsa fırlatır, yoksa veriyi verir
//   errorMessage(hata)    🚀1️⃣ hatayı Türkçe mesaja çevirir
//   makeError(kod)        🚀1️⃣ kodu olan hata üretir
//   avatarURL(yol)        🚀1️⃣ depodaki dosya yolunu resim adresine çevirir (boşsa varsayılan resim)
//   getUsers()            bütün kullanıcıları verir
//   checkSignup(ad, kod)  🚀1️⃣ davet kodu ve kullanıcı adı uygun mu; değilse hata fırlatır
//   signUp(kod, ad, eposta, şifre)  🚀1️⃣ yeni üye oluşturur, oturumunu açar
//   signIn(eposta, şifre) 🚀1️⃣ oturum açar (setSession'ın yerine)
//   getSession()          şu an kim giriş yapmış (yoksa null)
//   clearSession()        çıkış: oturumu kapatır
//   resizeImage(dosya, ölçü, kare)  🚀2️⃣ fotoğrafı küçültüp JPEG yapar (🚀3️⃣ kare: sadece o parçayı alır)
//   uploadPhoto(dosya)              🚀2️⃣ fotoğrafı depoya yükler, dosya yolunu verir
//   removePhoto(yol)                🚀2️⃣ depodaki dosyayı siler
//   updateProfile(bio, dosya, kare, kaldır)  🚀3️⃣ bio ve profil fotoğrafını kaydeder, yeni profili verir
//   deleteAccount(şifre)            🚀3️⃣ şifreyi kontrol eder; fotoğrafları ve hesabı siler
//   toFit(satır) / toRankingRow(satır)   🚀2️⃣ tablodan gelen satırı sayfaların kullandığı şekle çevirir
//   getFits(tarih)        o günün kombinlerini verir
//   getUserFits(ad)       🚀2️⃣ o kişinin bütün kombinlerini verir
//   addFit(dosya, açıklama)         🎥7️⃣ yeni kombin ekler (tarihi, saati ve sahibini veri tabanı yazar)
//   updateFit(fitId, caption)       🎥7️⃣ o kombinin açıklamasını değiştirir
//   deleteFit(fitId)                🎥7️⃣ kombini, yorumlarını, oylarını ve fotoğraf dosyasını siler
//   getMyVote()                     🚀2️⃣ benim bugünkü oyum (yoksa null)
//   addVote(fitId)                  🎥8️⃣ bugünkü oyumu bu kombine verir / taşır
//   removeVote()                    🎥8️⃣ bugünkü oyumu siler (oyu geri alma)
//   getRanking(tarih)               🎥8️⃣ o günün sıralaması (beraberlikte aynı sıra)
//   getHistory(ad)                  🚀2️⃣ kişinin geçmiş kombinleri, o günkü sıralarıyla
//   getWinCount(ad)                 🚀2️⃣ kişinin kazandığı gün sayısı
//   getComments(fitIds)   o kombinlerin yorumlarını verir
//   addComment(fitId, text)         yeni yorum ekler
//   deleteComment(id)     o id'li yorumu siler
//   getNotifications()              🚀4️⃣ son 50 bildirim
//   getUnreadCount()                🚀4️⃣ okunmamış bildirim sayısı
//   markNotificationsRead(zaman)    🚀4️⃣ o zamana kadarkileri okundu yapar
//
// SUPABASE KÜTÜPHANESİNDEN KULLANILANLAR
//   db.from("tablo").select("sütunlar")           🚀1️⃣ tablodan satırları okur ("yeni_ad:sütun" → o adla verir)
//   .insert({...}) / .update({...}) / .delete()   🚀2️⃣ satır ekler / değiştirir / siler
//   .upsert({...}, { onConflict: "..." })         🚀2️⃣ yoksa ekler, varsa değiştirir
//   .eq / .lt / .lte / .gt / .in("sütun", değer)  eşit / küçük / küçük-eşit / büyük / listedekilerden biri olan satırlar
//   .limit(n)                                     🚀4️⃣ en fazla n satır verir
//   .order("sütun")                               sıralar ({ ascending: false } → büyükten küçüğe)
//   .range(ilk, son)                              🚀2️⃣ sadece o sıradaki satırları verir
//   .maybeSingle()                                🚀1️⃣ liste yerine tek satır (yoksa null) verir
//   db.rpc("fonksiyon", { ... })                  🚀1️⃣ supabase.sql'deki bir fonksiyonu çalıştırır
//   db.auth.signUp / signInWithPassword / getSession / signOut   🚀1️⃣ kayıt / giriş / oturum var mı / çıkış
//   .single()                                     🚀3️⃣ tek satır verir (yoksa hata)
//   db.storage.from("photos").upload / remove / getPublicUrl     depoya dosya yükler / siler / adresini verir
//   db.storage.from("photos").list(klasör)        🚀3️⃣ klasördeki dosyaları listeler
//
// KULLANILAN HAZIR FONKSİYONLAR
//   localStorage.removeItem                       tarayıcı deposundan siler (eski sürümün kayıtları)
//   new Date().toLocaleDateString("sv-SE", ...)   🚀2️⃣ tarihi "2026-12-17" biçiminde yazar
//   liste.map(...)         🚀2️⃣ her elemanı çevirip yeni liste yapar
//   liste.forEach(...)     her eleman için bir iş yapar
//   liste.push(...x)       🚀2️⃣ x listesindeki elemanların hepsini sona ekler
//   liste.slice(a, b)      🚀2️⃣ listenin a'dan b'ye kadarki parçası
//   new Set(liste).size    🚀2️⃣ tekrarları atınca kaç farklı eleman var
//   metin.padStart(2, "0") "5" i "05" yapar
//   sayı.toString(16)      🚀2️⃣ sayıyı 16'lık sistemde yazar (0-9, a-f)
//   crypto.getRandomValues 🚀2️⃣ tahmin edilemez rastgele sayılar üretir
//   createImageBitmap / canvas.drawImage / canvas.toBlob   🚀2️⃣ resmi açar / çizer / dosyaya çevirir
//   Math.min / max / round 🚀2️⃣ en küçük / en büyük / yuvarla
// ----------------------------------------------------------------------
