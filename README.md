# Saraha App – Backend API

Node.js + Express + MongoDB (Mongoose) + Redis + Nodemailer + JWT (Bearer tokens).

## المميزات
- Signup + تأكيد الإيميل بـ OTP
- Login بـ JWT: Access Token (15 دقيقة) + Refresh Token (7 أيام) مع Rotation
- Logout (Blacklist للـ access token في Redis)
- Forgot / Reset password بـ OTP
- OTP محفوظ في Redis (متخزّن Hash) + Expiration + حد أقصى للمحاولات + Cooldown لإعادة الإرسال
- رسائل مجهولة (Anonymous) + عرض/حذف رسائلي
- Helmet, CORS, Rate limiting, Joi validation, Error handler موحد

## التشغيل محلياً
```bash
cp .env.example .env     # عدّل القيم (MongoDB, Redis, SMTP, JWT secrets)
npm install
npm start                # أو npm run dev
```
أو بالـ Docker: `docker compose up --build` (بيشغّل app + mongo + redis).

## Environment Variables
| Name | Description |
|---|---|
| MONGO_URI | رابط MongoDB (مثلاً Atlas) |
| REDIS_URL | رابط Redis (مثلاً Upstash / Redis Cloud / Render Key Value) |
| JWT_ACCESS_SECRET / JWT_REFRESH_SECRET | أسرار طويلة وعشوائية ومختلفة |
| OTP_TTL_SECONDS | مدة صلاحية الـ OTP (الافتراضي 120) |
| OTP_RESEND_COOLDOWN_SECONDS | الانتظار بين كل إرسال (60) |
| OTP_MAX_ATTEMPTS | عدد المحاولات الغلط المسموح (5) |
| SMTP_* , MAIL_FROM | إعدادات الإيميل (Gmail: فعّل 2FA واستخدم App Password) |
| CLIENT_ORIGIN | دومين الفرونت (أو `*`) |

لتوليد secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## الرفع (Deploy)
1. ارفع المشروع على GitHub.
2. **Render / Railway**: New Web Service → Build: `npm install` → Start: `npm start` → ضيف الـ env variables.
3. MongoDB: MongoDB Atlas (Network Access: اسمح بالـ IP). Redis: Upstash أو Redis Cloud.
4. Health check: `GET /health`.

## Endpoints
| Method | Path | Auth | Body |
|---|---|---|---|
| POST | /api/auth/signup | – | name, email, password, confirmPassword, gender? |
| POST | /api/auth/confirm-email | – | email, otp |
| POST | /api/auth/resend-otp | – | email |
| POST | /api/auth/login | – | email, password |
| POST | /api/auth/refresh-token | – | refreshToken |
| POST | /api/auth/logout | Bearer | refreshToken? |
| POST | /api/auth/forgot-password | – | email |
| POST | /api/auth/reset-password | – | email, otp, newPassword |
| GET | /api/users/profile | Bearer | |
| PATCH | /api/users/profile | Bearer | name?, gender? |
| PATCH | /api/users/change-password | Bearer | oldPassword, newPassword |
| GET | /api/users/:id | – | (الصفحة العامة لرابط المشاركة) |
| POST | /api/messages/:receiverId | – | content (مجهول) |
| GET | /api/messages?page=1&limit=20 | Bearer | |
| DELETE | /api/messages/:id | Bearer | |

الـ Header للـ endpoints المحمية: `Authorization: Bearer <accessToken>`

---

# 📚 ملخص البحث

## 1) Token و Bearer Token
- **Token**: نص مشفّر/موقّع السيرفر بيديه للمستخدم بعد تسجيل الدخول، المستخدم يبعته مع كل طلب بدل ما يبعت الباسورد كل مرة. السيرفر مش محتاج يحتفظ بـ session (Stateless).
- **JWT**: تلات أجزاء `header.payload.signature`. الـ payload فيه بيانات (id, role, exp, iat, jti) **مش مشفّرة** (Base64 بس) فمنحطش فيها أسرار. الـ signature بتضمن إن التوكن مش متعدّل.
- **Access Token**: عمره قصير (دقايق) لتقليل الضرر لو اتسرق. **Refresh Token**: عمره طويل، وظيفته بس إنه يطلّع Access جديد، ومتخزّن في Redis علشان نقدر نلغيه (Revoke) ونعمل Rotation.
- **Bearer Token**: مجرد "نوع/Scheme" في الـ Authorization header: `Authorization: Bearer <token>`؛ معناها "اللي حامل التوكن ده ليه صلاحية"، فلازم HTTPS.
- **Logout مع JWT**: بما إن التوكن Stateless، بنخزّن الـ `jti` في Redis Blacklist بنفس مدة الباقي من عمره (TTL) فيتمسح لوحده.

## 2) Authentication (التحقق من الهوية)
- **Authentication** = إنت مين؟ (login). **Authorization** = إنت مسموحلك تعمل إيه؟ (roles).
- الخطوات: Signup (Hash للباسورد بـ bcrypt — مش بنخزن الباسورد الأصلي) ← Confirm email ← Login ← إصدار Tokens ← Middleware بيتحقق من التوكن في كل طلب محمي (توقيع + انتهاء + Blacklist + وجود اليوزر + تغيير الباسورد بعد إصدار التوكن).
- رسائل الخطأ عامة (Invalid email or password) ومفيش كشف لوجود الإيميل (No user enumeration).

## 3) إرسال الإيميلات من التطبيق
- بنستخدم **Nodemailer** مع SMTP (Gmail / Brevo / Mailtrap / SendGrid).
- `createTransport({host, port, secure, auth})` ثم `sendMail({from, to, subject, html})`.
- Gmail: لازم 2-Step Verification + **App Password** (مش باسورد الحساب).
- الكود: `src/utils/sendEmail.js`.

## 4) إرسال OTP بالإيميل
1. توليد كود 6 أرقام بـ `crypto.randomInt(100000, 1000000)` (آمن أكتر من Math.random).
2. تخزينه (Hash) في Redis.
3. إرساله في إيميل HTML.
4. المستخدم يبعت `email + otp` ← نقارن بـ bcrypt ← لو صح نمسحه (استخدام مرة واحدة).
- الكود: `src/utils/otp.js`.

## 5) تخزين OTP في Redis
- Redis قاعدة بيانات Key-Value في الذاكرة، سريعة جداً ومناسبة للبيانات المؤقتة.
- Key مثال: `otp:confirm:user@mail.com` ← Value: hash الكود.
- ليه مش MongoDB؟ لأن الـ OTP مؤقت وبيتمسح لوحده في Redis من غير Cron job.

## 6) Expiration Time
```js
await redis.set(key, hash, { EX: 120 });   // ينتهي بعد 120 ثانية
await redis.ttl(key);                      // الوقت المتبقي
```
- بعد انتهاء المدة `GET` بيرجع `null` ← "Code expired".
- نفس الفكرة مستخدمة في: Cooldown (`SET NX EX`)، عدّاد المحاولات، Refresh tokens، وBlacklist.
