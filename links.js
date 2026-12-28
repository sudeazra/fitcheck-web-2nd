// FitCheck - kullanıcı adı linkleri (akış, profil, geçmiş; üç sayfada da lazımdı)
// 🚀3️⃣ Veri tabanı geçişi, Adım 3: yorumlardaki isimlere tıklayınca o kişinin profili açılıyor.
// escapeHTML bu dosyada yok, sayfaların kendi dosyasındaki (feed.js, profile.js, history.js) kullanılıyor.

// Kullanıcı adını profil linki yapar: <a href="profile.html?user=gece">gece</a>
// encodeURIComponent: ad adrese güvenli yazılsın · escapeHTML: ad HTML etiketi sanılmasın
function userLink(username) {
  return `<a class="isim-link" href="profile.html?user=${encodeURIComponent(username)}">${escapeHTML(username)}</a>`;
}

// Yorum metnini sayfaya konacak hale getirir: başında "@ad" varsa ve öyle bir üye varsa o kısım link olur.
// users: bütün üyeler (getUsers). Üye yoksa (yanlış yazılmış ya da hesabı silinmiş) düz yazı kalır.
function commentHTML(text, users) {
  // Kalıp: ^@ → başta @ ; ([a-z0-9_]{3,20}) → kullanıcı adı ; (?![a-z0-9_]) → adın devamı olmasın
  const match = text.match(/^@([a-z0-9_]{3,20})(?![a-z0-9_])/);
  // match[0] = "@gece", match[1] = "gece"
  if (match === null || !users.some(u => u.username === match[1])) {
    return escapeHTML(text);
  }
  const rest = text.slice(match[0].length);   // "@gece"den sonrası
  return `<a href="profile.html?user=${encodeURIComponent(match[1])}">@${escapeHTML(match[1])}</a>${escapeHTML(rest)}`;
}

// 🚀4️⃣ Bildirimden gelindiyse adresin sonunda "#fit-<kombin id>" vardır: o kartı bulup ekrana getirir ve kısa süre vurgular.
// container: kartların bulunduğu yer. Kartlar sonradan çizildiği için tarayıcı bunu kendisi yapamıyor.
async function scrollToFit(container) {
  const target = document.getElementById(window.location.hash.slice(1));   // slice(1): baştaki # işaretini at
  if (target === null || !container.contains(target)) return;

  // Üstteki fotoğraflar yüklenince sayfa uzar ve kart aşağı kayar; o yüzden önce karta kadarki fotoğraflar beklenir
  const waits = [];
  for (const card of container.querySelectorAll("article")) {
    const image = card.querySelector(".buyut");
    image.loading = "eager";                           // "lazy" ise beklemeden indir
    waits.push(image.decode().catch(function () {}));  // decode: resim hazır olunca biter; yüklenemezse de devam et
    if (card === target) break;
  }
  await Promise.all(waits);

  target.scrollIntoView({ behavior: "smooth", block: "start" });
  target.classList.add("vurgu");                       // görünüşü style.css'te
}


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   userLink(ad)                 adı o kişinin profiline giden link yapar
//   commentHTML(metin, users)    yorumun başındaki @ad'ı link yapar, kalanını zararsız düz yazı yapar
//   scrollToFit(container)       🚀4️⃣ adresteki #fit-... kartına kaydırır
//
// KULLANILAN HAZIR FONKSİYONLAR
//   encodeURIComponent(metin)    metni adrese yazılabilir hale getirir
//   metin.match(/kalıp/)         kalıba uyan parçayı bulur (yoksa null)
//   metin.slice(n)               metnin n. karakterden sonrası
//   resim.decode()               🚀4️⃣ resim yüklenip hazır olana kadar bekler (await ile)
//   eleman.scrollIntoView(...)   🚀4️⃣ sayfayı o elemana kaydırır
//   liste.some(...)              koşula uyan en az bir eleman var mı (true / false)
// ----------------------------------------------------------------------
