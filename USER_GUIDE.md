# USER GUIDE - ORIFTECH AD Manager

## 1. Kirish

ORIFTECH AD Manager — korporativ foydalanuvchilarni boshqarish uchun veb-ilova. Bu qo'llanma oddiy foydalanuvchi va auditor uchun.

## 2. Tizimga kirish

1. Brauzerda `https://ad-manager.oriftech.internal` (yoki demo: `http://localhost:3000`) oching.
2. Login sahifasida username va parol kiriting.
3. "Sign In" tugmasini bosing.
4. Muvaffaqiyatli kirishdan so'ng Dashboard sahifasiga yo'naltirilasiz.

Agar 5 marta noto'g'ri parol kiritilsa, hisob 30 daqiqaga bloklanadi.

## 3. Dashboard

Dashboard sahifasida:
- Jami foydalanuvchilar, faol, bloklangan soni
- Guruhlar soni
- Bo'limlar taqsimoti
- So'nggi admin faoliyati
- So'nggi kirishlar

## 4. Foydalanuvchilar

- **Ro'yxat:** Users sahifasida foydalanuvchilar paginatsiyalangan ro'yxati. Qidiruv, kategoriya va natija filtrlari.
- **Tafsilot:** Foydalanuvchi qatoriga bosib, tafsilot sahifasiga o'ting.
- **Yaratish:** "New User" tugmasi (users:write ruxsati kerak).
- **Tahrirlash:** tafsilot sahifasida "Edit".
- **Bloklash/Faollashtirish:** "Disable"/"Enable" tugmalari.

## 5. Guruhlar

- Groups sahifasida guruhlar ro'yxati.
- Guruh yaratish, tahrirlash, a'zo qo'shish/olib tashlash.
- Guruh tafsilotida a'zolar ro'yxati.

## 6. Bo'limlar

- Departments sahifasida bo'limlar ro'yxati va statistika.

## 7. Audit jurnali

- Audit Logs sahifasida barcha admin harakatlari ro'yxati.
- Filtrlash: qidiruv, kategoriya, natija.
- Sahifalash: Prev/Next.
- Eksport: Export CSV / Export JSON (audit:export ruxsati kerak).
- Statistika kartalari: Failed Logins, Account Lockouts, Permission Denied, Audit Exports, Policy Changes.

## 8. Xavfsizlik siyosatlari

- Policies sahifasida domen va ilova siyosatlari.
- AD yoqilganda: domen siyosati read-only, ilova siyosati ma'lumot uchun.
- AD o'chirilganda: ilova siyosati tahrirlanishi mumkin (policies:write ruxsati + confirm + reason).
- Inactive accounts va privileged accounts hisobotlari.

## 9. Chiqish

App Shell da "Logout" tugmasi.

## 10. Cheklovlar

- Frontend to'g'ridan-to'g'ri LDAP/DB ga murojaat qilmaydi.
- Domen siyosatini o'zgartirib bo'lmaydi.
