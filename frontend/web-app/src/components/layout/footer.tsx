'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Facebook, Youtube, Phone, Mail, MapPin, ShieldCheck } from 'lucide-react';

// Footer data
const customerSupport = [
  { name: 'Hotline: 1900 6868', href: 'tel:19006868', highlight: true },
  { name: '(1.000đ/phút, 8h-21h kể cả T7, CN)', href: null, small: true },
  { name: 'Các câu hỏi thường gặp', href: '/faq' },
  { name: 'Gửi yêu cầu hỗ trợ', href: '/support/ticket' },
  { name: 'Hướng dẫn đặt hàng', href: '/support/order-guide' },
  { name: 'Phương thức vận chuyển', href: '/support/shipping' },
  { name: 'Chính sách kiểm hàng', href: '/support/inspection' },
  { name: 'Chính sách đổi trả', href: '/returns' },
  { name: 'Hướng dẫn trả góp', href: '/support/installment' },
  { name: 'Chính sách bảo hành', href: '/warranty' },
];

const aboutTechHub = [
  { name: 'Giới thiệu TechHub', href: '/about' },
  { name: 'TechHub Blog', href: '/blog' },
  { name: 'Tuyển dụng', href: '/careers' },
  { name: 'Chính sách bảo mật thanh toán', href: '/privacy/payment' },
  { name: 'Chính sách bảo mật thông tin cá nhân', href: '/privacy' },
  { name: 'Chính sách giải quyết khiếu nại', href: '/support/complaint' },
  { name: 'Điều khoản sử dụng', href: '/terms' },
  { name: 'Giới thiệu TechHub Xu', href: '/xu' },
  { name: 'Tiếp thị liên kết cùng TechHub', href: '/affiliate' },
  { name: 'Bán hàng doanh nghiệp', href: '/business' },
];

const partnerLinks = [
  { name: 'Quy chế hoạt động Sàn GDTMĐT', href: '/regulations' },
];

// Payment methods with icons (Visa/MasterCard/JCB/ATM are supported via VNPay gateway)
// Backend API supports: VNPAY, BANK_TRANSFER, COD
const paymentMethods = [
  { name: 'Visa', icon: '/images/payment/visa.svg' },
  { name: 'MasterCard', icon: '/images/payment/mastercard.svg' },
  { name: 'JCB', icon: '/images/payment/jcb.svg' },
  { name: 'VNPay', icon: '/images/payment/vnpay.svg' },
  { name: 'ATM', icon: '/images/payment/atm.svg' },
  { name: 'COD', icon: '/images/payment/cod.svg' },
];

// Social links
const socialLinks = [
  {
    name: 'Facebook',
    href: 'https://facebook.com/techhub.vn',
    icon: Facebook,
    color: 'bg-[#1877F2]'
  },
  {
    name: 'Youtube',
    href: 'https://youtube.com/@techhub',
    icon: Youtube,
    color: 'bg-[#FF0000]'
  },
  {
    name: 'Zalo',
    href: 'https://zalo.me/techhub',
    icon: null, // Custom SVG
    color: 'bg-[#0068FF]'
  },
];

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      id="footer"
      role="contentinfo"
      aria-label="Footer"
      className="bg-white border-t"
    >
      {/* Main Footer Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {/* Column 1: Hỗ trợ khách hàng */}
          <div className="space-y-3">
            <h3 className="font-semibold text-sm text-foreground">Hỗ trợ khách hàng</h3>
            <ul className="space-y-2" role="list">
              {customerSupport.map((item, index) => (
                <li key={index}>
                  {item.href ? (
                    <Link
                      href={item.href}
                      className={`text-xs hover:text-primary transition-colors ${
                        item.highlight
                          ? 'text-foreground font-medium'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {item.name}
                    </Link>
                  ) : (
                    <span className={`text-xs ${item.small ? 'text-muted-foreground/70' : 'text-muted-foreground'}`}>
                      {item.name}
                    </span>
                  )}
                </li>
              ))}
              <li className="pt-2 space-y-1">
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  Hỗ trợ: <a href="mailto:hotro@techhub.vn" className="hover:text-primary">hotro@techhub.vn</a>
                </p>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3" />
                  Bảo mật: <a href="mailto:security@techhub.vn" className="hover:text-primary">security@techhub.vn</a>
                </p>
              </li>
            </ul>
          </div>

          {/* Column 2: Về TechHub */}
          <div className="space-y-3">
            <h3 className="font-semibold text-sm text-foreground">Về TechHub</h3>
            <ul className="space-y-2" role="list">
              {aboutTechHub.map((item, index) => (
                <li key={index}>
                  <Link
                    href={item.href}
                    className="text-xs text-muted-foreground hover:text-primary transition-colors"
                  >
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Hợp tác và liên kết + Chứng nhận */}
          <div className="space-y-3">
            <h3 className="font-semibold text-sm text-foreground">Hợp tác và liên kết</h3>
            <ul className="space-y-2" role="list">
              {partnerLinks.map((item, index) => (
                <li key={index}>
                  <Link
                    href={item.href}
                    className="text-xs text-muted-foreground hover:text-primary transition-colors"
                  >
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>

            {/* Chứng nhận bởi */}
            <div className="pt-4">
              <h3 className="font-semibold text-sm text-foreground mb-3">Chứng nhận bởi</h3>
              <div className="flex items-center gap-2 flex-wrap">
                {/* Bộ Công Thương logo */}
                <Link
                  href="http://online.gov.vn/Home/WebDetails/techhub"
                  target="_blank"
                  rel="nofollow noreferrer"
                  className="hover:opacity-80 transition-opacity"
                  aria-label="Đã đăng ký Bộ Công Thương"
                >
                  <div className="w-[83px] h-8 bg-muted rounded flex items-center justify-center text-[8px] text-muted-foreground">
                    Bộ Công Thương
                  </div>
                </Link>
                {/* DMCA Protected */}
                <Link
                  href="https://www.dmca.com/Protection/Status.aspx"
                  target="_blank"
                  rel="nofollow noreferrer"
                  className="hover:opacity-80 transition-opacity"
                  aria-label="DMCA Protected"
                >
                  <div className="w-8 h-8 bg-muted rounded flex items-center justify-center text-[6px] text-muted-foreground">
                    DMCA
                  </div>
                </Link>
              </div>
            </div>
          </div>

          {/* Column 4: Phương thức thanh toán */}
          <div className="space-y-3">
            <h3 className="font-semibold text-sm text-foreground">Phương thức thanh toán</h3>
            <div className="grid grid-cols-4 gap-2">
              {paymentMethods.map((method) => (
                <div
                  key={method.name}
                  className="w-10 h-6 bg-muted rounded flex items-center justify-center"
                  title={method.name}
                >
                  <span className="text-[8px] text-muted-foreground font-medium">{method.name}</span>
                </div>
              ))}
            </div>

            {/* Dịch vụ giao hàng */}
            <div className="pt-4">
              <h3 className="font-semibold text-sm text-foreground mb-3">Dịch vụ giao hàng</h3>
              <div className="flex items-center gap-2">
                <div className="px-3 py-1.5 bg-primary text-primary-foreground rounded text-xs font-bold">
                  TechHub EXPRESS
                </div>
              </div>
            </div>
          </div>

          {/* Column 5: Kết nối + App Download */}
          <div className="space-y-3">
            <h3 className="font-semibold text-sm text-foreground">Kết nối với chúng tôi</h3>
            <div className="flex items-center gap-2">
              {socialLinks.map((social) => (
                <Link
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="nofollow noreferrer"
                  className={`w-8 h-8 rounded-full ${social.color} flex items-center justify-center text-white hover:opacity-90 transition-opacity`}
                  aria-label={social.name}
                >
                  {social.icon ? (
                    <social.icon className="h-4 w-4" />
                  ) : (
                    // Zalo custom icon
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12.49 10.272v-.45h1.347v6.322h-.77a.576.576 0 01-.576-.575v-.049a2.626 2.626 0 11-.001-4.773v-.475zm.001 2.385a1.299 1.299 0 10-2.597 0 1.299 1.299 0 002.597 0z"/>
                      <path d="M16.453 16.144h-.77a.576.576 0 01-.577-.575V9.822h1.347v6.322z"/>
                      <path d="M7.823 10.272c1.453 0 2.632 1.18 2.632 2.637a2.634 2.634 0 01-5.263 0c0-1.457 1.179-2.637 2.631-2.637zm0 3.969a1.332 1.332 0 100-2.665 1.332 1.332 0 000 2.665z"/>
                      <path d="M21.1 12.909c0 1.456-1.18 2.637-2.632 2.637a2.634 2.634 0 112.632-2.637zm-3.96 0a1.332 1.332 0 102.664 0 1.332 1.332 0 00-2.664 0z"/>
                    </svg>
                  )}
                </Link>
              ))}
            </div>

            {/* App Download */}
            <div className="pt-4">
              <h3 className="font-semibold text-sm text-foreground mb-3">Tải ứng dụng trên điện thoại</h3>
              <div className="flex gap-2">
                {/* QR Code placeholder */}
                <div className="w-20 h-20 bg-muted rounded flex items-center justify-center">
                  <div className="text-[8px] text-muted-foreground text-center">
                    QR Code<br/>App
                  </div>
                </div>
                <div className="flex flex-col gap-2 justify-center">
                  {/* App Store */}
                  <Link
                    href="https://apps.apple.com/vn/app/techhub"
                    target="_blank"
                    rel="nofollow noreferrer"
                    className="hover:opacity-90 transition-opacity"
                    aria-label="Download on App Store"
                  >
                    <div className="w-[100px] h-[30px] bg-black rounded flex items-center justify-center gap-1 px-2">
                      <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                      </svg>
                      <div className="text-white">
                        <div className="text-[6px] leading-tight">Download on the</div>
                        <div className="text-[10px] font-semibold leading-tight">App Store</div>
                      </div>
                    </div>
                  </Link>
                  {/* Google Play */}
                  <Link
                    href="https://play.google.com/store/apps/details?id=vn.techhub.app"
                    target="_blank"
                    rel="nofollow noreferrer"
                    className="hover:opacity-90 transition-opacity"
                    aria-label="Get it on Google Play"
                  >
                    <div className="w-[100px] h-[30px] bg-black rounded flex items-center justify-center gap-1 px-2">
                      <svg className="w-4 h-4" viewBox="0 0 24 24">
                        <path fill="#EA4335" d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 01-.61-.92V2.734a1 1 0 01.609-.92z"/>
                        <path fill="#FBBC04" d="M16.247 9.545l-2.455 2.455 2.455 2.455 3.753-2.455-3.753-2.455z"/>
                        <path fill="#4285F4" d="M3.609 1.814L13.792 12l2.455-2.455L4.428.729a1.003 1.003 0 00-.82.085z"/>
                        <path fill="#34A853" d="M3.609 22.186a1 1 0 00.82.085l11.818-6.816-2.455-2.455-10.183 9.186z"/>
                      </svg>
                      <div className="text-white">
                        <div className="text-[6px] leading-tight">GET IT ON</div>
                        <div className="text-[10px] font-semibold leading-tight">Google Play</div>
                      </div>
                    </div>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Separator */}
      <div className="border-t" />

      {/* Company Address Section */}
      <div className="container mx-auto px-4 py-6">
        <div className="flex items-start gap-3">
          <MapPin className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">Công ty TNHH TechHub Việt Nam</p>
            <p className="text-xs text-muted-foreground">
              Tầng 10, Tòa nhà Techcombank, 191B Bà Triệu, Phường Lê Đại Hành, Quận Hai Bà Trưng, Hà Nội, Việt Nam
            </p>
            <p className="text-xs text-muted-foreground">
              Giấy chứng nhận đăng ký doanh nghiệp số 0123456789 do Sở Kế Hoạch và Đầu Tư Thành phố Hà Nội cấp lần đầu vào ngày 01/01/2020.
            </p>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Phone className="h-3 w-3" />
              Hotline: <a href="tel:19006868" className="hover:text-primary font-medium">1900 6868</a>
            </p>
          </div>
        </div>
      </div>

      {/* Separator */}
      <div className="border-t" />

      {/* Copyright Section */}
      <div className="container mx-auto px-4 py-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <p>&copy; {currentYear} TechHub. Bảo lưu mọi quyền.</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-primary transition-colors">
              Chính sách bảo mật
            </Link>
            <Link href="/terms" className="hover:text-primary transition-colors">
              Điều khoản sử dụng
            </Link>
            <Link
              href="/admin/login"
              className="text-muted-foreground/50 hover:text-muted-foreground transition-colors"
              aria-label="Trang quản trị (chỉ dành cho quản trị viên)"
            >
              Quản trị
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
