// FitCheck - giriş sayfası (index.html)de var sadec bu. session da htmlde yok
// Giriş formunu JavaScript ile doğrular, doğruysa oturumu açıp akışa gönderir.
// 🚀1️⃣ Şifre kontrolü artık burada değil Supabase'de yapılıyor: şifre tarayıcıya hiç gelmiyor. Kullanıcı adı yerine e-posta ile girilir.

const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const loginButton = loginForm.querySelector("button");   // 🚀1️⃣ cevap beklerken kilitlemek için

// 🚀1️⃣ Zaten giriş yapmış kişi bu sayfayı açarsa tekrar şifre sormadan akışa gönder
async function skipIfLoggedIn() {
  try {
    if (await getSession() !== null) {
      window.location.href = "feed.html";
    }
  } catch (error) {
    // Cevap alınamadıysa (internet yok) bir şey yapma: form açık kalsın, kişi kendisi giriş yapmayı denesin
  }
}

skipIfLoggedIn();

loginForm.addEventListener("submit", async function (e) {
  e.preventDefault(); // formun kendi kendine gönderilmesini durdur

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  // 1. kontrol: boş alan
  if (email === "" || password === "") {
    loginError.textContent = "E-posta ve şifre boş bırakılamaz.";
    return;
  }

  // 🚀1️⃣ Buradan sonrası internetten cevap bekliyor: buton kilitlensin, iki kere basılmasın
  loginError.textContent = "";
  loginButton.disabled = true;
  loginButton.textContent = "Giriş yapılıyor…";

  // 2. kontrol: 🚀1️⃣ e-posta ve şifre doğru mu, Supabase bakıyor. Yanlışsa signIn hata fırlatır, catch'e düşer
  try {
    await signIn(email, password);

    // Doğru: oturum açıldı, akışa git
    window.location.href = "feed.html";
  } catch (error) {
    loginError.textContent = errorMessage(error);   // hatayı Türkçe mesaja çevir (storage.js)
    loginButton.disabled = false;                   // tekrar denenebilsin
    loginButton.textContent = "Giriş yap";
  }
});


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   skipIfLoggedIn()      🚀1️⃣ zaten giriş yapılmışsa akışa gönderir
//   (isimsiz) submit      addEventListener'a verilen function (e) { ... }; form gönderilince tarayıcı onu çağırır
//
// STORAGE.JS'TEN KULLANILANLAR
//   getSession, signIn, errorMessage (🚀1️⃣; getUser ve setSession artık kullanılmıyor)
//
// KULLANILAN HAZIR FONKSİYONLAR
//   document.getElementById("...")       id'si verilen etiketi bulur
//   form.addEventListener("submit", ...) form gönderilince fonksiyonu çalıştırır
//   e.preventDefault()                   formun kendi gönderilmesini durdurur
//   metin.trim()                         baştaki ve sondaki boşlukları siler
//   🚀1️⃣ form.querySelector("button")    formun içindeki butonu bulur
//   🚀1️⃣ try { } catch (error) { }       içerideki iş hata fırlatırsa catch kısmı çalışır
//   .value, .textContent, .disabled, window.location.href (fonksiyon değil, özellik)
//                                        kutudaki yazı / etiketin yazısı / kilitli mi / sayfa adresi
// ----------------------------------------------------------------------