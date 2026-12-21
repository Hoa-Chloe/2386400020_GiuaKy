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
