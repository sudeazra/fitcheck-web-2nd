// FitCheck - akış sayfası (feed.html)
// 🎥6️⃣ Plan 6. hafta "akışın verilerden oluşturulması": bugünün kombin kartları elle yazılmıyor,
// veriden (storage.js) JS ile üretiliyor.
// 🚀2️⃣ Veri artık internetten (Supabase) geliyor: bekleme, hata mesajı ve buton kilitleme eklendi.
// 🎥6️⃣ Plan 6. hafta "yorumlar": ekleme (boş yorum kontrolü), listeleme, kendi yorumunu silme, @kullanıcı ile yanıtlama.
//
// PLAN → NEREDE (Cmd + F ile başlığı arat)
//   6. hafta  Akışın verilerden oluşturulması ...... showFeed (1–4 numaralı adımlar)
//   6. hafta  Yorumlar: ekle, listele, sil, yanıtla . "--- Yorum işlevleri"
//   7. hafta  Fotoğraf yükleyerek kombin ekleme
//             (tür doğrulamalı) ..................... "--- Kombin paylaşma"
//   7. hafta  Kendi kombininin açıklamasını
//             düzenleme ve silme .................... "--- Kendi kombinini düzenleme / silme"
//   8. hafta  Oylama (günde bir oy, kendi
//             kombinine oy verilemez) ............... "Oy kısmı" (voteHTML) + "--- Oy verme / geri alma"
//   8. hafta  Günün sıralaması, sıralama tablosunun
//             verilerden oluşturulması .............. "--- Bugünün sıralaması tablosu" (showRanking)
//                                                      (sıralama hesabı: storage.js getRanking)
//   🚀2️⃣     Butonu kilitle, işi yap, yeniden çiz ... "--- Buton işleri" (runAction)
//   🚀2️⃣     Yarım yazılmış yorumları koruma ........ showFeed içinde "drafts"

// Kartların konacağı yer: feed.html'deki <div id="fit-list">
const fitList = document.getElementById("fit-list");

// Kullanıcının yazdığı metni (açıklama, yorum) güvenli hale getirir:
// < > gibi işaretler HTML etiketi sanılmasın, düz yazı olarak görünsün.
function escapeHTML(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// --- Bugünün sıralaması tablosu ---
// 🎥8️⃣ Plan 8. hafta "sıralama tablosunun verilerden oluşturulması".
// 🚀2️⃣ Bugünün sıralamasını showFeed alıp buraya veriyor (tablo ve kartlar aynı anda değişsin). Sadece oy almış kombinleri tabloya satır olarak yazar.
// 1. sıradaki satır(lar)a class="birinci" verilir (🎥9️⃣ style.css .birinci ile sarı).
// showFeed her çalıştığında bunu çağırır: oy verince tablo da anında değişir.
const rankingBody = document.getElementById("ranking-body");

function showRanking(ranking) {
  const voted = ranking.filter(row => row.voteCount > 0);   // 0 oyluları tabloya koyma

  rankingBody.innerHTML = "";   // eski satırları sil
  if (voted.length === 0) {
    rankingBody.innerHTML = `<tr><td colspan="4">Bugün henüz oy verilmedi.</td></tr>`;
    return;
  }

  voted.forEach(function (row) {
    const tr = document.createElement("tr");
    if (row.rank === 1) {
      tr.className = "birinci";
    }
    tr.innerHTML = `
      <td>${row.rank}</td>
      <td><img class="buyut" src="${row.fit.photo}" alt="${escapeHTML(row.fit.user)} kombini" width="50"></td>
      <td>${userLink(row.fit.user)}</td>
      <td>${row.voteCount}</td>
    `;
    rankingBody.appendChild(tr);
  });
}

// --- Buton işleri ---
// 🚀2️⃣ Karttaki butonların (oy, sil, düzenle) ortak işi: butonu kilitle, işi yap, akışı yeniden çiz.
// Kilit: cevap gelene kadar tekrar basılamasın. action: yapılacak iş (fonksiyon olarak verilir).
async function runAction(button, action) {
  hidePageError();
  button.disabled = true;
  try {
    await action();
  } catch (error) {
    showPageError(errorMessage(error));   // ör. "Bu günün oylaması bitti."
  }
  await showFeed();          // hata olsa da çiz: gün değişmiş ya da kombin silinmiş olabilir, ekran güncel olsun
  button.disabled = false;   // akış çizilemediyse (internet yok) eski kart durur, tekrar denenebilsin
}

// 🚀2️⃣ Üst üste çağrılırsa cevaplar karışık sırayla gelebilir. Her çalışma bir numara alır; cevap geldiğinde
// numarası en son numara değilse eskimiştir, çizilmez.
let feedRun = 0;
let feedReady = false;   // akış en az bir kere çizildi mi

// 🚀3️⃣ Şu an açıklaması düzenlenen kombin: { fitId, text } (yoksa null). Akış yeniden çizilince yazılan kaybolmasın diye burada duruyor.
let openEdit = null;

// Bugünün kombinlerini kart olarak çizer (yorum eklenince/silinince tekrar çağrılır)
async function showFeed() {
  feedRun = feedRun + 1;
  const run = feedRun;

  // 1) Veriyi al (storage.js)
  // 🚀2️⃣ Promise.all: istekleri aynı anda gönderir, hepsi gelince devam eder (sırayla beklemekten hızlı).
  // Akış ilk açılışta "Yükleniyor…" gösterir (feed.html'de yazılı); sonraki çizimlerde eski kartlar yenisi gelene kadar durur.
  let currentUser, todayFits, users, myVote, ranking, comments;
  try {
    currentUser = await getSession();   // giriş yapmış kişi: Sil kimde görünecek, oy butonu kimde olmayacak
    if (currentUser === null) return;   // giriş yapılmamış: session.js zaten giriş sayfasına gönderiyor

    // 2) Sadece tarihi bugün olan kombinler (🎥9️⃣ saate göre eskiden yeniye: ilk paylaşılan en üstte)
    // 🎥8️⃣ myVote: benim bugünkü oyum (oy vermediysem null): hangi kartta "Oyun burada" yazacağını bulmak için
    [todayFits, users, myVote, ranking] = await Promise.all([getFits(getToday()), getUsers(), getMyVote(), getRanking(getToday())]);
    comments = await getComments(todayFits.map(fit => fit.id));   // sadece bu kombinlerin yorumları
  } catch (error) {
    if (run === feedRun) {
      if (!feedReady) {
        fitList.innerHTML = "<p>Yüklenemedi.</p>";
        rankingBody.innerHTML = `<tr><td colspan="4">Yüklenemedi.</td></tr>`;
      }
      showPageError(errorMessage(error));
    }
    return;
  }
  if (run !== feedRun) return;   // bu arada akış yeniden istenmiş, bu cevap eski
  const firstDraw = !feedReady;  // 🚀4️⃣ ilk çizim mi (bildirimden gelindiyse sadece ilkinde karta kaydırılacak)
  feedReady = true;

  showRanking(ranking);   // 🎥8️⃣ sıralama tablosunu da yeniden çiz

  // 🚀2️⃣ Yarım yazılmış yorumlar: kartlar silinip baştan çizileceği için kutulardaki yazıları sakla, çizince geri konacak.
  // drafts = { "comment-<kombin id>": "yazı" }. focusedId: imlecin bulunduğu kutu
  const drafts = {};
  fitList.querySelectorAll('input[name="comment"]').forEach(function (box) {
    drafts[box.id] = box.value;
  });
  const focusedId = document.activeElement.id;

  // 3) Önce listeyi boşalt (sayfa yeniden çizilince kartlar iki kere görünmesin)
  fitList.innerHTML = "";

  if (todayFits.length === 0) {
    fitList.innerHTML = "<p>Bugün henüz kombin paylaşılmadı.</p>";
    return;
  }

  // 4) Her kombin için bir kart
  todayFits.forEach(function (fit) {
    const user = users.find(u => u.username === fit.user);              // avatar için
    const avatar = user ? user.avatar : DEFAULT_AVATAR;                 // 🚀2️⃣ üye listesi bir an eski kaldıysa sayfa bozulmasın
    const fitComments = comments.filter(c => c.fitId === fit.id);       // bu kombinin yorumları

    // Yorum listesi (yoksa "Henüz yorum yok."). Sil butonu sadece kendi yorumunda.
    let commentsHTML = "";
    if (fitComments.length === 0) {
      commentsHTML = "<p>Henüz yorum yok.</p>";
    } else {
      commentsHTML = "<ul>";
      fitComments.forEach(function (comment) {
        let deleteButton = "";
        if (comment.user === currentUser) {
          deleteButton = `<button type="button" class="delete-button" data-id="${comment.id}">Sil</button>`;
        }
        commentsHTML += `
          <li>
            <b>${userLink(comment.user)}:</b> ${commentHTML(comment.text, users)}
            <button type="button" class="reply-button" data-user="${escapeHTML(comment.user)}">Yanıtla</button>
            ${deleteButton}
          </li>`;
      });
      commentsHTML += "</ul>";
    }

    // 🎥7️⃣ Düzenle / Sil butonları sadece kendi kombinimde çizilir (giriş yapan kişi = kombinin sahibi)
    let ownerButtons = "";
    if (fit.user === currentUser) { //sadeece fit sahibne bunlar goruncek
      ownerButtons = `
        <p class="sahip-butonlari">
          <button type="button" class="edit-fit">Düzenle</button>
          <button type="button" class="delete-fit">Sil</button>
        </p>`;
    }
    
    // 🎥8️⃣ Oy kısmı: kendi kombinimde buton yok (kendine oy verilemez).
    // Bugün bu kombine oy verdiysem "✓ Oyun burada" (basınca oy geri alınır); değilse "Günün en iyisi seç".
    let voteHTML = "";
    if (fit.user !== currentUser) {
      if (myVote && myVote.fitId === fit.id) {
        voteHTML = `<button type="button" class="unvote-button">✓ Oyun burada</button>`;
      } else {
        voteHTML = `<button type="button" class="vote-button">Günün en iyisi seç</button>`;
      }
    }

    // Kart: feed.html'deki elle yazılmış kartın aynısı, değişen yerlere veri konuyor
    // 🚀3️⃣ Profil fotoğrafı da isim gibi profile gidiyor; class="buyut" olan fotoğraf tıklanınca büyüyor (photo-viewer.js)
    const article = document.createElement("article");
    article.id = "fit-" + fit.id;   // 🚀4️⃣ bildirimden gelen "feed.html#fit-..." linki bu kartı bulsun
    article.innerHTML = `
      <header>
        <a href="profile.html?user=${encodeURIComponent(fit.user)}"><img src="${avatar}" alt="${escapeHTML(fit.user)} profil fotoğrafı" width="40" height="40"></a>
        <div>
          <a href="profile.html?user=${encodeURIComponent(fit.user)}">${escapeHTML(fit.user)}</a>
          <small>bugün ${fit.time}</small>
        </div>
      </header>

      <img class="buyut" src="${fit.photo}" alt="${escapeHTML(fit.user)} kombini" width="300">

      <p class="aciklama">${escapeHTML(fit.caption)}</p>
      ${ownerButtons}

      <p>
        ${voteHTML}
        <span>${fit.voteCount} oy</span>
      </p>

      <section>
        <h3>Yorumlar</h3>
        ${commentsHTML}
        <form>
          <label for="comment-${fit.id}">Yorum yaz</label>
          <input type="text" id="comment-${fit.id}" name="comment" placeholder="Yorumun..." maxlength="500">
          <button type="submit">Gönder</button>
          <p class="comment-error"></p>
        </form>
      </section>
    `;

    // --- Yorum işlevleri (bu kartın içindeki form ve butonlar) ---
    const form = article.querySelector("form");
    const input = article.querySelector("input");
    const commentError = article.querySelector(".comment-error");
    const commentButton = form.querySelector("button");
    input.value = drafts[input.id] || "";   // 🚀2️⃣ yarım kalan yazıyı geri koy

    // Yorum ekleme: boşsa hata, değilse kaydet ve akışı yeniden çiz
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      const text = input.value.trim();
      if (text === "") {
        commentError.textContent = "Yorum boş olamaz.";
        return;
      }
      // 🚀2️⃣ Cevap gelene kadar buton kilitli; kaydedilemezse yazı kutuda kalır, sebebi altında yazar
      commentError.textContent = "";
      commentButton.disabled = true;
      try {
        await addComment(fit.id, text);
        // gönderildi: kutuyu boşalt ki yarım yorum gibi geri konmasın (akış bu arada yeniden çizildiyse kutu yenidir, id ile bul)
        const box = document.getElementById(input.id);
        if (box !== null) box.value = "";
        await showFeed();
      } catch (error) {
        commentError.textContent = errorMessage(error);
      }
      commentButton.disabled = false;
    });

    // Yanıtla: kutuya "@kullanici " yaz (yanıt = başında @ olan normal yorum)
    article.querySelectorAll(".reply-button").forEach(function (button) {
      button.addEventListener("click", function () {
        input.value = "@" + button.dataset.user + " ";
        input.focus();
      });
    });

    // Sil: sadece kendi yorumlarında var; o yorumu sil ve akışı yeniden çiz
    article.querySelectorAll(".delete-button").forEach(function (button) {
      button.addEventListener("click", function () {
        runAction(button, () => deleteComment(button.dataset.id));
      });
    });

    // --- Kendi kombinini düzenleme / silme ---
    // 🎥7️⃣ Plan 7. hafta "kendi kombininin açıklamasını düzenleme ve kombini silme".
    // Butonlar sadece kendi kartımda var; başkasının kartında editButton boş (null) olur, if'in içine girilmez.
    // 🚀3️⃣ Tarayıcının gri pencereleri (prompt, confirm) kalktı: düzenleme ve silme onayı kartın içinde açılıyor.
    const editButton = article.querySelector(".edit-fit");
    const deleteFitButton = article.querySelector(".delete-fit");
    if (editButton) {
      const caption = article.querySelector(".aciklama");              // açıklama yazısı
      const ownerRow = article.querySelector(".sahip-butonlari");      // Düzenle / Sil satırı

      // Düzenle: açıklamanın yerine, içinde şimdiki yazı olan bir kutu açar. Kaydet → yazıyı değiştirir, İptal → eski hale döner
      function showEditor(text) {
        openEdit = { fitId: fit.id, text: text };
        const editForm = document.createElement("form");
        editForm.className = "duzenle-satir";
        editForm.innerHTML = `
          <input type="text" class="edit-input" maxlength="300" aria-label="Yeni açıklama">
          <button type="submit" class="ana-buton">Kaydet</button>
          <button type="button">İptal</button>
        `;
        const editInput = editForm.querySelector("input");
        const [saveButton, cancelButton] = editForm.querySelectorAll("button");
        editInput.value = text;
        caption.hidden = true;
        ownerRow.hidden = true;
        caption.after(editForm);   // açıklamanın hemen altına koy (açıklama gizli olduğu için onun yerinde görünür)

        editInput.addEventListener("input", function () {
          openEdit = { fitId: fit.id, text: editInput.value };   // yazılanı hatırla
        });
        cancelButton.addEventListener("click", function () {
          openEdit = null;
          editForm.remove();
          caption.hidden = false;
          ownerRow.hidden = false;
        });
        editForm.addEventListener("submit", function (e) {
          e.preventDefault();
          runAction(saveButton, async function () {
            await updateFit(fit.id, editInput.value.trim());
            openEdit = null;       // kaydedildi: akış yeniden çizilince kutu açılmasın (kaydedilemezse açık kalır)
          }); //guncel veriyi yazdıktan sonra akışı yeniliyor
        });
        return editInput;
      }

      editButton.addEventListener("click", function () {
        showEditor(fit.caption).focus();
      });

      // Akış, düzenleme sürerken yeniden çizildiyse (ör. başka karta oy verildi) kutuyu kaldığı yerden aç
      if (openEdit !== null && openEdit.fitId === fit.id) {
        showEditor(openEdit.text);
      }

      // Sil: önce kartın içinde onay sorar; "Evet, sil"e basılırsa kombini (yorumları ve oylarıyla) siler
      deleteFitButton.addEventListener("click", function () {
        const question = document.createElement("div");
        question.className = "sil-onay";
        question.innerHTML = `
          <p>Bu kombin silinsin mi? Yorumları ve oyları da silinecek.</p>
          <button type="button" class="ana-buton">Evet, sil</button>
          <button type="button">Vazgeç</button>
        `;
        const [yesButton, noButton] = question.querySelectorAll("button");
        ownerRow.hidden = true;
        ownerRow.after(question);

        yesButton.addEventListener("click", function () {
          runAction(yesButton, () => deleteFit(fit.id));
        });
        noButton.addEventListener("click", function () {
          question.remove();
          ownerRow.hidden = false;
        });
      });
    }

    // --- Oy verme / geri alma ---
    // 🎥8️⃣ Plan 8. hafta "oylama (günde bir oy, kendi kombinine oy verilemez)".
    // Butonlar sadece başkasının kartında var; kartta hangisi yoksa o değişken boş (null) olur.
    // "Günün en iyisi seç": addVote bugünkü oyumu bu kombine verir (başka kombindeyse buraya taşır).
    // "✓ Oyun burada": removeVote bugünkü oyumu siler. İkisinden sonra akış yeniden çizilir.
    const voteButton = article.querySelector(".vote-button");
    if (voteButton) {
      voteButton.addEventListener("click", function () {
        runAction(voteButton, () => addVote(fit.id));
      });
    }
    const unvoteButton = article.querySelector(".unvote-button");
    if (unvoteButton) {
      unvoteButton.addEventListener("click", function () {
        runAction(unvoteButton, () => removeVote());
      });
    }

    fitList.appendChild(article);   // kartı sayfaya ekle
  });

  if (firstDraw) {
    scrollToFit(fitList);   // 🚀4️⃣ adreste #fit-... varsa o karta kaydır (links.js)
  }

  // 🚀2️⃣ İmleç bir yorum kutusundaydıysa oraya geri koy (yazarken kesilmesin). preventScroll: sayfa kaymasın
  if (focusedId in drafts) {
    const box = document.getElementById(focusedId);
    if (box !== null) {
      box.focus({ preventScroll: true });
      box.setSelectionRange(box.value.length, box.value.length);   // imleç yazının sonunda dursun
    }
  }
}

showFeed();


// --- Kombin paylaşma ---
// 🎥7️⃣ Plan 7. hafta "fotoğraf yükleyerek kombin ekleme".
// Fotoğraf seçilince: resim mi kontrol edilir; uygunsa kutuda önizlenir.
// 🚀2️⃣ 500 KB sınırı kaldırıldı: fotoğrafı yüklemeden önce storage.js küçültüyor (resizeImage).
// Paylaş'a basınca: fotoğraf yoksa hata; varsa addFit ile kaydedilir, akış yeniden çizilir.
const fitForm = document.getElementById("fit-form");
const photoInput = document.getElementById("fit-photo");
const captionInput = document.getElementById("fit-caption");
const photoBox = document.getElementById("photo-box");
const fitError = document.getElementById("fit-error");
const emptyBoxHTML = photoBox.innerHTML;   // kutunun ilk hali (kamera + yazılar); sıfırlarken geri konur
const shareButton = fitForm.querySelector("button");
let photoFile = null;                      // 🚀2️⃣ seçilen fotoğraf dosyası (seçilmediyse null)

// Fotoğraf seçilince: tür kontrolü, uygunsa önizleme
photoInput.addEventListener("change", function () {
  const file = photoInput.files[0];
  photoFile = null;
  fitError.textContent = "";
  photoBox.innerHTML = emptyBoxHTML;

  if (!file) return;   // pencere kapatıldı, dosya seçilmedi
  if (!file.type.startsWith("image/")) {
    fitError.textContent = "Sadece resim dosyası seçebilirsin.";
    photoInput.value = "";
    return;
  }

  // 🚀2️⃣ createObjectURL: dosyaya, sadece bu sayfada çalışan geçici bir adres verir; img bununla gösterir
  photoFile = file;
  const previewURL = URL.createObjectURL(file);
  photoBox.innerHTML = `<img src="${previewURL}" alt="Seçilen fotoğraf"><small>Değiştirmek için tıkla</small>`;
  const preview = photoBox.querySelector("img");
  preview.addEventListener("load", function () {
    URL.revokeObjectURL(previewURL);   // gösterildi, geçici adrese gerek kalmadı
  });
  // Tarayıcı bu dosyayı açamıyorsa (bozuk ya da ör. HEIC) Paylaş'a basmayı beklemeden söyle.
  // if: bu arada başka fotoğraf seçildiyse ona dokunma
  preview.addEventListener("error", function () {
    URL.revokeObjectURL(previewURL);
    if (photoFile !== file) return;
    photoFile = null;
    photoInput.value = "";
    photoBox.innerHTML = emptyBoxHTML;
    fitError.textContent = errorMessage(makeError("photo_unreadable"));
  });
});

// Paylaş: fotoğraf yoksa hata; varsa kaydet, formu sıfırla, akışı yeniden çiz
fitForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  if (photoFile === null) {
    fitError.textContent = "Önce bir fotoğraf seç.";
    return;
  }

  // 🚀2️⃣ Yükleme birkaç saniye sürebilir: buton kilitlensin (iki kere basılıp çift paylaşılmasın), fotoğraf değiştirilemesin
  fitError.textContent = "";
  hidePageError();
  shareButton.disabled = true;
  photoInput.disabled = true;
  shareButton.textContent = "Paylaşılıyor…";

  try {
    await addFit(photoFile, captionInput.value.trim());
    // Oldu: formu sıfırla, akışı yeniden çiz
    fitForm.reset();
    photoFile = null;
    photoBox.innerHTML = emptyBoxHTML;
    showFeed();
  } catch (error) {
    fitError.textContent = errorMessage(error);   // olmadı: fotoğraf ve açıklama formda kalır, tekrar denenebilir
  }

  shareButton.disabled = false;
  photoInput.disabled = false;
  shareButton.textContent = "Paylaş";
});


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   escapeHTML(metin)     kullanıcı yazısındaki < > işaretlerini zararsız yapar
//   showRanking(sıralama) 🎥8️⃣ bugünün sıralama tablosunu (sadece oy alanlar) çizer; showFeed çağırır
//   runAction(buton, iş)  🚀2️⃣ butonu kilitler, işi yapar, hata varsa gösterir, akışı yeniden çizer
//   showFeed()            bugünün kombinlerini kart olarak çizer, yorum ve oy butonlarını
//                         çalıştırır; yorum/kombin/oy eklenince, düzenlenince, silinince tekrar çağrılır
//   showEditor(yazı)      🚀3️⃣ kartta açıklama düzenleme kutusunu açar (showFeed'in içinde, her kart için)
//   (isimsiz) change      🎥7️⃣ fotoğraf seçilince tür kontrolü ve önizleme
//   (isimsiz) submit      🎥7️⃣ Paylaş: fotoğraf seçildi mi, addFit, akışı yeniden çiz
//
// STORAGE.JS'TEN KULLANILANLAR
//   getFits, getUsers, getMyVote (🚀2️⃣), getComments, getSession, getToday,
//   addComment, deleteComment, addFit, updateFit, deleteFit (🎥7️⃣), addVote, removeVote, getRanking (🎥8️⃣),
//   errorMessage, makeError, DEFAULT_AVATAR (🚀2️⃣)
//
// SESSION.JS'TEN KULLANILANLAR
//   showPageError, hidePageError (🚀2️⃣)
//
// LINKS.JS'TEN KULLANILANLAR
//   userLink, commentHTML (🚀3️⃣), scrollToFit (🚀4️⃣)
//
// KULLANILAN HAZIR FONKSİYONLAR
//   document.getElementById("fit-list")  kartların konacağı yeri bulur
//   document.createElement("article")    yeni boş etiket üretir
//   eleman.appendChild(x)                x'i sayfaya, elemanın içine takar
//   article.querySelector(...)           sadece o kartın içinde bir etiket bulur
//   article.querySelectorAll(...)        o kartın içinde o class'tan hepsini bulur
//   addEventListener("submit" / "click") form gönderilince / butona tıklanınca çalıştırır
//   e.preventDefault()                   form sayfayı yenilemesin
//   liste.filter / find / forEach        bugünkü kombinleri, avatarı, her kartı ve yorumu işler
//   metin.trim()                         boş yorum kontrolü
//   metin.replaceAll(a, b)               escapeHTML'de işaretleri değiştirir
//   input.focus()                        imleci yorum kutusuna götürür
//   🎥7️⃣ input.files[0]                  dosya kutusunda seçilen dosya (yoksa undefined)
//   🎥7️⃣ file.type                       dosyanın türü ("image/jpeg")
//   🎥7️⃣ metin.startsWith("image/")      metin bununla mı başlıyor (resim mi kontrolü)
//   🚀2️⃣ URL.createObjectURL(file)       dosyaya img src'ye konabilen geçici adres verir (revokeObjectURL: adresi iptal eder)
//   🚀2️⃣ Promise.all([a, b])             işleri aynı anda başlatır, hepsi bitince sonuçları verir
//   🚀2️⃣ try { } catch (error) { }       içerideki iş hata fırlatırsa catch kısmı çalışır
//   🚀2️⃣ encodeURIComponent(metin)       metni adrese yazılabilir hale getirir
//   🚀2️⃣ input.setSelectionRange(a, b)   imleci yazının istenen yerine koyar
//   🎥7️⃣ form.reset()                    formdaki kutuları boşaltır
//   🚀3️⃣ eleman.after(x)                 x'i elemanın hemen arkasına koyar
//   🚀3️⃣ eleman.remove()                 elemanı sayfadan kaldırır
//   🚀3️⃣ .hidden (özellik)               true ise etiket sayfada görünmez
//   🎥8️⃣ tr.className = "birinci"        etikete class verir (class="birinci" yazmakla aynı)
//   .innerHTML, .textContent, .dataset, .disabled, .length (fonksiyon değil, özellik)
//        içine HTML yaz / yazı yaz / data- bilgisini oku / kilitli mi / kaç eleman var

// ----------------------------------------------------------------------
