/**
 * Static list of Vietnam provinces/cities for address dropdown.
 *
 * Simplified from cascading 3-level (Province -> District -> Ward)
 * to a single province dropdown + free-text detailed address.
 *
 * Source: Vietnam administrative divisions.
 * Update this list if administrative boundaries change.
 */
export interface Province {
  code: string;
  name: string;
}

export const VIETNAM_PROVINCES: Province[] = [
  { code: 'HN', name: 'Hà Nội' },
  { code: 'HCM', name: 'Hồ Chí Minh' },
  { code: 'HP', name: 'Hải Phòng' },
  { code: 'DN', name: 'Đà Nẵng' },
  { code: 'CT', name: 'Cần Thơ' },
  { code: 'AG', name: 'An Giang' },
  { code: 'BRV', name: 'Bà Rịa - Vũng Tàu' },
  { code: 'BG', name: 'Bắc Giang' },
  { code: 'BK', name: 'Bắc Kạn' },
  { code: 'BL', name: 'Bạc Liêu' },
  { code: 'BN', name: 'Bắc Ninh' },
  { code: 'BTr', name: 'Bến Tre' },
  { code: 'BD', name: 'Bình Định' },
  { code: 'BDu', name: 'Bình Dương' },
  { code: 'BP', name: 'Bình Phước' },
  { code: 'BTh', name: 'Bình Thuận' },
  { code: 'CM', name: 'Cà Mau' },
  { code: 'CB', name: 'Cao Bằng' },
  { code: 'DL', name: 'Đắk Lắk' },
  { code: 'DNg', name: 'Đắk Nông' },
  { code: 'DBP', name: 'Điện Biên' },
  { code: 'DNo', name: 'Đồng Nai' },
  { code: 'DTh', name: 'Đồng Tháp' },
  { code: 'GL', name: 'Gia Lai' },
  { code: 'HGi', name: 'Hà Giang' },
  { code: 'HNm', name: 'Hà Nam' },
  { code: 'HTi', name: 'Hà Tĩnh' },
  { code: 'HD', name: 'Hải Dương' },
  { code: 'HBi', name: 'Hòa Bình' },
  { code: 'HG', name: 'Hậu Giang' },
  { code: 'HuE', name: 'Thừa Thiên Huế' },
  { code: 'HY', name: 'Hưng Yên' },
  { code: 'KH', name: 'Khánh Hòa' },
  { code: 'KG', name: 'Kiên Giang' },
  { code: 'KT', name: 'Kon Tum' },
  { code: 'LC', name: 'Lai Châu' },
  { code: 'LD', name: 'Lâm Đồng' },
  { code: 'LS', name: 'Lạng Sơn' },
  { code: 'LCi', name: 'Lào Cai' },
  { code: 'LA', name: 'Long An' },
  { code: 'ND', name: 'Nam Định' },
  { code: 'NA', name: 'Nghệ An' },
  { code: 'NB', name: 'Ninh Bình' },
  { code: 'NT', name: 'Ninh Thuận' },
  { code: 'PT', name: 'Phú Thọ' },
  { code: 'PY', name: 'Phú Yên' },
  { code: 'QB', name: 'Quảng Bình' },
  { code: 'QNm', name: 'Quảng Nam' },
  { code: 'QNi', name: 'Quảng Ngãi' },
  { code: 'QNh', name: 'Quảng Ninh' },
  { code: 'QT', name: 'Quảng Trị' },
  { code: 'ST', name: 'Sóc Trăng' },
  { code: 'SL', name: 'Sơn La' },
  { code: 'TN', name: 'Tây Ninh' },
  { code: 'TB', name: 'Thái Bình' },
  { code: 'TNg', name: 'Thái Nguyên' },
  { code: 'TH', name: 'Thanh Hóa' },
  { code: 'TV', name: 'Trà Vinh' },
  { code: 'TQ', name: 'Tuyên Quang' },
  { code: 'VL', name: 'Vĩnh Long' },
  { code: 'VP', name: 'Vĩnh Phúc' },
  { code: 'YB', name: 'Yên Bái' },
];
