# TOEIC Reading – Quản lý đề thi và luyện thi

Đồ án giữa kỳ môn Lập trình trên thiết bị di động.
**Sinh viên:** Nguyễn Huỳnh Như Hoa – MSSV 2386400020

## Tính năng

- **Web giảng viên (TOEIC Studio):** nhập đề từ file Word `.docx` (Part 5, 6, 7), chỉnh sửa câu hỏi và bài đọc, phát hành đề, xem thống kê.
- **App sinh viên (Reading Lab):** làm bài có đếm giờ, tự nộp khi hết giờ, xem kết quả, giải thích và lịch sử thi.

## Công nghệ

- Backend: FastAPI, SQLModel, Microsoft SQL Server
- Web: React, TypeScript, Vite, Tailwind CSS
- Mobile: Flutter (Dart)

## Cấu trúc

```text
backend/backend/    API FastAPI và bộ đọc file .docx
backend/frontend/   Web giảng viên
frontend/           App Flutter
docs/               File đề mẫu và script CSDL
```

## Cài đặt và chạy

**Yêu cầu:** Python 3.12+, Node.js, Flutter SDK, SQL Server và ODBC Driver 17.

1. Tạo database `TOEIC_2386400020` trong SQL Server.
2. Tạo file `backend/.env`:

```env
DATABASE_URL=mssql+pyodbc://@localhost/TOEIC_2386400020?driver=ODBC+Driver+17+for+SQL+Server&trusted_connection=yes&TrustServerCertificate=yes
SECRET_KEY=<chuoi-bi-mat>
FIRST_SUPERUSER=<email-giang-vien>
FIRST_SUPERUSER_PASSWORD=<mat-khau>
```

3. Build web giảng viên:

```bash
cd backend/frontend
npm install
npm run build
```

4. Chạy backend (PowerShell), bảng dữ liệu được tạo tự động:

```powershell
cd backend/backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -e .
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- Web giảng viên: http://localhost:8000
- Tài liệu API: http://localhost:8000/docs

5. Chạy app sinh viên:

```bash
cd frontend
flutter pub get
flutter run
```

Trên điện thoại thật, mở phần cài đặt trong app và nhập địa chỉ máy chủ (ví dụ `http://192.168.1.10:8000`).

## Thiết kế Figma

- [Web giảng viên](https://www.figma.com/make/d8PWgIiocS4STn4wmPdYOh/Qu%E1%BA%A3n-l%C3%BD-%C4%91%E1%BB%81-TOEIC?t=4mouhKxAOVsEMRRt-1)
- [App sinh viên](https://www.figma.com/make/MaLNEEzOy8m51iLNnR0mYT/%E1%BB%A8ng-d%E1%BB%A5ng-thi-TOEIC?t=4mouhKxAOVsEMRRt-1)
