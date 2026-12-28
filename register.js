// FitCheck - kayıt sayfası (register.html)
// 🚀1️⃣ Veri tabanı geçişi, Adım 1: davet kodu ile yeni üye kaydı.
// Formu login.js'teki gibi doğrular; her şey doğruysa üyeliği açar ve akışa gönderir.
//
// Kontrol sırası: boş alan → kullanıcı adı biçimi → e-posta biçimi → şifre uzunluğu → şifreler aynı mı
//                 → davet kodu ve kullanıcı adı uygun mu (veri tabanına sorulur) → kayıt

const registerForm = document.getElementById("register-form");
const registerError = document.getElementById("register-error");
const registerButton = registerForm.querySelector("button");
const usernameInput = document.getElementById("username");
const emailInput = document.getElementById("email");

// Kullanıcı adı yazılırken büyük harfler küçülsün ("Sude" → "sude").
// if: değişen bir şey yoksa kutuya dokunma, yoksa imleç her harfte sona atlar.
usernameInput.addEventListener("input", function () {
  const lower = usernameInput.value.toLowerCase();
  if (usernameInput.value !== lower) {
    usernameInput.value = lower;
  }
});

registerForm.addEventListener("submit", async function (e) {
  e.preventDefault(); // formun kendi kendine gönderilmesini durdur
  registerError.textContent = "";   // önceki denemenin hatası kalmasın

  const code = document.getElementById("invite-code").value.trim();
  const username = usernameInput.value.trim();
  const email = emailInput.value.trim();
  const password = document.getElementById("password").value;            // şifreye trim yok: boşluk da şifrenin parçası olabilir
  const passwordAgain = document.getElementById("password-again").value;

  // 1. kontrol: boş alan
  if (code === "" || username === "" || email === "" || password === "" || passwordAgain === "") {
    registerError.textContent = "Bütün alanları doldurmalısın.";
    return;
  }

  // 2. kontrol: kullanıcı adı biçimi. Aynı kural veri tabanında da var (supabase.sql, profiles tablosu).
  // ^ baş, $ son, [a-z0-9_] izin verilen karakterler, {3,20} en az 3 en çok 20 tane
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    registerError.textContent = "Kullanıcı adı 3-20 karakter olmalı; sadece küçük harf (Türkçe karakter yok), rakam ve alt çizgi kullanabilirsin.";
    return;
  }

  // 3. kontrol: e-posta biçimi. checkValidity: type="email" kutusunun tarayıcıdaki hazır kontrolü (@ var mı gibi)
  if (!emailInput.checkValidity()) {
    registerError.textContent = "Geçerli bir e-posta yaz.";
    return;
  }

  // 4. kontrol: şifre uzunluğu
  if (password.length < 8) {
    registerError.textContent = "Şifre en az 8 karakter olmalı.";
    return;
  }

  // 5. kontrol: iki şifre aynı mı
  if (password !== passwordAgain) {
    registerError.textContent = "Şifreler aynı değil.";
    return;
  }

  // Buradan sonrası internetten cevap bekliyor: buton kilitlensin ki iki kere basılıp iki kayıt denenmesin
  registerButton.disabled = true;
  registerButton.textContent = "Kaydediliyor…";

  try {
    // 6. kontrol: davet kodu doğru mu, kullanıcı adı boşta mı (değilse checkSignup hata fırlatır, catch'e düşer)
    await checkSignup(username, code);

    // Doğru: üyeliği aç (oturum da açılır), akışa git
    await signUp(code, username, email, password);
    window.location.href = "feed.html";
  } catch (error) {
    registerError.textContent = errorMessage(error);   // hatayı Türkçe mesaja çevir (storage.js)
    registerButton.disabled = false;                   // tekrar denenebilsin
    registerButton.textContent = "Kayıt ol";
  }
});


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   Adı olan fonksiyon yok, iki isimsiz fonksiyon var:
//   (isimsiz) input       kullanıcı adını yazılırken küçük harfe çevirir
//   (isimsiz) submit      formu kontrol eder, üyeliği açar, akışa gönderir
//
// STORAGE.JS'TEN KULLANILANLAR
//   checkSignup, signUp, errorMessage
//
// KULLANILAN HAZIR FONKSİYONLAR
//   document.getElementById("...")       id'si verilen etiketi bulur
//   form.querySelector("button")         formun içindeki butonu bulur
//   addEventListener("input" / "submit") kutuya yazılınca / form gönderilince çalıştırır
//   e.preventDefault()                   formun kendi gönderilmesini durdurur
//   metin.toLowerCase()                  büyük harfleri küçültür
//   metin.trim()                         baştaki ve sondaki boşlukları siler
//   /kalıp/.test(metin)                  metin kalıba uyuyor mu (true / false)
//   input.checkValidity()                kutunun türüne göre hazır kontrol (e-posta biçimi)
//   try { } catch (error) { }            içerideki işlerden biri hata fırlatırsa catch kısmı çalışır
//   .value, .textContent, .disabled, .length, window.location.href (fonksiyon değil, özellik)
//        kutudaki yazı / etiketin yazısı / kilitli mi / uzunluk / sayfa adresi
// ----------------------------------------------------------------------
