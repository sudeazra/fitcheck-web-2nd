// FitCheck - fotoğrafı büyük açma (akış, profil, geçmiş; üç sayfada da lazımdı)
// 🚀3️⃣ class="buyut" olan her fotoğrafa tıklanınca büyük hali sayfanın üstünde açılır.
// Kapatma: herhangi bir yere tıkla, ✕ ya da klavyede Esc.

// <dialog>: tarayıcının hazır pencere etiketi. Arkayı karartma ve Esc ile kapanma kendiliğinden geliyor.
// Bir kere üretilip sayfaya eklenir, her tıklamada içindeki fotoğraf değişir.
const photoDialog = document.createElement("dialog");
photoDialog.id = "photo-dialog";
photoDialog.innerHTML = `
  <img alt="">
  <button type="button" aria-label="Kapat">✕</button>
`;
document.body.appendChild(photoDialog);

const bigPhoto = photoDialog.querySelector("img");

// Kartlar sonradan üretildiği için her resme ayrı ayrı değil, bütün sayfaya tek dinleyici konuyor:
// tıklanan şey (e.target) class="buyut" olan bir resimse büyük halini aç.
document.addEventListener("click", function (e) {
  if (e.target.matches("img.buyut")) {
    bigPhoto.src = e.target.src;
    bigPhoto.alt = e.target.alt;
    photoDialog.showModal();
  }
});

// Açıkken nereye tıklanırsa tıklansın kapansın (fotoğraf, ✕ ya da karanlık kısım; hepsi dialog'un içinde sayılır)
photoDialog.addEventListener("click", function () {
  photoDialog.close();
});


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   Adı olan fonksiyon yok, iki isimsiz fonksiyon var:
//   (isimsiz) click x 2        fotoğrafı büyük açar · kapatır
//
// KULLANILAN HAZIR FONKSİYONLAR
//   document.createElement("dialog")   yeni boş pencere etiketi üretir
//   dialog.showModal() / close()       pencereyi sayfanın üstünde açar / kapatır
//   eleman.matches("img.buyut")        eleman bu CSS seçicisine uyuyor mu (true / false)
// ----------------------------------------------------------------------
