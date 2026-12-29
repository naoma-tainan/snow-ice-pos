# 雪花冰點餐系統

內用與外帶點餐、收款、出單、餐桌 QR Code、進貨庫存與報表。

- `apps-script/Code.gs`：後端，貼到 Google 試算表的 Apps Script。
- `docs/`：網站，由 GitHub Pages 發布。
- `app/`：網站原始碼（React）。修改後執行 `npm install && npm run build`，結果會寫入 `docs/`。
- `test/`：用模擬的 Google 服務測試後端。

## 第一次安裝

1. 建立一份新的 Google 試算表，選「擴充功能 → Apps Script」。
2. 刪除編輯器裡原本的內容，貼上整份 `apps-script/Code.gs`，然後存檔。
3. 上方函式選 `setup`，按「執行」並完成授權。系統會建立 18 張工作表和菜單。
4. 在下方的執行紀錄找到店長帳號 `admin` 與密碼，先記下來。
5. 按「部署 → 新增部署作業」，類型選「網頁應用程式」，執行身分選「我」，存取權選「所有人」。複製以 `/exec` 結尾的網址。
6. 把網址貼到 `docs/config.js` 的引號內，存檔並提交。
7. 在 GitHub 儲存庫的 Settings → Pages，Source 選「Deploy from a branch」，分支選 `main`，資料夾選 `/docs`。免費帳號的儲存庫必須是公開的。
8. 開啟 `網站網址/#/staff` 登入，點右上角的名字修改密碼，再到「後台 → 餐桌與 QR Code」列印。

試算表含有訂單與員工資料，不要設成公開。

## 之後更新

- 只改網站：提交到 `main`，GitHub Pages 會自動更新。
- 改後端：貼上新的 `Code.gs`，再到「部署 → 管理部署作業 → 編輯」，版本選「新版本」。這樣網址不會變。不要選「新增部署作業」，否則網址會改變。

## 本機試用與測試

```
node test/server.js                # 印出客人、外帶、員工的試用網址與密碼
node --test test/backend.test.js
```

## 搬到 SQL Server

每張工作表第 1 列就是資料表的欄位名稱，第 2 列是中文說明。網站只透過 `app/src/api.js` 存取後端，搬移時改寫後端並替換這個檔案。
