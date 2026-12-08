# महा Digiweb Portal

डिजिटल सेवा आणि संपूर्ण महाराष्ट्र सेल्स टीम व पगार व्यवस्थापन पोर्टल.

## GitHub वर अपलोड करण्यासाठी

```bash
git init
git add .
git commit -m "Initial commit - Maha Digiweb Portal"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## Vercel वर Deploy करण्यासाठी

1. [vercel.com](https://vercel.com) वर लॉगिन करा आणि **Add New → Project** निवडा.
2. तुमची GitHub Repository **Import** करा (`vercel.json` आधीच समाविष्ट आहे).
3. **Framework Preset:** `Vite`, **Build Command:** `npm run build`, **Output Directory:** `dist` ठेवून **Deploy** वर क्लिक करा.
