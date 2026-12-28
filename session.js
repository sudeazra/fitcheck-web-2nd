// FitCheck - oturum kontrolü ve çıkış (feed, profile, history, notifications) hepsinde lazımdı

// Giriş yapılmamışsa giriş sayfasına gönder/ (koruma)
// 🚀1️⃣ Oturum artık Supabase'den soruluyor. İnternet yoksa cevap gelmez ve hata oluşur: bu "giriş yapılmamış"
// demek değil, o yüzden kullanıcıyı atmıyoruz, sadece mesaj gösteriyoruz.
async function checkSession() {
  try {
    const currentUser = await getSession();
    if (currentUser === null) {
      window.location.href = "index.html";
      return;
    }
    showUnreadCount();   // 🚀4️⃣ menüdeki bildirim sayısı
  } catch (error) {
    showPageError(errorMessage(error));
  }
}

// 🚀4️⃣ Menüde "Bildirimler"in yanına okunmamış sayısını yazar. Okunmamış yoksa gizli kalır.
// Sayı alınamazsa sayfa bozulmasın diye hata sadece Console'a yazılır.
async function showUnreadCount() {
  const badge = document.getElementById("unread-count");
  try {
    const count = await getUnreadCount();
    badge.textContent = count > 99 ? "99+" : count;
    badge.hidden = (count === 0);
  } catch (error) {
    console.error(error);
  }
}

// 🚀1️⃣ Mesajı sayfanın en üstünde gösterir. Üst üste hata olursa yeni kutu açmaz, aynı kutunun yazısını değiştirir.
function showPageError(message) {
  let box = document.getElementById("page-error");
  if (box === null) {
    box = document.createElement("p");
    box.id = "page-error";                          // görünüşü style.css'te
    document.querySelector("main").prepend(box);    // main'in en başına koy
  }
  box.textContent = message;
}

// 🚀2️⃣ Mesajı kaldırır (yeni bir işe başlarken eskisi kalmasın)
function hidePageError() {
  const box = document.getElementById("page-error");
  if (box !== null) {
    box.remove();
  }
}

checkSession();

// Çıkış linki: oturumu kapat, giriş sayfasına dön
const logoutLink = document.getElementById("logout-link");

logoutLink.addEventListener("click", async function (e) {
  e.preventDefault(); // linkin hemen sayfa değiştirmesini durdur
  try {
    await clearSession();
    window.location.href = "index.html";
  } catch (error) {
    showPageError(errorMessage(error));   // 🚀1️⃣ çıkış yapılamadıysa (internet yok) sayfada kal, sebebini yaz
  }
});


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   checkSession()        giriş yapılmamışsa index.html'e gönderir
//   showUnreadCount()     🚀4️⃣ menüye okunmamış bildirim sayısını yazar
//   showPageError(mesaj)  🚀1️⃣ mesajı sayfanın en üstünde gösterir
//   hidePageError()       🚀2️⃣ o mesajı kaldırır
//
// STORAGE.JS'TEN KULLANILANLAR
//   getSession, clearSession, errorMessage (🚀1️⃣), getUnreadCount (🚀4️⃣)
//
// KULLANILAN HAZIR FONKSİYONLAR
//   document.getElementById("...")       Çıkış linkini bulur
//   link.addEventListener("click", ...)  linke tıklanınca fonksiyonu çalıştırır
//   e.preventDefault()                   linkin hemen sayfa değiştirmesini durdurur
//   🚀1️⃣ document.createElement("p")     yeni boş etiket üretir
//   🚀1️⃣ main.prepend(x)                 x'i main'in en başına koyar
//   🚀1️⃣ try { } catch (error) { }       içerideki iş hata fırlatırsa catch kısmı çalışır
//   window.location.href (özellik)       sayfayı index.html'e götürür
// ----------------------------------------------------------------------