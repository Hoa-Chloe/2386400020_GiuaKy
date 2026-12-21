<<<<<<< HEAD
# 2386400020_GiuaKy — Ứng dụng Thi TOEIC Reading (FastAPI + SQL Server + Flutter)

- **Sinh viên thực hiện:** Nguyễn Huỳnh Như Hoa — MSSV: `2386400020`
- **Môn học:** Lập trình trên thiết bị di động (Giữa kỳ)
- **Link thiết kế Figma:**
  - **Website Giảng viên (TOEIC Studio):** https://www.figma.com/make/d8PWgIiocS4STn4wmPdYOh/Qu%E1%BA%A3n-l%C3%BD-%C4%91%E1%BB%81-TOEIC?t=4mouhKxAOVsEMRRt-1
  - **Ứng dụng Di động Sinh viên (Reading Lab):** https://www.figma.com/make/MaLNEEzOy8m51iLNnR0mYT/%E1%BB%A8ng-d%E1%BB%A5ng-thi-TOEIC?t=4mouhKxAOVsEMRRt-1

## Cấu trúc dự án

```text
2386400020_GiuaKy/
├── backend/                  # FastAPI + Website Giảng viên (React/Vite) + SQL Server
│   ├── .env                  # Cấu hình kết nối Microsoft SQL Server (TOEIC_2386400020)
│   ├── backend/              # API FastAPI, Parser file Word .docx, Models SQLModel
│   │   ├── app/
│   │   │   ├── api/routes/   # exams.py (Giảng viên), student.py (Sinh viên)
│   │   │   ├── services/     # docx_parser.py (Đọc & kiểm tra bộ thẻ [2386400020_...])
│   │   │   └── frontend/     # Bản build Website Giảng viên được FastAPI phục vụ trực tiếp
│   │   └── static/uploads/   # Ảnh bài đọc Part 6 & Part 7 trích xuất từ file .docx
│   └── frontend/             # Mã nguồn Website Giảng viên (React + TypeScript + Tailwind v4)
├── frontend/                 # Ứng dụng di động Sinh viên (Flutter / Dart)
│   └── lib/
│       ├── models/           # Mô hình dữ liệu đề thi, bài đọc, câu hỏi, lịch sử thi
│       ├── services/         # ApiService kết nối FastAPI Backend
│       ├── theme/            # Hệ thống màu sắc & font Be Vietnam Pro theo Figma
│       ├── widgets/          # HeroArtwork, PassageViewer (hỗ trợ zoom ảnh & văn bản)
│       └── screens/          # HomeScreen, ExamScreen, ResultScreen, ReviewScreen
└── docs/
    ├── Reading_v07_2386400020.docx   # File Word đề TOEIC Reading đã gắn đầy đủ bộ thẻ
    └── database_schema.sql           # Script T-SQL thiết kế CSDL Microsoft SQL Server
```

## Hướng dẫn chạy ứng dụng

### 1. Chạy Backend + Website Giảng viên (FastAPI + SQL Server)
Mở terminal tại `D:\VSC\LTTTBDD\2386400020_GiuaKy\backend\backend`:
```powershell
.\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload
```
- Truy cập **Website Giảng viên**: `http://localhost:8000`
- Truy cập **Swagger API Docs**: `http://localhost:8000/docs`

### 2. Chạy Ứng dụng Di động Sinh viên (Flutter / Dart)
Mở terminal tại `D:\VSC\LTTTBDD\2386400020_GiuaKy\frontend`:
```powershell
# Chạy trên Android Emulator (mặc định tự kết nối http://10.0.2.2:8000)
flutter run -d android

# Hoặc chạy thử nhanh trên Windows Desktop / Chrome (mặc định http://127.0.0.1:8000)
flutter run -d windows
flutter run -d chrome
```
> Nếu chạy trên điện thoại thật cùng mạng Wi-Fi, nhấn biểu tượng cài đặt ở góc trên bên phải màn hình **Reading Lab** để nhập địa chỉ IP máy chủ (ví dụ `http://192.168.x.x:8000`).
=======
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
>>>>>>> 958e88ddc1e89851204d27b4f9f7233b4188f25a
