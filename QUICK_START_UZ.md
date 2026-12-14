# ORIFTECH AD Manager — Eng Oddiy Ishga Tushirish Qo‘llanmasi

Bu loyihani birovga ko‘rsatish (demo qilish) uchun Docker yoki murakkab sozlamalar shart emas.

---

## 1. Nimalar kerak? (Faqat 2 ta dastur)

Kompyuterda faqat shu ikkita dastur bo‘lishi yetarli:
1. **Python 3.11+** (sizda allaqachon o‘rnatilgan)
2. **Node.js LTS** (veb-interfeys uchun)

Agar Node.js o‘rnatilmagan bo‘lsa, PowerShell’da bitta buyruq bilan o‘rnating:
```powershell
winget install OpenJS.NodeJS.LTS
```
*(O‘rnatilgandan keyin terminalni yopib qayta oching.)*

---

## 2. Qanday ishga tushiriladi? (1 ta harakat!)

Papka ichidagi **`ISHGA_TUSHIRISH.bat`** faylini **ikki marta bosing**
*(yoki PowerShell’da `.\start-demo.ps1` deb yozing).*

Skriptning o‘zi avtomatik ravishda:
1. Mahalliy `.env` fayllarini xavfsiz tasodifiy kalitlar bilan yaratadi
2. Demo baza (`demo_showcase.db`) va `superadmin` hisobini tayyorlaydi
3. Kerakli frontend paketlarini o‘rnatadi (`npm install`, faqat birinchi marta)
4. Backend (`http://127.0.0.1:8000`) va Frontend (`http://localhost:3000`) ni ishga tushiradi
5. Brauzerni avtomatik ochadi va ekranda **Login** hamda **Parol**ni ko‘rsatadi!

---

## 3. Ko‘rsatish (Demo) paytida nimalarni ko‘rsatish mumkin?

Brauzer ochilgach, terminalda chiqqan `superadmin` login va paroli bilan kiring:

1. **Overview (`/`):** Umumiy foydalanuvchilar, guruhlar statistikasi, bo‘limlar diagrammasi va Active Directory ulanish holati.
2. **Users (`/users`):** Qidiruv, filtr, saralash, yangi foydalanuvchi yaratish, tahrirlash, bloklash/faollashtirish va foydalanuvchi profili.
3. **Groups (`/groups`):** Security va Distribution guruhlar, foydalanuvchilarni guruhga qo‘shish va chiqarish.
4. **Departments (`/departments`):** `ORIFTECH` tashkiliy tuzilmasi (**OU Hierarchy**: `Administration`, `IT`, `Finance`, `HR`, `Marketing`) va bo‘limlar jadvali.
5. **Roles & Permissions (`/roles`):** RBAC rollar va ruxsatlar matritsasi.
6. **Security Policies (`/policies`):** Parol siyosati va xavfsizlik talablari.
7. **Audit Logs (`/audit-logs`):** Barcha amallar tarixi va CSV/JSON eksport.
8. **Active Directory (`/active-directory`):** Haqiqiy AD DS ulanish tekshiruvi (`ldap3`).

> **Muhim eslatma:** Demo rejimda ko‘rsatiladigan foydalanuvchilar va guruhlar namoyish uchun mahalliy xotirada ishlaydi va haqiqiy Active Directory serveriga yozilmaydi.

---

## 4. To‘xtatish

Ochilgan terminal oynasida **`Ctrl + C`** bosing — ikkala server ham toza yopiladi.
