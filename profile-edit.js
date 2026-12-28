// FitCheck - profil düzenleme ve hesap silme (profile.html, sadece kendi profilinde)
// 🚀3️⃣ Veri tabanı geçişi, Adım 3: bio, profil fotoğrafı, hesabı silme.
// profile.js, açılan profil giriş yapan kişininse setupProfileEdit'i çağırır; başkasının profilinde bu dosya hiçbir şey yapmaz.
//
// NEREDE NE VAR (Cmd + F ile başlığı arat)
//   "--- Formu aç / kapat"      Profili düzenle ve İptal
//   "--- Fotoğraf"              seçme, kaldırma
//   "--- Fotoğrafı ayarlama"    sürükleme ve yakınlaştırma
//   "--- Kaydet"                bio ve fotoğrafı kaydetme
//   "--- Hesap silme"           şifre sorup hesabı silme

const editButton = document.getElementById("edit-profile");      // "Profili düzenle"
const profileView = document.getElementById("profile-view");     // normal görünüm
const profileEdit = document.getElementById("profile-edit");     // düzenleme görünümü (iki form da bunun içinde)
const profileForm = document.getElementById("profile-form");
const profileError = document.getElementById("profile-error");
const saveButton = document.getElementById("save-profile");
const avatarInput = document.getElementById("avatar-input");     // gizli dosya kutusu
const avatarPreview = document.getElementById("avatar-preview");
const avatarRow = document.getElementById("avatar-row");         // fotoğraf + "Fotoğrafı kaldır" satırı
const cropArea = document.getElementById("crop-area");           // fotoğraf ayarlama kısmı
const cropBox = document.getElementById("crop-box");             // yuvarlak pencere
const cropImage = document.getElementById("crop-image");         // pencerenin içindeki fotoğraf
const cropZoom = document.getElementById("crop-zoom");           // yakınlaştırma çubuğu
const removeAvatarButton = document.getElementById("remove-avatar");
const bioInput = document.getElementById("bio-input");
const bioCount = document.getElementById("bio-count");

const deleteForm = document.getElementById("delete-form");       // şifre sorulan kısım
const deleteOpen = document.getElementById("delete-open");       // "Hesabımı sil"
const deletePassword = document.getElementById("delete-password");
const deleteError = document.getElementById("delete-error");
const deleteButton = document.getElementById("delete-confirm");  // "Evet, hesabımı sil"

let editedUser = null;        // düzenlenen kişi: { username, bio, avatar }
let avatarFile = null;        // yeni seçilen fotoğraf (seçilmediyse null)
let avatarRemoved = false;    // "Fotoğrafı kaldır"a basıldı mı

// profile.js çağırır: butonu gösterir, kimin düzenlendiğini hatırlar
function setupProfileEdit(user) {
  editedUser = user;
  editButton.hidden = false;
}

// --- Formu aç / kapat ---

// Formu şu anki bilgilerle doldurup açar (önceki denemeden kalanları da temizler)
editButton.addEventListener("click", function () {
  closeCrop();
  avatarRemoved = false;
  profileForm.reset();
  avatarPreview.src = editedUser.avatar;
  removeAvatarButton.hidden = (editedUser.avatar === DEFAULT_AVATAR);   // fotoğrafı yoksa kaldıracak bir şey de yok
  bioInput.value = editedUser.bio;
  showBioCount();
  profileError.textContent = "";
  closeDeleteForm();

  profileView.hidden = true;
  profileEdit.hidden = false;
});

// Formu kapatıp normal görünüme döner
function closeProfileEdit() {
  profileEdit.hidden = true;
  profileView.hidden = false;
}

document.getElementById("cancel-profile").addEventListener("click", closeProfileEdit);

// Bio kutusunun altındaki sayaç: "24/150". Sınırı profile.html'deki maxlength koyuyor
function showBioCount() {
  bioCount.textContent = bioInput.value.length + "/150";
}

bioInput.addEventListener("input", showBioCount);

// --- Fotoğraf ---
// Fotoğraf seçilince ayarlama kısmı açılır; Kaydet'e basılana kadar hiçbir şey yüklenmez (feed.js'teki paylaşma kutusuyla aynı yöntem)
avatarInput.addEventListener("change", function () {
  const file = avatarInput.files[0];
  if (!file) return;   // pencere kapatıldı, dosya seçilmedi
  profileError.textContent = "";
  if (!file.type.startsWith("image/")) {
    profileError.textContent = "Sadece resim dosyası seçebilirsin.";
    avatarInput.value = "";
    return;
  }

  // Önce açılabiliyor mu diye dene, açılırsa ayarlama kısmına koy
  const previewURL = URL.createObjectURL(file);   // dosyaya, sadece bu sayfada çalışan geçici adres
  const test = new Image();                       // sayfaya eklenmeyen deneme resmi
  test.addEventListener("load", function () {
    openCrop(file, previewURL, test.naturalWidth, test.naturalHeight);
  });
  test.addEventListener("error", function () {    // bozuk dosya ya da tarayıcının tanımadığı tür (ör. HEIC)
    profileError.textContent = errorMessage(makeError("photo_unreadable"));
    avatarInput.value = "";
  });
  test.src = previewURL;
});

// Fotoğrafı kaldır: önizleme varsayılan resme döner, Kaydet'e basınca gerçekten kaldırılır
removeAvatarButton.addEventListener("click", function () {
  avatarRemoved = true;
  avatarPreview.src = DEFAULT_AVATAR;
  removeAvatarButton.hidden = true;
});

// --- Fotoğrafı ayarlama ---
// Yuvarlak pencere yerinde durur, fotoğraf arkasında kayar. Hatırlanan üç şey: fotoğrafın sol üst köşesi (cropX, cropY) ve ölçeği.
// Sol üst köşe pencereye göre: 0 = tam köşede, -50 = 50 piksel dışarı taşmış.
let photoWidth = 0;     // fotoğrafın gerçek genişliği ve yüksekliği (piksel)
let photoHeight = 0;
let cropX = 0;
let cropY = 0;
let cropScale = 1;      // ekrandaki boy / gerçek boy (ör. 0.1: fotoğraf 10 kat küçük gösteriliyor)

// Yeni fotoğrafı ayarlama kısmında açar: pencereyi dolduracak en küçük boyda, ortalanmış
function openCrop(file, url, width, height) {
  avatarFile = file;
  avatarRemoved = false;
  photoWidth = width;
  photoHeight = height;
  cropImage.src = url;
  cropZoom.value = 1;
  avatarRow.hidden = true;
  cropArea.hidden = false;    // önce göster: gizliyken pencerenin ölçüsü 0 çıkar

  const box = cropBox.clientWidth;                      // pencerenin kenarı (piksel)
  cropScale = box / Math.min(width, height);            // kısa kenar pencereye tam otursun
  cropX = (box - width * cropScale) / 2;                // ortala
  cropY = (box - height * cropScale) / 2;
  drawCrop();
}

// Ayarlamayı kapatır, seçilen fotoğrafı unutur
function closeCrop() {
  avatarFile = null;
  avatarInput.value = "";
  cropArea.hidden = true;
  avatarRow.hidden = false;
}

document.getElementById("crop-cancel").addEventListener("click", closeCrop);

// Fotoğrafı hesaplanan yere ve boya koyar
function drawCrop() {
  const box = cropBox.clientWidth;
  // Pencerede boşluk kalmasın: fotoğraf en fazla 0'a (sol/üst kenar), en az kendi taşan kısmı kadar eksiye gidebilir
  cropX = Math.min(0, Math.max(box - photoWidth * cropScale, cropX));
  cropY = Math.min(0, Math.max(box - photoHeight * cropScale, cropY));
  cropImage.style.width = photoWidth * cropScale + "px";
  cropImage.style.height = photoHeight * cropScale + "px";
  cropImage.style.left = cropX + "px";
  cropImage.style.top = cropY + "px";
}

// Çubuk: pencerenin ortasındaki nokta yerinde kalacak şekilde yakınlaştırır
cropZoom.addEventListener("input", function () {
  const box = cropBox.clientWidth;
  const newScale = box / Math.min(photoWidth, photoHeight) * Number(cropZoom.value);
  const ratio = newScale / cropScale;                   // kaç kat büyüdü / küçüldü
  cropX = box / 2 - (box / 2 - cropX) * ratio;          // ortadaki noktanın köşeye uzaklığı da aynı oranda değişir
  cropY = box / 2 - (box / 2 - cropY) * ratio;
  cropScale = newScale;
  drawCrop();
});

// Sürükleme. "pointer" olayları hem fare hem parmak için çalışır.
let lastPointer = null;   // farenin / parmağın son yeri: { x, y } (basılı değilse null)

cropBox.addEventListener("pointerdown", function (e) {
  lastPointer = { x: e.clientX, y: e.clientY };
  cropBox.setPointerCapture(e.pointerId);   // parmak pencerenin dışına çıksa da sürükleme kopmasın
});

cropBox.addEventListener("pointermove", function (e) {
  if (lastPointer === null) return;
  cropX = cropX + e.clientX - lastPointer.x;   // ne kadar kaydıysa fotoğraf da o kadar kaysın
  cropY = cropY + e.clientY - lastPointer.y;
  lastPointer = { x: e.clientX, y: e.clientY };
  drawCrop();
});

// Bırakınca (ya da tarayıcı sürüklemeyi keserse) dur
["pointerup", "pointercancel"].forEach(function (name) {
  cropBox.addEventListener(name, function () {
    lastPointer = null;
  });
});

// Pencerede görünen kare, fotoğrafın kendi pikselleriyle: { x, y, size }. Ekran ölçüsünü ölçeğe bölünce gerçek ölçü çıkar.
function getCrop() {
  return { x: -cropX / cropScale, y: -cropY / cropScale, size: cropBox.clientWidth / cropScale };
}

// --- Kaydet ---
profileForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  profileError.textContent = "";
  saveButton.disabled = true;               // cevap gelene kadar tekrar basılamasın
  saveButton.textContent = "Kaydediliyor…";

  try {
    // Boş bio kaydetmek = bio'yu silmek
    editedUser = await updateProfile(bioInput.value.trim(), avatarFile, avatarFile === null ? null : getCrop(), avatarRemoved);
    showProfileInfo(editedUser, true);      // yeni bilgileri normal görünüme yaz (profile.js)
    closeProfileEdit();
  } catch (error) {
    profileError.textContent = errorMessage(error);   // olmadı: form açık kalır, yazılanlar durur
  }

  saveButton.disabled = false;
  saveButton.textContent = "Kaydet";
});

// --- Hesap silme ---
// Önce "Hesabımı sil"e basılır, açılan kısımda şifre istenir: açık kalmış bilgisayardan başkası silemesin.
deleteOpen.addEventListener("click", function () {
  deleteOpen.hidden = true;
  deleteForm.hidden = false;
  deletePassword.focus();
});

function closeDeleteForm() {
  deleteForm.hidden = true;
  deleteForm.reset();              // yazılan şifre kutuda kalmasın
  deleteError.textContent = "";
  deleteOpen.hidden = false;
}

document.getElementById("delete-cancel").addEventListener("click", closeDeleteForm);

deleteForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  deleteError.textContent = "";
  if (deletePassword.value === "") {
    deleteError.textContent = "Şifreni yazmalısın.";
    return;
  }

  deleteButton.disabled = true;
  deleteButton.textContent = "Siliniyor…";
  try {
    await deleteAccount(deletePassword.value);
    window.location.href = "index.html";      // hesap yok artık, giriş sayfasına dön
  } catch (error) {
    // Giriş sayfasındaki "E-posta veya şifre hatalı" burada tuhaf olur, e-posta sorulmadı
    const message = errorMessage(error);
    deleteError.textContent = error.code === "invalid_credentials" ? "Şifre yanlış." : message;
    deleteButton.disabled = false;
    deleteButton.textContent = "Evet, hesabımı sil";
  }
});


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   setupProfileEdit(user)     "Profili düzenle" butonunu gösterir (profile.js çağırır)
//   closeProfileEdit()         formu kapatır, normal görünüme döner
//   showBioCount()             bio sayacını yazar
//   openCrop(...) / closeCrop()  fotoğraf ayarlama kısmını açar / kapatır
//   drawCrop()                 fotoğrafı pencerede hesaplanan yere koyar
//   getCrop()                  seçilen kareyi fotoğrafın kendi pikselleriyle verir
//   closeDeleteForm()          hesap silme kısmını kapatır
//   (isimsiz) change           fotoğraf seçilince kontrol, sonra ayarlama
//   (isimsiz) pointer...       fotoğrafı sürükleme
//   (isimsiz) submit x 2       Kaydet · hesabı sil
//
// STORAGE.JS'TEN KULLANILANLAR
//   updateProfile, deleteAccount, errorMessage, makeError, DEFAULT_AVATAR
//
// PROFILE.JS'TEN KULLANILANLAR
//   showProfileInfo
//
// KULLANILAN HAZIR FONKSİYONLAR
//   URL.createObjectURL(file)  dosyaya img src'ye konabilen geçici adres verir
//   new Image()                sayfaya eklenmeyen resim etiketi üretir
//   .setPointerCapture(id)     fare / parmak dışarı çıksa da olayları bu etikete gönderir
//   .clientWidth, .naturalWidth (özellik)   etiketin ekrandaki / resmin gerçek genişliği
//   Math.min / Math.max        en küçük / en büyük
//   form.reset()               formdaki kutuları ilk haline döndürür
//   koşul ? a : b              koşul doğruysa a, değilse b
//   .hidden (özellik)          true ise etiket sayfada görünmez
// ----------------------------------------------------------------------
