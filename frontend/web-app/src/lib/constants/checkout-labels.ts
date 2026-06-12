/**
 * Vietnamese Checkout Labels (without diacritics for compatibility)
 *
 * All checkout text is in Vietnamese to provide a consistent experience
 * for the target market (Vietnam). Diacritics are omitted for broader
 * compatibility with different fonts and systems.
 */

export const CHECKOUT_LABELS = {
  // Page titles
  pageTitle: 'Thanh toan',
  checkout: 'Thanh toan',

  // Progress steps
  steps: {
    address: {
      number: 1,
      label: 'Dia chi',
      description: 'Thong tin giao hang',
      activeLabel: 'Buoc 1/2: Dia chi',
    },
    payment: {
      number: 2,
      label: 'Thanh toan',
      description: 'Phuong thuc thanh toan',
      activeLabel: 'Buoc 2/2: Thanh toan',
    },
  },

  // Checkout mode selection
  modeSelection: {
    title: 'Ban muon thanh toan nhu the nao?',
    subtitle: 'Dang nhap de trai nghiem nhanh hon hoac tiep tuc voi khach',
    signIn: 'Dang nhap',
    signInDescription: 'Truy cap dia chi da luu va lich su don hang',
    createAccount: 'Tao tai khoan',
    createAccountDescription: 'Luu thong tin cho lan mua tiep theo',
    or: 'Hoac',
  },

  // Address form
  address: {
    shippingTitle: 'Dia chi giao hang',
    shippingSubtitle: 'Chon dia chi giao hang hoac them dia chi moi',
    billingTitle: 'Dia chi thanh toan',
    billingSubtitle: 'Nhap thong tin thanh toan',
    sameAsBilling: 'Dia chi thanh toan giong dia chi giao hang',

    // Field labels
    fullName: 'Ho va ten',
    fullNamePlaceholder: 'Nguyen Van A',
    phone: 'So dien thoai',
    phonePlaceholder: '+84 912 345 678',
    addressLine1: 'Dia chi',
    addressLine1Placeholder: '123 Duong ABC',
    addressLine2: 'Dia chi dong 2',
    addressLine2Placeholder: 'Cang ho, tang lau, v.v.',
    addAddressLine2: 'Them can ho, tang lau, v.v.',
    city: 'Tinh/Thanh pho',
    cityPlaceholder: 'Ho Chi Minh',
    district: 'Quan/Huyen',
    districtPlaceholder: 'Quan 1',
    postalCode: 'Ma buu chinh',
    postalCodePlaceholder: '70000',
    country: 'Quoc gia',
    countryPlaceholder: 'Viet Nam',
  },

  // Payment method
  payment: {
    title: 'Phuong thuc thanh toan',
    subtitle: 'Chon phuong thuc thanh toan',
    methods: {
      vnpay: {
        name: 'VNPay',
        description: 'Thanh toan qua VNPay - ATM, Visa, MasterCard, JCB',
      },
      bankTransfer: {
        name: 'Chuyen khoan',
        description: 'Chuyen khoan ngan hang truc tiep',
      },
      cod: {
        name: 'Tra tien mat',
        description: 'Thanh toan khi nhan hang (COD)',
      },
    },
  },

  // Order notes
  notes: {
    title: 'Ghi chu don hang',
    titleWithOptional: 'Ghi chu don hang (Khong bat buoc)',
    placeholder: 'Yeu cau dac biet cho don hang cua ban...',
  },

  // Order summary
  summary: {
    title: 'Tom tat don hang',
    subtotal: 'Tam tinh',
    discount: 'Giam gia',
    tax: 'Thue',
    total: 'Tong cong',
    quantity: 'So luong',
    moreItems: (count: number) => `+${count} san pham khac`,

    // Coupon
    couponPrompt: 'Ban co ma giam gia?',
    couponLabel: 'Ma giam gia',
    couponApply: 'Ap dung',
    couponRemove: 'Xoa',
  },

  // Actions
  actions: {
    placeOrder: 'Dat hang',
    processing: 'Dang xu ly...',
    backToOptions: 'Quay lai lua chon',
    redirectingToPayment: 'Dang chuyen den cong thanh toan...',
  },

  // Form validation
  validation: {
    required: 'Bat buoc',
    optional: 'Khong bat buoc',

    // Error messages
    errors: {
      fullNameRequired: 'Vui long nhap ho va ten',
      fullNameTooLong: 'Ho va ten khong duoc qua 100 ky tu',
      phoneRequired: 'Vui long nhap so dien thoai',
      phoneInvalid: 'So dien thoai khong hop le. Vi du: 0912345678 hoac +84912345678',
      emailRequired: 'Vui long nhap dia chi email',
      emailInvalid: 'Dia chi email khong hop le',
      addressRequired: 'Vui long nhap dia chi',
      addressTooLong: 'Dia chi khong duoc qua 200 ky tu',
      cityRequired: 'Vui long chon tinh/thanh pho',
      postalCodeRequired: 'Vui long nhap ma buu chinh',
      countryRequired: 'Vui long chon quoc gia',
      paymentRequired: 'Vui long chon phuong thuc thanh toan',
    },

    // Helpful hints
    hints: {
      phone: 'So dien thoai Viet Nam (vi du: 0912345678)',
      postalCode: 'Ma buu chinh 5 chu so',
    },
  },

  // Security & trust
  trust: {
    sslEncryption: 'Ma hoa 256-bit SSL',
    securePayment: 'Thanh toan an toan',
    acceptedPayments: 'Chap nhan thanh toan',
    moneyBackGuarantee: 'Dam bao hoan tien',
    moneyBackDescription: 'Hoan tien 100% trong 30 ngay neu khong hai long',
  },

  // Policy links
  policies: {
    termsPrefix: 'Dat hang, ban dong y voi',
    termsOfService: 'Dieu khoan dich vu',
    and: 'va',
    privacyPolicy: 'Chinh sach bao mat',
    returnPolicy: 'Chinh sach doi tra',
  },

  // Customer support
  support: {
    title: 'Ho tro khach hang',
    subtitle: 'Chung toi san sang ho tro ban',
    hotline: 'Hotline',
    email: 'Email',
    workingHours: 'Gio lam viec: 8:00 - 22:00 (T2 - CN)',
  },

  // Success messages
  success: {
    orderPlaced: 'Dat hang thanh cong!',
    redirecting: 'Dang chuyen huong...',
  },

  // Error messages
  errors: {
    sessionExpired: 'Phien dang nhap het han. Vui long dang nhap lai.',
    orderFailed: 'Khong the dat hang. Vui long thu lai.',
    paymentFailed: 'Khong the khoi tao thanh toan',
  },
} as const;

// Type for checkout labels
export type CheckoutLabels = typeof CHECKOUT_LABELS;

// Helper to get step label by step number
export function getStepLabel(step: number): string {
  switch (step) {
    case 1:
      return CHECKOUT_LABELS.steps.address.label;
    case 2:
      return CHECKOUT_LABELS.steps.payment.label;
    default:
      return '';
  }
}

// Helper to get active step indicator text
export function getActiveStepText(step: number, totalSteps: number = 2): string {
  const stepName = getStepLabel(step);
  return `Buoc ${step}/${totalSteps}: ${stepName}`;
}
