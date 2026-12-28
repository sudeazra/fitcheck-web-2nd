// FitCheck - geçmiş sayfası (history.html)
// 🎥9️⃣ Plan 9. hafta "geçmiş sayfasının verilerden oluşturulması":
// seçilen kişinin eski kombinleri (bugün hariç) elle yazılmıyor, veriden (storage.js) geliyor.
// Sayfa ilk açılınca: adreste ?user=gece varsa gece'nin (profildeki linkten gelince), yoksa giriş yapan kişinin geçmişi.
// Geçmişte oy, yorum yazma, Düzenle / Sil yok; sadece gösterim.
//
// PLAN → NEREDE (Cmd + F ile başlığı arat)
//   9. hafta  Geçmiş sayfasının verilerden oluşturulması .. showHistory
//             Tarihe göre gruplama ........................ "--- Geçmiş günler" + "--- Her gün için bir bölüm"
//             "Günün kazananı" rozeti ..................... "--- Kazanan rozeti" (sıra: storage.js getHistory)
//             Kullanıcı seçimi (Göster butonu) ............ "--- Kullanıcı seçimi"
//             İlk açılışta kimin geçmişi .................. "--- İlk açılış"

const historyForm = document.getElementById("history-form");   // kullanıcı seçme formu
const historyUser = document.getElementById("history-user");   // açılır seçim kutusu
const historyDays = document.getElementById("history-days");   // günlerin konacağı boş yer

// Kullanıcının yazdığı metni (açıklama, yorum) güvenli hale getirir (feed.js'teki ile aynı):
// < > gibi işaretler HTML etiketi sanılmasın, düz yazı olarak görünsün.
function escapeHTML(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// "2026-12-26" yazısını "26 Aralık 2026" yapar (gün başlığı için)
function formatDate(date) {
  const d = new Date(date + "T00:00");
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

// 🚀2️⃣ Göster'e art arda basılırsa cevaplar karışık sırayla gelebilir. Her çalışma bir numara alır;
// cevap geldiğinde numarası en son numara değilse eskimiştir, sayfaya yazılmaz.
let historyRun = 0;

let allUsers = [];   // 🚀3️⃣ bütün üyeler (openHistory dolduruyor): yorumdaki @ad gerçek bir üye mi diye bakmak için

// Adı verilen kişinin geçmiş kombinlerini gün gün sayfaya yazar
async function showHistory(username) {
  historyRun = historyRun + 1;
  const run = historyRun;

  hidePageError();
  historyDays.innerHTML = "<p>Yükleniyor…</p>";   // 🚀2️⃣ önceki kişinin günlerini sil, cevap gelene kadar bunu göster

  // 🚀2️⃣ Kişinin geçmiş kombinleri tek istekte gelir (o günkü sırası ve oy sayısıyla), sonra bunların yorumları alınır
  let history;
  let comments;
  try {
    history = await getHistory(username);
    comments = await getComments(history.map(row => row.fit.id));
  } catch (error) {
    if (run === historyRun) {
      historyDays.innerHTML = "<p>Yüklenemedi.</p>";
      showPageError(errorMessage(error));
    }
    return;
  }
  if (run !== historyRun) return;   // bu arada başka biri için Göster'e basılmış

  // --- Geçmiş günler ---
  // Kişinin bugünden önce kombin paylaştığı günler (her gün listede bir kere). 🚀2️⃣ getHistory en yeni günden başlayarak verdiği için sıra hazır.
  const days = [];
  history.forEach(function (row) {
    if (!days.includes(row.fit.date)) {
      days.push(row.fit.date);
    }
  });

  historyDays.innerHTML = "";   // "Yükleniyor…" yazısını sil
  if (days.length === 0) {
    historyDays.innerHTML = "<p>Geçmiş kombini yok.</p>";
    return;
  }

  // --- Her gün için bir bölüm ---
  // Bu kişinin o günkü kombinleri alınır (satırda kombin, oy sayısı ve sıra hazır geliyor).
  for (const day of days) {
    const rows = history.filter(row => row.fit.date === day);

    const section = document.createElement("section");
    section.innerHTML = `<h3>${formatDate(day)}</h3>`;

    rows.forEach(function (row) {
      const fit = row.fit;
      const fitComments = comments.filter(c => c.fitId === fit.id);

      // --- Kazanan rozeti ---
      // O günün 1. sırasındaysa ve en az 1 oy aldıysa (profildeki kazanma sayısı ile aynı kural)
      let badgeHTML = "";
      if (row.rank === 1 && row.voteCount > 0) {
        badgeHTML = "<p><strong>🏆 Günün kazananı</strong></p>";
      }

      // Yorum listesi (yoksa "Henüz yorum yok."); butonsuz
      let commentsHTML = "";
      if (fitComments.length === 0) {
        commentsHTML = "<p>Henüz yorum yok.</p>";
      } else {
        commentsHTML = "<ul>";
        fitComments.forEach(function (comment) {
          commentsHTML += `<li><b>${userLink(comment.user)}:</b> ${commentHTML(comment.text, allUsers)}</li>`;
        });
        commentsHTML += "</ul>";
      }

      // 🚀2️⃣ loading="lazy": fotoğraf, ekrana yaklaşınca indirilsin (geçmiş uzayınca hepsi birden inmesin)
      const article = document.createElement("article");
      article.id = "fit-" + fit.id;   // 🚀4️⃣ bildirimden gelen "history.html?user=...#fit-..." linki bu kartı bulsun
      article.innerHTML = `
        <img class="buyut" src="${fit.photo}" alt="${escapeHTML(fit.user)} kombini" width="250" loading="lazy">
        <p>${escapeHTML(fit.caption)}</p>
        <p><small>${fit.time} · ${row.voteCount} oy</small></p>
        ${badgeHTML}

        <section>
          <h4>Yorumlar</h4>
          ${commentsHTML}
        </section>
      `;
      section.appendChild(article);
    });

    historyDays.appendChild(section);
  }
}

// --- Kullanıcı seçimi ---
// Göster'e basınca: sayfa yenilenmeden seçilen kişinin geçmişi yazılır.
historyForm.addEventListener("submit", function (e) {
  e.preventDefault();
  if (historyUser.value === "") return;   // 🚀2️⃣ isim listesi daha gelmedi
  showHistory(historyUser.value);
});

// --- İlk açılış ---
// Adreste ?user= varsa ve öyle biri varsa o kişi, yoksa giriş yapan kişi seçilir ve geçmişi gösterilir.
// 🚀2️⃣ Önce açılır kutu üyelerle doldurulur (eskiden isimler history.html'de elle yazılıydı).
async function openHistory() {
  historyDays.innerHTML = "<p>Yükleniyor…</p>";
  try {
    const currentUser = await getSession();
    if (currentUser === null) return;   // giriş yapılmamış: session.js zaten giriş sayfasına gönderiyor

    const users = await getUsers();
    allUsers = users;
    users.forEach(function (user) {
      const option = document.createElement("option");
      option.value = user.username;
      option.textContent = user.username;
      historyUser.appendChild(option);
    });

    const params = new URLSearchParams(window.location.search);
    const user = users.find(u => u.username === params.get("user"));
    if (user) {
      historyUser.value = user.username;
    } else {
      historyUser.value = currentUser;
    }
    await showHistory(historyUser.value);
    scrollToFit(historyDays);   // 🚀4️⃣ adreste #fit-... varsa o karta kaydır (links.js)
  } catch (error) {
    historyDays.innerHTML = "<p>Yüklenemedi.</p>";
    showPageError(errorMessage(error));
  }
}

openHistory();


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   escapeHTML(metin)     kullanıcı yazısındaki < > işaretlerini zararsız yapar (feed.js'teki ile aynı)
//   formatDate(tarih)     🎥9️⃣ "2026-12-26" → "26 Aralık 2026"
//   showHistory(ad)       🎥9️⃣ o kişinin geçmiş kombinlerini gün gün yazar (rozet ve yorumlarla)
//   openHistory()         🎥9️⃣ sayfa ilk açılınca kutuyu üyelerle doldurur (🚀2️⃣); kimin geçmişi gösterilecek, onu bulur
//   (isimsiz) submit      🎥9️⃣ Göster: seçilen kişinin geçmişini gösterir
//
// STORAGE.JS'TEN KULLANILANLAR
//   getSession, getUsers, getHistory (🚀2️⃣), getComments, errorMessage
//
// SESSION.JS'TEN KULLANILANLAR
//   showPageError, hidePageError (🚀2️⃣)
//
// LINKS.JS'TEN KULLANILANLAR
//   userLink, commentHTML (🚀3️⃣), scrollToFit (🚀4️⃣)
//
// KULLANILAN HAZIR FONKSİYONLAR
//   🎥9️⃣ tarih.toLocaleDateString("tr-TR", {...})   tarihi Türkçe yazıya çevirir
//   new URLSearchParams(...), params.get("user")   adresteki ?user= bilgisini okur
//   liste.includes(x)                    x listede var mı
//   for (const day of days)              listenin her elemanı için döner
//   document.getElementById / createElement, appendChild   etiketi bul / üret / sayfaya tak
//   addEventListener("submit"), e.preventDefault()          Göster'i dinle / sayfa yenilenmesin
//   liste.filter / find / map / forEach / push, metin.replaceAll         kombinleri, yorumları, metni işler
//   .value, .innerHTML, .length (fonksiyon değil, özellik)
//        kutuda seçili değer, içine HTML yaz, kaç eleman var
// ----------------------------------------------------------------------
