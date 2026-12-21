# 2386400020_GiuaKy — Ứng dụng Thi TOEIC Reading (Full-Stack FastAPI + PostgreSQL + Flutter)

- **Sinh viên thực hiện:** Nguyễn Huỳnh Như Hoa — MSSV: `2386400020`
- **Môn học:** Lập trình trên thiết bị di động (Giữa kỳ)
- **Thiết kế Figma:**
  - [Web Giảng viên (TOEIC Studio)](https://www.figma.com/make/d8PWgIiocS4STn4wmPdYOh/Qu%E1%BA%A3n-l%C3%BD-%C4%91%E1%BB%81-TOEIC?t=4mouhKxAOVsEMRRt-1)
  - [App Di động Sinh viên (Reading Lab)](https://www.figma.com/make/MaLNEEzOy8m51iLNnR0mYT/%E1%BB%A8ng-d%E1%BB%A5ng-thi-TOEIC?t=4mouhKxAOVsEMRRt-1)

## Tính năng chính

- **Backend API (phát triển mở rộng trên template `full-stack-fastapi-template-0.12.0`, giữ nguyên 100% thành phần gốc):**
  - Giữ nguyên toàn bộ hệ thống xác thực JWT, quản lý `users`, `items`, `utils`, `private`, Alembic migrations và Frontend React của template.
  - Bổ sung hệ thống quản lý đề thi TOEIC Reading (`/api/v1/exams/...`): nhập đề từ tệp Word `.docx` theo bộ thẻ chuẩn `[2386400020_...]`, kiểm tra lỗi nghiêm ngặt toàn tệp trước khi lưu, trích xuất ảnh bài đọc Part 6 & Part 7, chỉnh sửa câu hỏi/bài đọc, xuất bản đề thi và thống kê Top 10 câu bị làm sai nhiều nhất.
  - Bổ sung API thi cho sinh viên (`/api/v1/student/...`): danh sách đề đã xuất bản, làm bài hỗ trợ hoán vị câu hỏi (`_SQ`) và hoán vị đáp án (`_SA`), nộp bài chấm điểm thang TOEIC Reading (5–495), xem lại giải thích và lịch sử làm bài.
- **Ứng dụng di động Sinh viên (Flutter / Dart):** làm bài có đếm giờ, tự nộp khi hết giờ, xem bài đọc dạng ảnh/văn bản có phóng to, xem kết quả, giải thích chi tiết và lịch sử thi.

## Công nghệ sử dụng

- **Backend:** FastAPI, SQLModel, Alembic, PostgreSQL (`full-stack-fastapi-template-0.12.0`)
- **Mobile:** Flutter (Dart)

## Cấu trúc thư mục

```text
2386400020_GiuaKy/
├── backend/
│   └── full-stack-fastapi/
│       └── full-stack-fastapi-template-0.12.0/   # Template gốc (chỉ thêm, không bớt)
│           ├── .env                              # Cấu hình PostgreSQL & JWT
│           ├── compose.yml                       # Docker Compose (PostgreSQL, Adminer, Backend)
│           ├── backend/                          # FastAPI API, Alembic migrations, Parser .docx
│           │   ├── app/
│           │   │   ├── models.py                 # User, Item (gốc) + 8 bảng TOEIC Reading
│           │   │   ├── api/routes/               # login, users, items, utils, private + exams, student
│           │   │   ├── services/docx_parser.py   # Bộ đọc & kiểm tra bộ thẻ [2386400020_...]
│           │   │   └── alembic/versions/         # 5 migration gốc + migration 8 bảng TOEIC
│           │   ├── static/uploads/               # Ảnh bài đọc Part 6 & Part 7 trích xuất từ .docx
│           │   └── tests/                        # Tests gốc + test_docx_parser.py
│           ├── frontend/                         # Frontend React nguyên bản của template
│           └── docs/
│               ├── Reading_v07_2386400020.docx   # File Word đề TOEIC Reading đã gắn bộ thẻ
│               └── database_schema.sql           # Script PostgreSQL đầy đủ 10 bảng (tạo ERD)
└── frontend/                                     # Ứng dụng di động Sinh viên (Flutter / Dart)
    └── lib/
        ├── models/                               # Mô hình dữ liệu đề thi, bài đọc, câu hỏi, lịch sử
        ├── services/                             # ApiService kết nối FastAPI Backend
        ├── theme/                                # Màu sắc & font Be Vietnam Pro theo Figma
        ├── widgets/                              # HeroArtwork, PassageViewer (hỗ trợ zoom ảnh)
        └── screens/                              # HomeScreen, ExamScreen, ResultScreen, ReviewScreen
```

## Hướng dẫn cài đặt và chạy

### 1. Chạy Backend (FastAPI + PostgreSQL)

#### Cách A — Dùng Docker Compose (khuyến nghị theo template)
```powershell
cd D:\VSC\LTTTBDD\2386400020_GiuaKy\backend\full-stack-fastapi\full-stack-fastapi-template-0.12.0
docker compose watch
```

#### Cách B — Chạy cục bộ với PostgreSQL cài sẵn trên máy
1. Tạo database PostgreSQL tên `app` và cập nhật `POSTGRES_PASSWORD` trong `backend/full-stack-fastapi/full-stack-fastapi-template-0.12.0/.env`.
2. Cài thư viện, chạy migration Alembic và khởi động server:
```powershell
cd D:\VSC\LTTTBDD\2386400020_GiuaKy\backend\full-stack-fastapi\full-stack-fastapi-template-0.12.0\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e .
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe app\initial_data.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
- **Swagger API Docs:** `http://localhost:8000/docs`
- **Tài khoản quản trị mặc định:** `giangvien@toeic.edu.vn` / `Password123!`

### 2. Chạy Ứng dụng Di động Sinh viên (Flutter / Dart)
```powershell
cd D:\VSC\LTTTBDD\2386400020_GiuaKy\frontend
flutter pub get

# Android Emulator (mặc định kết nối http://10.0.2.2:8000)
flutter run -d android

# Windows Desktop / Chrome (mặc định http://127.0.0.1:8000)
flutter run -d windows
flutter run -d chrome
```
> Nếu chạy trên điện thoại thật cùng mạng Wi-Fi, mở biểu tượng cài đặt ở góc trên bên phải màn hình **Reading Lab** để nhập địa chỉ IP máy chủ (ví dụ `http://192.168.1.10:8000`).
