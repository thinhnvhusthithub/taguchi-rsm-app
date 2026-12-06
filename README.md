# Taguchi → RSM: ứng dụng web tối ưu hoá thực nghiệm

Đây là ứng dụng web tĩnh dành cho nghiên cứu sinh và kỹ sư. Quy trình gồm hai giai đoạn:

1. **Taguchi** sàng lọc nhiều yếu tố.
2. **RSM** (phương pháp bề mặt đáp ứng) tinh chỉnh các yếu tố quan trọng nhất.

```
Khai báo yếu tố → Tải CSV mẫu → Đi đo → Nhập CSV → Ứng dụng tự tính, vẽ đồ thị, ra kết quả cuối
```

- Không cần máy chủ và không cần cài đặt. Ứng dụng chạy hoàn toàn trong trình duyệt, nên dữ liệu không rời khỏi máy người dùng.
- Không dùng thư viện ngoài. Mọi phép tính (S/N, ANOVA, hồi quy, phân phối F/t, trị riêng) đều viết bằng JavaScript thuần trong `js/stats.js`.
- Kết quả hồi quy được kiểm thử, khớp với numpy: `node tests/test_stats.js`.

## Tính năng

| Giai đoạn | Ứng dụng làm gì |
|---|---|
| Hướng dẫn | 23 bước nhỏ, từ xác định mục tiêu, kiểm tra hệ thống đo (Gage R&R) và chọn mức đến xác nhận và lưu trữ. Có ô đánh dấu tiến độ. |
| 1 · Taguchi | Tự chọn mảng trực giao L4, L8, L16, L9, L18 hoặc L27, và dùng mức giả (dummy level) cho yếu tố 2 mức trong mảng 3 mức. Tạo thứ tự chạy ngẫu nhiên và CSV mẫu. Tính S/N (nhỏ hơn tốt hơn, lớn hơn tốt hơn, danh nghĩa), bảng đáp ứng (delta, hạng), đồ thị ảnh hưởng chính, ANOVA có gộp sai số (pooling) và % đóng góp. Dự đoán tại tối ưu kèm khoảng tin cậy. |
| Sàng lọc | Tự chọn 2–4 yếu tố **liên tục** quan trọng (p < 0,10 hoặc đóng góp ≥ 10%). Yếu tố rời rạc và yếu tố yếu được cố định tại mức tốt nhất. Đề xuất tâm và bước cho miền RSM. |
| 2 · RSM | Hỗ trợ CCD xoay, CCD tâm mặt và Box–Behnken, cho 2–5 yếu tố. Tạo CSV mẫu, có cả giá trị mã hoá lẫn giá trị thực. Khớp mô hình bậc hai đầy đủ (có thể rút gọn mà vẫn giữ tính phân cấp) và tính ANOVA, gồm thiếu khớp và sai số thuần, cùng R², R² hiệu chỉnh và R² dự đoán (PRESS). Hiển thị phương trình theo đơn vị mã hoá và đơn vị thực, phân tích chính tắc (điểm dừng, trị riêng, phân loại), đồ thị đường mức, đồ thị dự đoán so với thực đo và phần dư theo thứ tự chạy. Hỗ trợ nhiều đáp ứng và tối ưu bằng hàm mong muốn D. |
| Kết quả cuối | Điểm tối ưu được làm tròn theo bước chỉnh của máy. Có khoảng dự đoán 95% cho trung bình các lần chạy xác nhận và kết luận Đạt / Không đạt. Báo cáo Markdown có thể sao chép, tải về hoặc in. |

## Chạy thử trên máy

Mở `index.html` bằng trình duyệt. Hoặc chạy một máy chủ tĩnh rồi mở http://localhost:8000:

```bash
python3 -m http.server 8000
```

## Đưa lên GitHub và bật GitHub Pages

1. Tạo một repository rỗng trên GitHub, ví dụ `taguchi-rsm-app`.
2. Trong thư mục này, chạy:

```bash
git remote add origin https://github.com/<tài-khoản>/taguchi-rsm-app.git
```

```bash
git push -u origin main
```

3. Trên GitHub, vào **Settings → Pages → Source: Deploy from a branch**, chọn **main** và **/ (root)**, bấm **Save**.
4. Workflow `.github/workflows/pages.yml` tự chạy kiểm thử mỗi lần đẩy mã. Sau vài phút, ứng dụng có tại `https://<tài-khoản>.github.io/taguchi-rsm-app/`.

## Định dạng CSV

**Taguchi:**

```
#TAGUCHI|array=L9|resp=Ra (µm)|type=SB|kinds=CCCD
TN,ThuTu,v (m/ph),f (mm/vg),ap (mm),rε (mm),Y1,Y2,Y3
```

- `type` nhận các giá trị: `SB` (nhỏ hơn tốt hơn), `LB` (lớn hơn tốt hơn), `NB` (danh nghĩa).
- `kinds` ghi kiểu từng yếu tố: `C` là liên tục, `D` là rời rạc.

**RSM:**

```
#RSM|design=CCD|alpha=1.414|f1=v (m/ph)~250~25|f2=f (mm/vg)~0.08~0.02|fixed=...
TN,ThuTu,Loai,x1,x2,v (m/ph),f (mm/vg),Y_Ra (µm),Y_MRR (cm3/ph)
```

- `fk=tên~tâm~bước` cho biết cách mã hoá: x = (giá trị thực − tâm) / bước. Ứng dụng mã hoá lại từ cột giá trị thực, nên được phép sửa giá trị thực thành giá trị máy đã chạy.
- Mỗi cột `Y_…` là một đáp ứng.
- Ứng dụng tự nhận dạng dấu phân cách `,` `;` và tab, cũng như dấu thập phân `,` khi Excel lưu theo định dạng tiếng Việt.

Thư mục `data/` có hai bộ dữ liệu mẫu (tiện CNC, **số liệu mô phỏng để minh hoạ**).

## Cấu trúc

```
index.html            giao diện (4 tab)
css/style.css         giao diện, sáng/tối, in ấn
js/stats.js           lõi tính toán (dùng được trong Node)
js/app.js             logic giao diện, biểu đồ SVG/canvas, CSV
data/                 CSV mẫu
docs/HUONG_DAN.md     hướng dẫn chi tiết cho nghiên cứu sinh
docs/Huong_dan_su_dung_Taguchi_RSM_WebApp.docx   hướng dẫn Word từ A đến Z (có hình minh hoạ)
tests/                kiểm thử + số liệu tham chiếu từ numpy
```

## Giới hạn hiện tại

- Taguchi: chỉ hỗ trợ yếu tố 2 và 3 mức. Chưa phân tích tương tác qua bảng tam giác, và chưa có mảng ngoài (outer array) cho yếu tố nhiễu. Hãy ghi các lần lặp dưới các điều kiện nhiễu khác nhau vào Y1…Yn.
- RSM: hỗ trợ 2–5 yếu tố liên tục. Với 5 yếu tố, CCD dùng phần giai thừa 2⁵⁻¹. Chưa hỗ trợ chia khối (blocking).
- Đồ thị đường mức của khung 3 yếu tố trở lên giữ các yếu tố còn lại tại giá trị tối ưu.

## Tài liệu tham khảo

- Mitra, A. (2011). *The Taguchi method*. WIREs Computational Statistics.
- Myers, R. H., Khuri, A. I., & Carter, W. H. (1989). Response surface methodology: 1966–1988. *Technometrics*.
- Myers, R. H., & Montgomery, D. C. *Response Surface Methodology*. Wiley.
- Derringer, G., & Suich, R. (1980). Simultaneous optimization of several response variables. *J. Quality Technology*.
