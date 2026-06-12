-- =====================================================
-- Seed reviews for ALL products that don't have any.
-- Generates 2-5 realistic Vietnamese reviews per product.
-- Updates products.average_rating and review_count.
-- =====================================================

DO $$
DECLARE
    prod RECORD;
    review_count INT;
    i INT;
    rand_rating INT;
    rand_user_idx INT;
    rand_title_idx INT;
    rand_comment_idx INT;
    user_names TEXT[] := ARRAY[
        'Nguyễn Văn Hùng', 'Trần Thị Hương', 'Lê Minh Tuấn', 'Phạm Thị Mai',
        'Hoàng Đức Anh', 'Vũ Thị Lan', 'Đặng Văn Khoa', 'Bùi Thị Ngọc',
        'Ngô Quang Hải', 'Dương Thị Thảo', 'Lý Văn Đạt', 'Phan Thị Yến',
        'Đinh Công Minh', 'Tạ Thị Hồng', 'Hồ Văn Phúc', 'Mai Thị Linh',
        'Trịnh Đức Toàn', 'Châu Thị Kim', 'Lưu Văn Tài', 'Đỗ Thị Thanh',
        'Nguyễn Hoàng Nam', 'Trần Minh Châu', 'Lê Thị Phương', 'Phạm Đức Duy',
        'Vương Thị Hà', 'Cao Văn Sơn', 'Tô Thị Bích', 'Hà Văn Long',
        'Võ Thị Trang', 'Lâm Quốc Bảo'
    ];
    titles_5 TEXT[] := ARRAY[
        'Cực kỳ hài lòng', 'Sản phẩm tuyệt vời', 'Rất đáng mua',
        'Xuất sắc, 10 điểm', 'Chất lượng vượt mong đợi', 'Recommend mạnh',
        'Mua lần 2 rồi', 'Quá tốt trong tầm giá', 'Hàng chính hãng, yên tâm',
        'Dùng rất thích'
    ];
    titles_4 TEXT[] := ARRAY[
        'Khá ổn', 'Hài lòng', 'Tốt trong tầm giá', 'Đáng tiền',
        'Chất lượng tốt', 'Sản phẩm ổn', 'Giao hàng nhanh, sản phẩm tốt',
        'Được, sẽ mua lại', 'Tạm ổn với giá này', 'Dùng được'
    ];
    titles_3 TEXT[] := ARRAY[
        'Tạm được', 'Bình thường', 'Không có gì đặc biệt', 'Cũng OK',
        'Tầm trung', 'Được nhưng chưa wow', 'Giá hơi cao', 'Chấp nhận được'
    ];
    comments_5 TEXT[] := ARRAY[
        'Sản phẩm chất lượng cao, đóng gói cẩn thận. Giao hàng nhanh, đúng mô tả. Sẽ ủng hộ shop dài dài.',
        'Dùng được 1 tuần rồi, rất hài lòng. Chất lượng xứng đáng với giá tiền. Recommend cho mọi người.',
        'Hàng chính hãng, tem nhãn đầy đủ. Sản phẩm hoạt động mượt mà, không có lỗi gì. 5 sao!',
        'Mình đã so sánh nhiều nơi, giá ở đây tốt nhất. Sản phẩm đúng như quảng cáo, rất đáng mua.',
        'Lần đầu mua ở đây, không thất vọng. Đóng gói chắc chắn, sản phẩm nguyên seal. Sẽ quay lại.',
        'Chất lượng build tốt, cầm chắc tay. Tính năng đầy đủ, dùng rất tiện lợi trong công việc hàng ngày.',
        'Giao hàng siêu nhanh, đặt chiều hôm trước sáng hôm sau đã có. Sản phẩm y hệt mô tả.',
        'Đã mua cho cả gia đình, ai cũng thích. Giá cả hợp lý, chất lượng tuyệt vời.',
        'Sản phẩm công nghệ tốt nhất mình từng dùng trong tầm giá này. Cảm ơn shop!',
        'Thiết kế đẹp, hiệu năng mạnh, pin trâu. Không có gì để chê. Đáng mua nhất hiện tại.'
    ];
    comments_4 TEXT[] := ARRAY[
        'Sản phẩm tốt, chỉ hơi tiếc là phụ kiện đi kèm ít. Nhưng tổng thể hài lòng, sẽ giới thiệu cho bạn bè.',
        'Dùng ổn, hiệu năng khá tốt so với giá. Có vài điểm nhỏ cần cải thiện nhưng chấp nhận được.',
        'Giao hàng đúng hẹn, đóng gói OK. Sản phẩm hoạt động tốt, chỉ hơi nóng khi dùng lâu.',
        'Chất lượng khá ổn, thiết kế đẹp. Trừ 1 sao vì thời gian giao hàng hơi lâu.',
        'Mua về dùng được ngay, không cần setup phức tạp. Tính năng cơ bản đầy đủ, đáng đồng tiền.',
        'Sản phẩm đúng mô tả, hàng chính hãng. Chỉ tiếc là không có khuyến mãi thêm.',
        'Dùng được 2 tuần, tạm hài lòng. Pin dùng được cả ngày, màn hình sáng đẹp.',
        'So với các sản phẩm cùng phân khúc thì đây là lựa chọn tốt. Đáng mua.',
        'Hàng OK, ship nhanh. Có hướng dẫn sử dụng tiếng Việt. Dùng dễ dàng.',
        'Chất lượng 4/5. Thiếu 1 sao vì giá có thể rẻ hơn chút nữa.'
    ];
    comments_3 TEXT[] := ARRAY[
        'Sản phẩm tạm được, không có gì nổi bật. Dùng cho nhu cầu cơ bản thì OK.',
        'Giá hơi cao so với chất lượng. Có thể tìm sản phẩm tương đương rẻ hơn.',
        'Giao hàng chậm hơn dự kiến. Sản phẩm dùng được nhưng chưa thực sự ấn tượng.',
        'Bình thường, không tốt không xấu. Dùng cho mục đích cơ bản là đủ.',
        'Thiết kế ổn nhưng chất liệu chưa cao cấp lắm. Tầm giá này chấp nhận được.',
        'Mua vì giảm giá, giá gốc thì không đáng. Sản phẩm hoạt động bình thường.',
        'Có vài lỗi nhỏ nhưng không ảnh hưởng sử dụng. Tạm chấp nhận.',
        'Kỳ vọng hơi cao so với thực tế. Sản phẩm OK nhưng không wow.'
    ];
    generated_user_id UUID;
BEGIN
    -- Loop through products without reviews
    FOR prod IN
        SELECT p.id, p.name
        FROM products p
        LEFT JOIN reviews r ON p.id = r.product_id AND r.status = 'APPROVED' AND r.is_deleted = false
        WHERE r.id IS NULL
        ORDER BY p.name
    LOOP
        -- Random 2-5 reviews per product
        review_count := 2 + floor(random() * 4)::int;

        FOR i IN 1..review_count LOOP
            -- Random rating: weighted toward 4-5 stars (realistic distribution)
            rand_rating := CASE
                WHEN random() < 0.45 THEN 5
                WHEN random() < 0.75 THEN 4
                ELSE 3
            END;

            rand_user_idx := 1 + floor(random() * array_length(user_names, 1))::int;
            generated_user_id := gen_random_uuid();

            -- Select title and comment based on rating
            IF rand_rating = 5 THEN
                rand_title_idx := 1 + floor(random() * array_length(titles_5, 1))::int;
                rand_comment_idx := 1 + floor(random() * array_length(comments_5, 1))::int;
                INSERT INTO reviews (product_id, user_id, user_name, rating, title, comment, status, verified_purchase, created_at, updated_at)
                VALUES (prod.id, generated_user_id, user_names[rand_user_idx], 5,
                        titles_5[rand_title_idx], comments_5[rand_comment_idx],
                        'APPROVED', true,
                        NOW() - (floor(random() * 60) || ' days')::interval,
                        NOW());
            ELSIF rand_rating = 4 THEN
                rand_title_idx := 1 + floor(random() * array_length(titles_4, 1))::int;
                rand_comment_idx := 1 + floor(random() * array_length(comments_4, 1))::int;
                INSERT INTO reviews (product_id, user_id, user_name, rating, title, comment, status, verified_purchase, created_at, updated_at)
                VALUES (prod.id, generated_user_id, user_names[rand_user_idx], 4,
                        titles_4[rand_title_idx], comments_4[rand_comment_idx],
                        'APPROVED', true,
                        NOW() - (floor(random() * 60) || ' days')::interval,
                        NOW());
            ELSE
                rand_title_idx := 1 + floor(random() * array_length(titles_3, 1))::int;
                rand_comment_idx := 1 + floor(random() * array_length(comments_3, 1))::int;
                INSERT INTO reviews (product_id, user_id, user_name, rating, title, comment, status, verified_purchase, created_at, updated_at)
                VALUES (prod.id, generated_user_id, user_names[rand_user_idx], 3,
                        titles_3[rand_title_idx], comments_3[rand_comment_idx],
                        'APPROVED', true,
                        NOW() - (floor(random() * 60) || ' days')::interval,
                        NOW());
            END IF;
        END LOOP;
    END LOOP;

    -- Update average_rating and review_count for ALL products
    UPDATE products p SET
        average_rating = sub.avg_rating,
        review_count = sub.cnt
    FROM (
        SELECT product_id,
               ROUND(AVG(rating)::numeric, 1) as avg_rating,
               COUNT(*) as cnt
        FROM reviews
        WHERE status = 'APPROVED' AND is_deleted = false
        GROUP BY product_id
    ) sub
    WHERE p.id = sub.product_id;

    -- Set 0 for products still without reviews (shouldn't happen but safety)
    UPDATE products SET average_rating = 0, review_count = 0
    WHERE id NOT IN (SELECT DISTINCT product_id FROM reviews WHERE status = 'APPROVED' AND is_deleted = false);
END $$;
