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
            "identity-provider-login-last-used": "Last used",
            firstName: "Full name",
            requiredFields: "Required fields",
            alreadyHaveAccount: "Already have an account?"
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
            "identity-provider-login-last-used": "Sử dụng gần đây",
            // Keycloak built-in keys — Vietnamese overrides
            usernameOrEmail: "Tên đăng nhập hoặc email",
            username: "Tên đăng nhập",
            password: "Mật khẩu",
            passwordConfirm: "Xác nhận mật khẩu",
            doLogIn: "Đăng nhập",
            doForgotPassword: "Quên mật khẩu?",
            doSubmit: "Gửi",
            doCancel: "Hủy",
            firstName: "Họ và tên",
            lastName: "Tên",
            backToLogin: "« Quay lại đăng nhập",
            emailForgotTitle: "Quên mật khẩu?",
            emailInstruction: "Nhập tên đăng nhập hoặc email, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu.",
            updatePasswordTitle: "Cập nhật mật khẩu",
            passwordNew: "Mật khẩu mới",
            logoutConfirmTitle: "Đăng xuất",
            logoutConfirmHeader: "Bạn có muốn đăng xuất không?",
            doLogout: "Đăng xuất",
            rememberMe: "Ghi nhớ đăng nhập",
            loginTotpTitle: "Xác thực hai yếu tố",
            loginTotpOneTime: "Mã xác thực",
            loginTotpStep1: "Cài đặt ứng dụng xác thực",
            termsTitle: "Điều khoản sử dụng",
            termsText: "Vui lòng đồng ý với điều khoản sử dụng.",
            doAccept: "Đồng ý",
            doDecline: "Từ chối",
            errorTitle: "Đã xảy ra lỗi",
            emailVerifyTitle: "Xác minh email",
            emailVerifyInstruction1: "Email đã được gửi đến {0}. Vui lòng kiểm tra hộp thư.",
            emailVerifyInstruction2: "Chưa nhận được email?",
            emailVerifyInstruction3: "Gửi lại email",
            // Error messages (server-side rendered)
            invalidUserMessage: "Sai tên đăng nhập hoặc mật khẩu.",
            invalidPasswordMessage: "Sai mật khẩu.",
            invalidUsernameMessage: "Sai tên đăng nhập.",
            invalidUsernameOrEmailMessage: "Sai tên đăng nhập hoặc email.",
            invalidEmailMessage: "Email không hợp lệ.",
            accountTemporarilyDisabledMessage: "Tài khoản tạm thời bị khóa. Vui lòng liên hệ quản trị viên hoặc thử lại sau.",
            accountDisabledMessage: "Tài khoản đã bị vô hiệu hóa, vui lòng liên hệ quản trị viên.",
            expiredCodeMessage: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
            expiredActionMessage: "Hành động đã hết hạn. Vui lòng tiếp tục đăng nhập.",
            missingFirstNameMessage: "Vui lòng nhập họ.",
            missingLastNameMessage: "Vui lòng nhập tên.",
            missingEmailMessage: "Vui lòng nhập email.",
            missingUsernameMessage: "Vui lòng nhập tên đăng nhập.",
            missingPasswordMessage: "Vui lòng nhập mật khẩu.",
            notMatchPasswordMessage: "Mật khẩu không khớp.",
            invalidPasswordExistingMessage: "Mật khẩu hiện tại không đúng.",
            invalidPasswordConfirmMessage: "Xác nhận mật khẩu không khớp.",
            invalidPasswordMinLengthMessage: "Mật khẩu phải có ít nhất {0} ký tự.",
            invalidPasswordMinDigitsMessage: "Mật khẩu phải chứa ít nhất {0} chữ số.",
            invalidPasswordMinUpperCaseCharsMessage: "Mật khẩu phải chứa ít nhất {0} chữ hoa.",
            invalidPasswordMinLowerCaseCharsMessage: "Mật khẩu phải chứa ít nhất {0} chữ thường.",
            invalidPasswordMinSpecialCharsMessage: "Mật khẩu phải chứa ít nhất {0} ký tự đặc biệt.",
            invalidPasswordNotUsernameMessage: "Mật khẩu không được trùng với tên đăng nhập.",
            invalidPasswordNotEmailMessage: "Mật khẩu không được trùng với email.",
            invalidPasswordHistoryMessage: "Mật khẩu đã được sử dụng trước đó.",
            usernameExistsMessage: "Tên đăng nhập đã tồn tại.",
            emailExistsMessage: "Email đã được sử dụng.",
            // Registration form
            requiredFields: "Trường bắt buộc",
            "error-invalid-value": "Giá trị không hợp lệ.",
            "error-invalid-length": "Độ dài không hợp lệ.",
            "error-user-attribute-required": "Vui lòng điền trường này.",
            "error-invalid-email": "Email không hợp lệ.",
            "error-email-in-use": "Email đã được sử dụng.",
            "error-username-in-use": "Tên đăng nhập đã tồn tại.",
            "error-person-name-prohibited-characters": "Tên chứa ký tự không hợp lệ.",
            alreadyHaveAccount: "Đã có tài khoản?",
            backToApplication: "« Quay lại ứng dụng",
            // Re-authentication (kc_action=UPDATE_PASSWORD)
            reauthenticate: "Vui lòng xác minh danh tính để tiếp tục",
            logoutOtherSessions: "Đăng xuất khỏi các thiết bị khác"
        }
    })
    .build();

export { I18nProvider, useI18n };
