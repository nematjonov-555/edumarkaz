# Project instructions

- Har qanday o'zgartirishdan keyin `npm run build` va `npm run test:api` ni ishga tushir.
- O'zgarishlarni commit qilib, har doir `origin/main` ga push qil.
- Pushdan keyin foydalanuvchiga AWS console'da bajarish uchun quyidagi buyruqni ber:

```bash
cd /home/ubuntu/edumarkaz && git pull origin main && npm ci && npm run build && sudo systemctl restart edumarkaz && sleep 5 && git log -1 --oneline && sudo systemctl is-active edumarkaz
```
