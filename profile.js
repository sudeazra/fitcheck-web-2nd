// FitCheck - profil sayfası (profile.html)
// 🎥9️⃣ Plan 8. hafta "profil sayfasının verilerden oluşturulması (kazanma ve paylaşım sayısı dahil)" (9. haftada yapıldı):
// profil bilgileri, istatistikler ve bugünkü kombinler elle yazılmıyor, veriden (storage.js) geliyor.
// Adreste ?user=gece varsa gece'nin profili (akışta isme tıklayınca), yoksa giriş yapan kişinin profili (menüde "Profilim").
// Kombinlerde Düzenle / Sil, oy ve yorum yazma yok; sadece gösterim.
// 🚀3️⃣ Kendi profilinde "Profili düzenle" var (bio, fotoğraf, hesap silme): o kısım profile-edit.js'te.
//
// PLAN → NEREDE (Cmd + F ile başlığı arat)
//   8. hafta  Profil sayfasının verilerden oluşturulması .. showProfile   (planda 8. hafta, 9. haftada yapıldı)
//             Kimin profili (?user=) ...................... "--- Kimin profili"
//             Profil bilgileri (foto, ad, bio) ............ "--- Profil bilgileri"
//             Paylaşım sayısı ve kazanma sayısı ........... "--- İstatistikler" (kazanma: storage.js getWinCount)
//             Bugünkü kombinleri ve yorumları ............. "--- Bugünkü kombinleri"

// Kullanıcının yazdığı metni (açıklama, yorum) güvenli hale getirir (feed.js'teki ile aynı):
// < > gibi işaretler HTML etiketi sanılmasın, düz yazı olarak görünsün.
function escapeHTML(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// 🚀3️⃣ Fotoğraf, ad ve bio'yu sayfaya yazar. Ayrı fonksiyon: düzenleme kaydedilince profile-edit.js de çağırıyor.
// isMine: bu profil giriş yapan kişinin mi (true / false)
function showProfileInfo(user, isMine) {
  const avatar = document.getElementById("profile-avatar");
  avatar.src = user.avatar;
  avatar.alt = user.username + " profil fotoğrafı";
  avatar.classList.toggle("buyut", user.avatar !== DEFAULT_AVATAR);   // tıklanınca büyüsün (photo-viewer.js); varsayılan resimde gerek yok
  document.getElementById("profile-name").textContent = user.username;

  // Bio boşsa: kendi profilinde hatırlatma, başkasının profilinde hiçbir şey
  const bio = document.getElementById("profile-bio");
  bio.textContent = user.bio;
  bio.classList.toggle("soluk", user.bio === "");   // hatırlatma yazısı soluk renkte (style.css .soluk)
  if (user.bio === "" && isMine) {
    bio.textContent = "Henüz bio eklemedin.";
  }
}

// Profil sayfasını veriden doldurur
async function showProfile() {
  const currentUser = await getSession();
  if (currentUser === null) return;   // 🚀2️⃣ giriş yapılmamış: session.js zaten giriş sayfasına gönderiyor
  const users = await getUsers();

  // --- Kimin profili ---
  // Adresteki ?user= bilgisini oku. O isimde biri yoksa (ya da adreste yoksa) giriş yapan kişinin profili.
  const params = new URLSearchParams(window.location.search);
  const username = params.get("user");
  let user = users.find(u => u.username === username);
  if (!user) {
    user = users.find(u => u.username === currentUser);
  }

  // --- Profil bilgileri ---
  const isMine = user.username === currentUser;
  showProfileInfo(user, isMine);   // 🚀3️⃣
  if (isMine) {
    setupProfileEdit(user);        // 🚀3️⃣ "Profili düzenle" butonu (profile-edit.js)
  }
  // "Geçmiş kombinlerini gör" linki bu kişinin geçmişine gitsin (history.js adresteki ?user='ı okuyor)
  document.getElementById("history-link").href = "history.html?user=" + encodeURIComponent(user.username);

  // --- İstatistikler ---
  // Toplam paylaşım: bu kişinin bütün kombinleri (bugün + geçmiş)
  // 🚀2️⃣ Promise.all: iki isteği aynı anda gönderir, ikisi de gelince devam eder (sırayla beklemekten hızlı)
  const [userFits, winCount] = await Promise.all([getUserFits(user.username), getWinCount(user.username)]);
  document.getElementById("fit-count").textContent = userFits.length;

  // Kazanma sayısı: sadece kapanmış günler (bugün hariç, bugünün sıralaması daha bitmedi).
  // O günün 1. sırasında (en az 1 oyla) onun kombini varsa o gün kazanmış sayılır. Beraberlikte 1. olanların hepsi kazanır.
  // 🚀2️⃣ Hesap storage.js'teki getWinCount'ta; gün gün sormak yerine tek istekte geliyor.
  document.getElementById("win-count").textContent = winCount;

  // --- Bugünkü kombinleri ---
  // Bu kişinin bugünkü kombinleri: foto, açıklama, saat · oy sayısı, yorumlar (sadece okunur).
  const profileFits = document.getElementById("profile-fits");
  const todayFits = userFits.filter(f => f.date === getToday());

  if (todayFits.length === 0) {
    profileFits.innerHTML = "<p>Bugün henüz kombin paylaşılmadı.</p>";
    return;
  }

  const comments = await getComments(todayFits.map(fit => fit.id));   // 🚀2️⃣ sadece bu kombinlerin yorumları
  profileFits.innerHTML = "";   // 🚀2️⃣ "Yükleniyor…" yazısını sil

  todayFits.forEach(function (fit) {
    const fitComments = comments.filter(c => c.fitId === fit.id);

    // Yorum listesi (yoksa "Henüz yorum yok."); butonsuz
    let commentsHTML = "";
    if (fitComments.length === 0) {
      commentsHTML = "<p>Henüz yorum yok.</p>";
    } else {
      commentsHTML = "<ul>";
      fitComments.forEach(function (comment) {
        commentsHTML += `<li><b>${userLink(comment.user)}:</b> ${commentHTML(comment.text, users)}</li>`;
      });
      commentsHTML += "</ul>";
    }

    const article = document.createElement("article");
    article.innerHTML = `
      <img class="buyut" src="${fit.photo}" alt="${escapeHTML(fit.user)} kombini" width="250">
      <p>${escapeHTML(fit.caption)}</p>
      <p><small>${fit.time} · ${fit.voteCount} oy</small></p>

      <section>
        <h3>Yorumlar</h3>
        ${commentsHTML}
      </section>
    `;
    profileFits.appendChild(article);
  });
}

// 🚀2️⃣ Veri alınamazsa (ör. internet yok) sayfa yarım kalmasın, sebebi yazsın
showProfile().catch(function (error) {
  document.getElementById("profile-fits").innerHTML = "<p>Yüklenemedi.</p>";
  showPageError(errorMessage(error));
});


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   escapeHTML(metin)     kullanıcı yazısındaki < > işaretlerini zararsız yapar (feed.js'teki ile aynı)
//   showProfileInfo(user, isMine)  🚀3️⃣ fotoğraf, ad ve bio'yu sayfaya yazar
//   showProfile()         🎥9️⃣ kimin profili olduğunu bulur; bilgileri, istatistikleri ve bugünkü kombinleri yazar
//
// STORAGE.JS'TEN KULLANILANLAR
//   getSession, getUsers, getUserFits (🚀2️⃣), getWinCount (🚀2️⃣), getComments, getToday, errorMessage, DEFAULT_AVATAR (🚀3️⃣)
//
// SESSION.JS'TEN KULLANILANLAR
//   showPageError (🚀2️⃣)
//
// LINKS.JS VE PROFILE-EDIT.JS'TEN KULLANILANLAR (🚀3️⃣)
//   userLink, commentHTML, setupProfileEdit
//
// KULLANILAN HAZIR FONKSİYONLAR
//   🎥9️⃣ new URLSearchParams(window.location.search)   adresin ? sonrasını ("?user=gece") okunur hale getirir
//   🎥9️⃣ params.get("user")              adresteki user bilgisinin değeri ("gece"; yoksa null)
//   🚀2️⃣ Promise.all([a, b])             işleri aynı anda başlatır, hepsi bitince sonuçları verir
//   🚀2️⃣ iş().catch(...)                 iş hata fırlatırsa içindeki fonksiyonu çalıştırır
//   🚀3️⃣ classList.toggle("ad", koşul)   koşul doğruysa class'ı ekler, değilse kaldırır
//   🚀2️⃣ encodeURIComponent(metin)       metni adrese yazılabilir hale getirir
//   document.getElementById(...)         id'si verilen etiketi bulur
//   document.createElement("article")    yeni boş etiket üretir
//   eleman.appendChild(x)                x'i sayfaya, elemanın içine takar
//   liste.filter / find / map / forEach  kombinleri, kullanıcıyı, yorumları işler
//   metin.replaceAll(a, b)               escapeHTML'de işaretleri değiştirir
//   .src, .alt, .href, .textContent, .innerHTML, .length (fonksiyon değil, özellik)
//        resmin yolu / alt yazısı, linkin adresi, içine yazı / HTML yaz, kaç eleman var
// ----------------------------------------------------------------------
