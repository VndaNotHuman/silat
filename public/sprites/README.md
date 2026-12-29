# Folder Sprite Stickman (Duel Bayang)

Seluruh sprite sheet di folder ini berukuran **768×96 px**, berisi **8 frame** berurutan masing-masing **96×96 px** (RGBA transparan).

## Spesifikasi Pivot & Rendering
- Scaling: **nearest-neighbor** (`imageSmoothingEnabled = false` / `FilterQuality.None` di Jetpack Compose)
- Pivot normal (kaki): `x = 48`, `y = 84`
- Pivot khusus `tumble.png` (KO): `x = 48`, `y = 48`
- Arah default: menghadap kanan. Saat menghadap kiri: dibalik secara horizontal (`scaleX = -1f`).

## Daftar File & Frame Aktif Serangan
| File | Kegunaan | Frame Aktif Damage | Damage |
| --- | --- | --- | --- |
| `idle.png` | Berdiri siap (loop) | — | — |
| `walk.png` | Jalan pelan (loop) | — | — |
| `run.png` | Lari cepat (loop) | — | — |
| `dash.png` | Dorongan dash | — | — |
| `skid.png` | Rem saat berbalik arah | — | — |
| `jumpsquat.png` | Persiapan lompat | — | — |
| `jump.png` | Melompat di udara | — | — |
| `fall_land.png` | Mendarat | — | — |
| `crouch.png` | Jongkok / Blok | — | — |
| `jab_combo.png` | Pukul (tombol Pukul) | Frame 1–2, 4–5 (sekali kena per serangan) | 40 |
| `ftilt.png` | Tendang (tombol Tendang) | Frame 2–4 (sekali kena per serangan) | 70 |
| `uair.png` | Serang atas (lompat + pukul/tendang) | Frame 2–4 (sekali kena per serangan) | 55 |
| `dashatk.png` | Serang lari (lari + pukul/tendang) | Frame 2–4 (sekali kena per serangan) | 60 |
| `hitstun.png` | Terkena serangan | — | — |
| `tumble.png` | KO / terpental | — | — |

## Catatan Palet Warna
Tiap sprite menggunakan 5 tingkat warna solid sehingga mudah diwarnai ulang per piksel untuk membedakan pemain dan bot:
- Outline: `RGB(0, 0, 0)`
- Shadow: `RGB(28, 28, 32)`
- Midtone: `RGB(46, 46, 54)`
- Highlight: `RGB(74, 76, 83)`
- Specular: `RGB(108, 110, 116)`
