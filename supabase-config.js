// FitCheck - Supabase bağlantısı
// 🚀1️⃣ Veri tabanı geçişi, Adım 1: site hangi Supabase projesine bağlanacak, burada yazıyor.
// Bu dosya bütün sayfalarda storage.js'ten ÖNCE yüklenir; storage.js buradaki db'yi kullanır.

// Projenin adresi (Supabase paneli → Connect)
const SUPABASE_URL = "https://cumpzuzrgdvaajgdopoh.supabase.co";

// Publishable key: tarayıcıda açıkta durması normal, gizli değil. Bu anahtarla neyin okunup yazılabileceğini
// supabase.sql'deki yetki kuralları belirliyor. "sb_secret_" ile başlayan anahtar buraya ASLA yazılmaz.
const SUPABASE_KEY = "sb_publishable_P5WkCsEZWYtRRqx8xxvmQw_YJe_haMu";

// supabase: html'de CDN'den yüklenen kütüphanenin adı. createClient: projeye bağlanan nesneyi üretir.
// db: storage.js'teki bütün veri işleri bunun üzerinden yapılır (db.auth → üyelik, db.from("tablo") → tablolar).
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);


// ----------------------------------------------------------------------
// BİZİM YAZDIĞIMIZ FONKSİYONLAR
//   Yok; sadece üç değişken var: SUPABASE_URL, SUPABASE_KEY, db
//
// KULLANILAN HAZIR FONKSİYONLAR
//   supabase.createClient(adres, anahtar)   Supabase kütüphanesinden: projeye bağlantı nesnesi üretir
// ----------------------------------------------------------------------
