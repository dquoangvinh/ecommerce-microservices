import { i18nBuilder } from "@keycloakify/login-ui/i18n";
import type { ThemeName } from "../kc.gen";

/** @see: https://docs.keycloakify.dev/features/i18n */
const { I18nProvider, useI18n } = i18nBuilder
    .withThemeName<ThemeName>()
    .withCustomTranslations({
        en: {
            welcomeMessage:
                "Welcome to TechHub - Your one-stop shop for tech products.",
            loginAccountTitle: "Login to your account",
            registerTitle: "Register a new account",
            email: "Email",
            noAccount: "Don't have an account?",
            doRegister: "Sign up",
            "organization.selectTitle": "Choose Your Organization",
            "organization.pickPlaceholder": "Pick an organization to continue",
            "identity-provider-login-last-used": "Last used"
        },
        vi: {
            welcomeMessage:
                "Chào mừng đến với TechHub - Nền tảng mua sắm sản phẩm công nghệ.",
            loginAccountTitle: "Đăng nhập vào tài khoản của bạn",
            registerTitle: "Đăng ký tài khoản mới",
            email: "Email",
            noAccount: "Chưa có tài khoản?",
            doRegister: "Đăng ký",
            "organization.selectTitle": "Chọn tổ chức của bạn",
            "organization.pickPlaceholder": "Chọn một tổ chức để tiếp tục",
            "identity-provider-login-last-used": "Sử dụng gần đây"
        }
    })
    .build();

export { I18nProvider, useI18n };
