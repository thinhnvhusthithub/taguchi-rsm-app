# Hướng dẫn chi tiết cho nghiên cứu sinh

Tài liệu này đi theo đúng thứ tự công việc thực tế: chuẩn bị → Taguchi → RSM → xác nhận. Mỗi bước gồm ba phần: **làm gì**, **vì sao**, **sai lầm hay gặp**. Ví dụ xuyên suốt là tiện CNC thép C45, tối ưu độ nhám Ra và năng suất bóc tách MRR. Số liệu ví dụ là mô phỏng.

---

## Giai đoạn 0 · Chuẩn bị (trước khi chạy máy)

### 1. Viết mục tiêu trong một câu, có số đo

- **Làm gì:** “Giảm Ra xuống ≤ 1,2 µm mà MRR không thấp hơn 8 cm³/ph.”
- **Vì sao:** ngưỡng 1,2 và 8 sẽ thành giới hạn của hàm mong muốn ở Giai đoạn 2.
- **Sai lầm:** mục tiêu kiểu “cải thiện chất lượng bề mặt” không đo được, nên không thể kết luận.

### 2. Chọn đáp ứng và loại chất lượng

| Loại | Công thức S/N | Ví dụ cơ khí |
|---|---|---|
| Nhỏ hơn tốt hơn (SB) | η = −10·log(Σy²/n) | Ra, mòn dao VB, lực cắt, rung động |
| Lớn hơn tốt hơn (LB) | η = −10·log(Σ(1/y²)/n) | độ bền kéo mối hàn, tuổi bền dao, MRR |
| Danh nghĩa (NB) | η = 10·log(ȳ²/s²) | đường kính, độ dày lớp phủ, độ cứng mục tiêu |

- **Sai lầm:** dùng loại NB với chỉ 1 lần lặp. Loại này cần độ lệch chuẩn, nên phải có ít nhất 2 lần lặp, tốt nhất là 3.

### 3. Kiểm tra hệ thống đo

Đo lặp một mẫu chuẩn 10 lần, hoặc làm Gage R&R (2 người × 10 mẫu × 2–3 lần). Đánh giá theo %GRR:

- dưới 10%: tốt;
- 10–30%: tạm chấp nhận;
- trên 30%: cải thiện phép đo trước.

Ghi lại thiết bị, độ phân giải, chiều dài chuẩn đo (ví dụ λc = 0,8 mm cho Ra), số điểm đo trên mỗi mẫu và vị trí đo.

### 4. Liệt kê yếu tố

Vẽ sơ đồ xương cá theo 6 nhánh: Máy, Vật liệu, Phương pháp, Con người, Đo lường, Môi trường. Sau đó chia các yếu tố thành ba nhóm:

- **Điều khiển:** đưa vào thí nghiệm (ví dụ v, f, ap, rε).
- **Cố định:** ghi rõ giá trị (máy, dao, phôi, chiều dài nhô dao, dung dịch trơn nguội).
- **Nhiễu:** không kiểm soát được (nhiệt độ xưởng, độ cứng từng phôi). Hãy ghi lại và dựa vào ngẫu nhiên hoá để trung hoà.

### 5. Chọn mức

- Yếu tố liên tục dùng 3 mức để thấy độ cong. Yếu tố rời rạc dùng các lựa chọn có sẵn.
- Dải rộng nhất mà an toàn: tra sổ tay của nhà sản xuất dao và lấy khoảng khuyến nghị.
- Khoảng cách giữa các mức phải đủ lớn để hiệu ứng vượt rõ sai số đo đã có ở bước 3.

### 6. Đánh dấu yếu tố rời rạc

Bán kính mũi dao chỉ có các cỡ 0,4 / 0,8 / 1,2 mm, nên là yếu tố **rời rạc**. Ứng dụng xử lý nó ở Taguchi rồi cố định tại mức tốt nhất. RSM cần nội suy giữa các mức, nên chỉ dùng yếu tố liên tục.

### 7. Chạy thử 2–3 tổ hợp cực trị

Ví dụ: v thấp nhất với f lớn nhất, và v cao nhất với f nhỏ nhất. Nếu gãy dao, cháy hoặc rung mạnh, hãy thu hẹp dải mức ngay. Sửa lúc này rẻ hơn nhiều so với sau khi đã chạy hết mảng.

---

## Giai đoạn 1 · Taguchi sàng lọc

### 8. Khai báo trong tab Giai đoạn 1

Nhập đáp ứng, loại S/N, số lần lặp và các yếu tố. Ứng dụng tự chọn mảng trực giao:

| Yếu tố | Mảng |
|---|---|
| ≤ 3 × 2 mức | L4 |
| ≤ 7 × 2 mức | L8 (gán vào các cột 1, 2, 4, 7 để tránh lẫn với tương tác bậc 2) |
| ≤ 15 × 2 mức | L16 |
| ≤ 4 × 3 mức | L9 |
| 1 × 2 mức + ≤ 7 × 3 mức | L18 |
| ≤ 13 × 3 mức | L27 |

### 9. Tải CSV mẫu và chạy theo thứ tự ngẫu nhiên

Các dòng trong CSV đã sắp theo cột `ThuTu`. Chạy từ trên xuống, **không** chạy theo `TN`. Ngẫu nhiên hoá giúp mòn dao, nóng máy hay đổi mẻ phôi không bị lẫn với hiệu ứng của yếu tố.

### 10. Lặp lại đúng nghĩa

Lặp lại nghĩa là tháo phôi và cài đặt lại thông số. Đo 3 điểm trên cùng một mẫu chỉ là *đo lặp*: hãy lấy trung bình 3 điểm đó thành một giá trị Y. Nếu muốn đưa yếu tố nhiễu vào, mỗi cột Y1…Yn có thể là một điều kiện nhiễu, ví dụ ba mẻ phôi có độ cứng khác nhau.

### 11. Ghi sổ thí nghiệm

Ghi ngày giờ, mã dao hoặc lưỡi cắt, mẻ phôi, và mọi bất thường. Nhập Y vào CSV ngay sau khi đo.

### 12. Nhập CSV và đọc kết quả

- **Đồ thị ảnh hưởng chính S/N:** đường càng dốc thì yếu tố càng mạnh. Chấm hồng là mức tốt nhất.
- **ANOVA:** khi không đủ bậc tự do sai số, yếu tố có SS nhỏ nhất được *gộp* vào sai số. Yếu tố quan trọng là yếu tố có p < 0,10 hoặc đóng góp ≥ 10%.
- **Đóng góp của sai số > 15–20%:** nghi có tương tác mạnh hoặc thiếu yếu tố.

> Ví dụ mẫu: f đóng góp 67,9%, v 18,2%, rε 13,8%, ap 0,1% (gộp vào sai số). Vì rε là rời rạc, ứng dụng đưa **f và v** sang RSM và cố định rε = 1,2 mm, ap = 0,5 mm.

### 13. Chạy xác nhận Taguchi

Chạy 3 lần tại tổ hợp tối ưu. Nếu S/N đo được nằm trong khoảng ± hiển thị dưới “Quyết định sàng lọc” thì mô hình cộng tính đáng tin. Nếu nằm ngoài, có tương tác, và đó là lý do càng cần RSM.

---

## Giai đoạn 2 · RSM tinh chỉnh

### 14. Nhận đề xuất từ Taguchi

Bấm **“Dùng đề xuất này cho Giai đoạn 2”**.

- Tâm của miền RSM được đặt tại mức tối ưu, với bước h bằng nửa khoảng mức Taguchi.
- Khi tối ưu nằm ở biên miền cũ, miền mới vượt ra ngoài. Hãy kiểm tra giới hạn của máy cho các điểm ±α ở cột “−α … +α”.

### 15. Chọn thiết kế

| Thiết kế | Khi nào dùng | Số thí nghiệm (2 / 3 / 4 yếu tố) |
|---|---|---|
| CCD xoay | Được phép vượt miền ±1; muốn độ chính xác dự đoán đều theo mọi hướng | 13 / 20 / 30 (với 5–6 điểm tâm) |
| CCD tâm mặt (α = 1) | Không được vượt giới hạn máy | như trên |
| Box–Behnken | 3–5 yếu tố, muốn tránh các góc cực trị (tổ hợp nguy hiểm) | — / 15–17 / 27–29 |

Dùng 3–6 điểm tâm. Chúng ước lượng sai số thuần, từ đó kiểm định được thiếu khớp.

### 16. Làm tròn theo máy

Ví dụ CCD cho v = 214,6 m/ph, nhưng máy chỉ chỉnh được theo bước 5. Hãy chạy 215 và **ghi 215** vào cột giá trị thực. Ứng dụng tự mã hoá lại, nên mô hình vẫn đúng.

### 17. Chạy ngẫu nhiên, đo, nhập CSV

Mỗi cột `Y_…` là một đáp ứng. Có thể thêm cột, ví dụ `Y_Fc (N)`. Các điểm tâm phải rải đều trong suốt quá trình, không chạy liền nhau.

### 18. Kiểm tra chất lượng mô hình

Mô hình được coi là đạt khi thoả cả bốn điều kiện sau:

- p mô hình < 0,05;
- thiếu khớp p > 0,05;
- R² dự đoán chênh R² hiệu chỉnh dưới 0,2;
- đồ thị phần dư theo thứ tự chạy không có xu hướng, và không có điểm vượt ±2√MSE.

Nếu chưa đạt, lần lượt thử:

1. bật “Rút gọn mô hình”;
2. kiểm tra điểm bất thường trong sổ thí nghiệm;
3. biến đổi đáp ứng (log) rồi nhập lại;
4. mở rộng sang mô hình bậc cao hơn, bằng phần mềm chuyên dụng.

### 19. Phân tích chính tắc

| Trị riêng | Bề mặt |
|---|---|
| Tất cả âm | cực đại |
| Tất cả dương | cực tiểu |
| Trái dấu | yên ngựa |
| Có trị riêng gần 0 | gờ (ridge): nhiều điểm gần tối ưu như nhau, nên chọn điểm rẻ và an toàn nhất |

Nếu điểm dừng nằm ngoài miền, ứng dụng tối ưu có ràng buộc trong miền. Trong báo cáo, hãy ghi rằng nên dời miền theo hướng cải thiện ở vòng sau.

### 20. Đặt mục tiêu và tối ưu nhiều đáp ứng

Ứng dụng tính độ mong muốn riêng cho từng đáp ứng:

- **Nhỏ nhất:** d = 1 khi y ≤ giới hạn dưới, d = 0 khi y ≥ giới hạn trên, tuyến tính ở giữa.
- **Lớn nhất:** ngược lại.
- **Đích:** d = 1 tại giá trị đích, giảm về 0 tại hai giới hạn.

Độ mong muốn chung là D = (d₁·d₂·…·dₘ)^(1/m). Ứng dụng tìm điểm có D lớn nhất trong miền ±1, hoặc trong miền ±α nếu chọn. Giới hạn nên lấy từ yêu cầu kỹ thuật như bản vẽ hay tiêu chuẩn, không chỉ từ dữ liệu.

---

## Giai đoạn 3 · Xác nhận và báo cáo

### 21. Chạy 3 thí nghiệm xác nhận

Chạy tại giá trị đã làm tròn hiển thị ở tab **Kết quả cuối**, rồi nhập kết quả đo vào bảng.

### 22. Kết luận

Ứng dụng tính khoảng dự đoán 95% cho trung bình r lần chạy:

ŷ ± t(0,025; df_E) · √(MSE/r + Var(ŷ))

- Trung bình xác nhận nằm trong khoảng: **Đạt**, mô hình hợp lệ.
- Nằm ngoài khoảng: tìm yếu tố nhiễu bị bỏ sót, kiểm tra điều kiện cố định, rồi làm lại vòng RSM.

### 23. Báo cáo và lưu trữ

Nút “Sao chép báo cáo” tạo sẵn khung Markdown. Bài báo hoặc luận án nên có:

- mảng trực giao và bảng S/N;
- ANOVA Taguchi;
- thiết kế RSM;
- ANOVA RSM có thiếu khớp;
- phương trình theo đơn vị thực;
- đồ thị đường mức;
- điểm tối ưu;
- bảng xác nhận và % cải thiện.

Lưu cả CSV thô và sổ thí nghiệm để người khác có thể lặp lại.

---

## Câu hỏi thường gặp

**Có bắt buộc làm Taguchi trước không?** Không. Nếu đã biết 2–4 yếu tố quan trọng, nhập thẳng ở Giai đoạn 2.

**Excel đổi dấu phẩy thành dấu chấm phẩy?** Không sao, ứng dụng tự nhận dạng. Hãy giữ nguyên dòng `#…` và dòng tiêu đề.

**Thiếu một số đo?** Taguchi chấp nhận một số lần lặp bị trống, nhưng mỗi thí nghiệm phải có ít nhất một giá trị. RSM bỏ dòng thiếu của đáp ứng đó, miễn là còn đủ dữ liệu để khớp mô hình.
