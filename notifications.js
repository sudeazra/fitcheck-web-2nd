// FitCheck - bildirimler sayfası (notifications.html)
// 🚀4️⃣ Veri tabanı geçişi, Adım 4: yorum, @yanıt ve oy bildirimleri.
// Bildirimleri site üretmiyor: yorum yazılınca ya da oy verilince veri tabanı kendisi ekliyor (supabase.sql, 5. ve 6. bölüm).
// Bu sayfa sadece listeler ve okundu yapar. Menüdeki sayıyı session.js yazıyor.

const notificationList = document.getElementById("notification-list");

// Metni güvenli hale getirir (feed.js'teki ile aynı): < > gibi işaretler HTML etiketi sanılmasın
function escapeHTML(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Bildirimin yazısı, türüne göre. Oyda isim yok: kimin oy verdiği gizli, veri tabanı da adını yazmıyor.
function notificationText(notification) {
  if (notification.type === "comment") {
    return `<b>${escapeHTML(notification.actor)}</b> kombinine yorum yaptı`;
  }
  if (notification.type === "reply") {
    return `<b>${escapeHTML(notification.actor)}</b> sana yanıt verdi`;
  }
  return `Kombinin ${notification.fit.voteCount} oy aldı`;   // kombin başına tek oy bildirimi var, sayı güncel oy sayısı
}

// Tıklayınca gidilecek yer. Kombin bugünse akıştaki kartı, eskiyse sahibinin geçmişi.
// #fit-...: sayfa açılınca o kombine kaydırılsın (links.js, scrollToFit)
function notificationLink(fit) {
  if (fit.date === getToday()) {
    return "feed.html#fit-" + fit.id;
  }
  return "history.html?user=" + encodeURIComponent(fit.user) + "#fit-" + fit.id;
}

// "2026-12-28T19:49:00+00:00" → "bugün 22:49" ya da "27 Aralık 22:49" (Türkiye saatiyle)
function formatWhen(createdAt) {
  const d = new Date(createdAt);
  const zone = "Europe/Istanbul";
  const time = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: zone });
  if (d.toLocaleDateString("sv-SE", { timeZone: zone }) === getToday()) {
    return "bugün " + time;
  }
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: zone }) + " " + time;
}

// Listeyi yazar, sonra hepsini okundu yapar
async function showNotifications() {
  if (await getSession() === null) return;   // giriş yapılmamış: session.js zaten giriş sayfasına gönderiyor
  const notifications = await getNotifications();   // en yeni başta

  if (notifications.length === 0) {
    notificationList.innerHTML = "<p>Henüz bildirimin yok.</p>";
    return;
  }

  notificationList.innerHTML = "";   // "Yükleniyor…" yazısını sil
  notifications.forEach(function (notification) {
    // Satırın tamamı link: solda kombinin küçük fotoğrafı, sağda yazı ve zaman
    const row = document.createElement("a");
    row.className = "bildirim";
    if (!notification.isRead) {
      row.classList.add("okunmadi");   // okunmamışlar sarı zeminde (style.css)
    }
    row.href = notificationLink(notification.fit);
    row.innerHTML = `
      <img src="${notification.fit.photo}" alt="" width="56" height="56">
      <span>
        ${notificationText(notification)}
        <small>${formatWhen(notification.createdAt)}</small>
      </span>
    `;
    notificationList.appendChild(row);
  });

  // Liste çizildikten SONRA okundu yap: yeniler bu açılışta sarı görünsün, bir sonrakinde normal.
  // En yeni satırın zamanı veriliyor: liste gelirken düşen yeni bir bildirim, görülmeden okundu sayılmasın.
  await markNotificationsRead(notifications[0].createdAt);
  await showUnreadCount();   // menüdeki sayı da güncellensin (session.js)
}

// Veri alınamazsa (ör. internet yok) sebebi yazsın
showNotifications().catch(function (error) {
  if (notificationList.querySelector(".bildirim") === null) {   // liste çizildiyse dursun, sadece okundu yapılamamıştır
    notificationList.innerHTML = "<p>Yüklenemedi.</p>";
  }
  showPageError(errorMessage(error));
});


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   escapeHTML(metin)          < > işaretlerini zararsız yapar (feed.js'teki ile aynı)
//   notificationText(b)        bildirimin yazısı: yorum / yanıt / oy
//   notificationLink(fit)      tıklayınca gidilecek adres
//   formatWhen(zaman)          "bugün 22:49" / "27 Aralık 22:49"
//   showNotifications()        listeyi yazar, okundu yapar
//
// STORAGE.JS'TEN KULLANILANLAR
//   getSession, getNotifications, markNotificationsRead, getToday, errorMessage
//
// SESSION.JS'TEN KULLANILANLAR
//   showUnreadCount, showPageError
//
// KULLANILAN HAZIR FONKSİYONLAR
//   tarih.toLocaleDateString / toLocaleTimeString   tarihi / saati istenen dilde ve saat diliminde yazar
//   encodeURIComponent(metin)                       metni adrese yazılabilir hale getirir
//   eleman.classList.add("ad")                      etikete class ekler
//   iş().catch(...)                                 iş hata fırlatırsa içindeki fonksiyonu çalıştırır
// ----------------------------------------------------------------------
