// FitCheck - profil düzenleme ve hesap silme (profile.html, sadece kendi profilinde)
// 🚀3️⃣ Veri tabanı geçişi, Adım 3: bio, profil fotoğrafı, hesabı silme.
// profile.js, açılan profil giriş yapan kişininse setupProfileEdit'i çağırır; başkasının profilinde bu dosya hiçbir şey yapmaz.
//
// NEREDE NE VAR (Cmd + F ile başlığı arat)
//   "--- Formu aç / kapat"      Profili düzenle ve İptal
//   "--- Fotoğraf"              seçme, önizleme, kaldırma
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
  avatarFile = null;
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
// Fotoğraf seçilince sadece önizlenir; Kaydet'e basılana kadar hiçbir şey yüklenmez (feed.js'teki paylaşma kutusuyla aynı yöntem)
avatarInput.addEventListener("change", function () {
  const file = avatarInput.files[0];
  if (!file) return;   // pencere kapatıldı, dosya seçilmedi
  profileError.textContent = "";
  if (!file.type.startsWith("image/")) {
    profileError.textContent = "Sadece resim dosyası seçebilirsin.";
    avatarInput.value = "";
    return;
  }

  // Önce açılabiliyor mu diye dene, açılırsa önizlemeye koy
  const previewURL = URL.createObjectURL(file);   // dosyaya, sadece bu sayfada çalışan geçici adres
  const test = new Image();                       // sayfaya eklenmeyen deneme resmi
  test.addEventListener("load", function () {
    avatarFile = file;
    avatarRemoved = false;
    avatarPreview.src = previewURL;
    removeAvatarButton.hidden = false;
  });
  test.addEventListener("error", function () {    // bozuk dosya ya da tarayıcının tanımadığı tür (ör. HEIC)
    profileError.textContent = errorMessage(makeError("photo_unreadable"));
    avatarInput.value = "";
  });
  test.src = previewURL;
});

// Fotoğrafı kaldır: önizleme varsayılan resme döner, Kaydet'e basınca gerçekten kaldırılır
removeAvatarButton.addEventListener("click", function () {
  avatarFile = null;
  avatarRemoved = true;
  avatarInput.value = "";
  avatarPreview.src = DEFAULT_AVATAR;
  removeAvatarButton.hidden = true;
});

// --- Kaydet ---
profileForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  profileError.textContent = "";
  saveButton.disabled = true;               // cevap gelene kadar tekrar basılamasın
  saveButton.textContent = "Kaydediliyor…";

  try {
    // Boş bio kaydetmek = bio'yu silmek
    editedUser = await updateProfile(bioInput.value.trim(), avatarFile, avatarRemoved);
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
//   closeDeleteForm()          hesap silme kısmını kapatır
//   (isimsiz) change           fotoğraf seçilince kontrol ve önizleme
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
//   form.reset()               formdaki kutuları ilk haline döndürür
//   koşul ? a : b              koşul doğruysa a, değilse b
//   .hidden (özellik)          true ise etiket sayfada görünmez
// ----------------------------------------------------------------------
