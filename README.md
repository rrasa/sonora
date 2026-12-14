# Sonora · Sage Studio

Pemutar audio pribadi dengan tampilan turntable, visualizer Web Audio dan equalizer lima pita.

## Jalankan

Dengan Node.js 22.12+ dan npm, jalankan `npm ci`, lalu `npm run dev`. Untuk pratinjau produksi jalankan `npm run build` dan `npm run preview`. Gunakan alamat yang ditampilkan Vite.

## Mendengarkan

- Tekan Play untuk mendengar demo instrumental. Judul dan nama artis demo adalah identitas fiktif.
- Add music menerima file audio yang didukung browser atau tautan video dan playlist YouTube Music. File lokal disimpan di IndexedDB. Metadata koleksi, playlist dan preferensi menggunakan localStorage. Penyimpanan terpisah per browser dan alamat situs.
- Library menampilkan lagu dan menu Playlists. Gunakan ikon daftar bertanda plus di samping lagu untuk membuat atau menambah playlist.
- Tombol di sebelah hati membuka equalizer. Space menjeda atau melanjutkan audio saat fokus di luar kontrol.
- Mode YouTube menggunakan iframe resmi dan memerlukan internet. Gunakan kontrol YouTube dalam video. Dukungan embed bergantung pada lagu, akun, wilayah, dan kebijakan YouTube. Gunakan tautan di bawah video bila pemutaran dibatasi. Mode ini tidak memproses audio melalui equalizer atau visualizer dan tidak menyinkronkan akun.
- Pengaturan reduced motion menghentikan animasi vinyl dan spektrum.

## Aset

Tiga demo disintesis khusus untuk proyek ini. Ikon Lucide, font Fredoka dan Nunito, penyimpanan idb-keyval. Pembacaan metadata lokal memakai jsmediatags (lihat public/tags-license.md).

## Smart Music Fallback

When the embedded player reports 101 or 150 for a single video, Sonora looks up the original title and artist, searches YouTube for embeddable, syndicated candidates and attempts up to three matching versions followed by one live performance when available. The original library entry is preserved. Browser autoplay settings may require a click. Playlist links keep the standard YouTube player.

Enable YouTube Data API v3 in Google Cloud. Create a standard API key restricted to YouTube Data API v3. Set YOUTUBE_API_KEY in .env.local (use .env.example for the format). Never use a VITE_ prefix. Keep .env.local out of version control. Development and preview use Vite middleware. Static-only hosting cannot run the endpoint. On Vercel set the server environment variable and deploy api/fallback.js alongside the frontend. Set quota limits before exposing the endpoint publicly. Per-process throttling and a 15-minute cache reduce repeated lookups.

Run node --test test/fallback.test.js for offline checks.

