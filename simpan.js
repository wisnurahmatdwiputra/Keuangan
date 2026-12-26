// Penyimpanan untuk Catatan keuangan versi mandiri.
// Tanpa pengaturan Firebase: data disimpan di browser perangkat ini.
// Dengan pengaturan Firebase: data disimpan di akun Google-mu dan sama di semua perangkat.
(() => {
  const cfg = typeof firebaseConfig === 'object' && firebaseConfig?.apiKey && firebaseConfig?.projectId ? firebaseConfig : null;
  const salin = o => JSON.parse(JSON.stringify(o));
  const gabung = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) { if (!a[k] || typeof a[k] !== 'object') a[k] = {}; gabung(a[k], b[k]); } else a[k] = b[k]; return a; };

  /* ---------- disimpan di perangkat ini ---------- */
  function lokal() {
    const KUNCI = 'catatan-keuangan', dengar = [];
    const baca = () => { const s = localStorage.getItem(KUNCI); return s ? JSON.parse(s) : {}; };
    const tulis = d => { try { localStorage.setItem(KUNCI, JSON.stringify(d)); } catch { throw { code: 'quota_exceeded' }; } siar(); };
    const siar = () => dengar.forEach(f => setTimeout(f));
    addEventListener('storage', e => { if (e.key === KUNCI || e.key === null) siar(); });
    const satu = (p, d) => ({ id: p.split('/').pop(), exists: p in d, data: () => d[p], metadata: { fromCache: false } });
    const doc = p => ({
      get: async () => satu(p, baca()),
      set: async v => { const d = baca(); d[p] = salin(v); tulis(d); },
      update: async v => { const d = baca(); if (!(p in d)) throw { code: 'invalid_argument' }; gabung(d[p], salin(v)); tulis(d); },
      delete: async () => { const d = baca(); delete d[p]; tulis(d); },
      onSnapshot(f) { const g = () => f(satu(p, baca())); dengar.push(g); setTimeout(g); }
    });
    const collection = c => ({
      doc: id => doc(c + '/' + id),
      onSnapshot(f) { const g = () => { const d = baca(); f({ docs: Object.keys(d).filter(k => k.startsWith(c + '/') && !k.slice(c.length + 1).includes('/')).sort().map(k => satu(k, d)), metadata: { fromCache: false } }); }; dengar.push(g); setTimeout(g); }
    });
    return { doc, collection };
  }

  /* ---------- disimpan di Firebase ---------- */
  let siapFB;
  const muatFB = () => siapFB ??= new Promise((ok, gagal) => { const s = document.createElement('script'); s.src = 'firebase.js'; s.onload = () => { try { const app = FB.initializeApp(cfg); ok({ auth: FB.getAuth(app), fs: FB.getFirestore(app) }); } catch (x) { gagal(x); } }; s.onerror = gagal; document.head.append(s); });
  // data/users/<id>/lists/tx/2026-12 -> pengguna/<id>/tx/2026-12
  const jalur = p => { const [, , id, a, ...sisa] = p.split('/'); return a === 'lists' ? ['pengguna', id, ...sisa].join('/') : ['pengguna', id, 'lain', a].join('/'); };
  const galat = x => ({ code: x?.code === 'permission-denied' ? 'invalid_argument' : x?.code === 'resource-exhausted' ? 'quota_exceeded' : 'unavailable', asli: x });
  // akun yang tidak ada di aturan Firestore ditolak di sini
  let sudahTolak = false;
  async function tolak(x) {
    if (x?.code !== 'permission-denied' || sudahTolak) return;
    sudahTolak = true;
    const { auth } = await muatFB(), l = document.createElement('div');
    l.id = 'masuk';
    l.innerHTML = '<div class="k"><h2>Akun ini tidak diizinkan</h2><p>Catatan ini hanya bisa dibuka oleh pemiliknya.</p><p class="s">Kalau ini memang akunmu, periksa email di aturan Firestore. Lihat langkah 4 di PANDUAN.txt.</p><button class="p" type="button">Ganti akun</button></div>';
    l.querySelector('button').onclick = async () => { await FB.signOut(auth); location.reload(); };
    document.body.append(l);
  }
  function awan(fs) {
    const satu = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: { fromCache: s.metadata.fromCache } });
    const jaga = async f => { try { return await f(); } catch (x) { console.error(x); throw galat(x); } };
    const doc = p => { const r = FB.doc(fs, jalur(p)); return {
      get: () => jaga(async () => satu(await FB.getDoc(r))),
      set: v => jaga(() => FB.setDoc(r, salin(v))),
      update: v => jaga(() => FB.setDoc(r, salin(v), { merge: true })),
      delete: () => jaga(() => FB.deleteDoc(r)),
      onSnapshot: (f, g) => FB.onSnapshot(r, { includeMetadataChanges: true }, s => f(satu(s)), x => { tolak(x); g?.(galat(x)); }) }; };
    const collection = c => ({ doc: id => doc(c + '/' + id),
      onSnapshot: (f, g) => FB.onSnapshot(FB.collection(fs, jalur(c)), { includeMetadataChanges: true }, s => f({ docs: s.docs.map(satu), metadata: { fromCache: s.metadata.fromCache } }), x => { tolak(x); g?.(galat(x)); }) });
    return { doc, collection };
  }

  /* ---------- halaman masuk ---------- */
  function tunggUser(auth) {
    return new Promise(selesai => {
      let layar;
      const henti = FB.onAuthStateChanged(auth, u => {
        if (u) { layar?.remove(); henti(); selesai(u); const k = document.getElementById('akun'); k.hidden = false; k.querySelector('p').textContent = 'Masuk sebagai ' + (u.email || 'akun Google') + '.'; k.querySelector('button').onclick = async () => { await FB.signOut(auth); location.reload(); }; return; }
        if (layar) return;
        layar = document.createElement('div'); layar.id = 'masuk';
        layar.innerHTML = '<div class="k"><h2>Catatan keuangan</h2><p>Masuk dengan akun Google supaya catatanmu sama di HP dan laptop.</p><button class="p" type="button">Masuk dengan Google</button><p class="salah" role="alert"></p></div>';
        layar.querySelector('button').onclick = async () => { const s = layar.querySelector('.salah'); s.textContent = ''; try { await FB.signInWithPopup(auth, new FB.GoogleAuthProvider()); } catch (x) { console.error(x); s.textContent = x?.code === 'auth/unauthorized-domain' ? 'Alamat web ini belum didaftarkan di Firebase. Lihat langkah 5 di PANDUAN.txt.' : x?.code === 'auth/operation-not-allowed' ? 'Login Google belum dinyalakan di Firebase. Lihat langkah 3 di PANDUAN.txt.' : x?.code === 'auth/popup-blocked' ? 'Jendela login diblokir browser. Izinkan pop-up, lalu coba lagi.' : 'Belum berhasil masuk. Coba lagi.'; } };
        document.body.append(layar);
      });
    });
  }

  let db, user;
  const unduh = { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } };
  window.penyimpanan = { use: async n => {
    if (n === 'downloads') return unduh;
    if (n === 'db') return db ??= cfg ? muatFB().then(x => awan(x.fs)) : lokal();
    if (n === 'user') return user ??= cfg ? muatFB().then(x => tunggUser(x.auth)).then(u => ({ id: async () => u.uid })) : { id: async () => 'saya' };
    return null;
  } };

  document.addEventListener('DOMContentLoaded', () => { document.getElementById('ket-simpan').textContent = cfg ? 'Datanya tersimpan di akun Google-mu. Jangan menulis nomor rekening, PIN, atau kata sandi di sini.' : 'Datanya hanya tersimpan di browser perangkat ini. Jangan menulis nomor rekening, PIN, atau kata sandi di sini.'; });
  if (!cfg) navigator.storage?.persist?.().catch(() => {});
  if ((location.protocol === 'https:' || location.hostname === 'localhost') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
