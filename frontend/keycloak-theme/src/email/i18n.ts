import i18n from "i18next";
import type { GetMessages } from "keycloakify-emails";
import { initReactI18next } from "react-i18next";

import enTranslation from "./locales/en/translation.json";
import viTranslation from "./locales/vi/translation.json";

const resources = {
    en: {
        translation: enTranslation
    },
    vi: {
        translation: viTranslation
    }
};

i18n.use(initReactI18next) // passes i18n down to react-i18next
    .init({
        resources,
        lng: "en", // language to use, more information here: https://www.i18next.com/overview/configuration-options#languages-namespaces-resources
        // you can use the i18n.changeLanguage function to change the language manually: https://www.i18next.com/overview/api#changelanguage
        // if you're using a language detector, do not define the lng option

        interpolation: {
            escapeValue: false // react already safes from xss
        }
    });

export default i18n;

/**
 * we want to have this as function with a params, to give developers a
 * flexibility to initialize theirs own i18n solution here
 */
export const getMessages: GetMessages = props => {
    if (props.locale === "vi") {
        return {
            "requiredAction.CONFIGURE_TOTP": "Cấu hình OTP",
            "requiredAction.TERMS_AND_CONDITIONS": "Điều khoản và Điều kiện",
            "requiredAction.UPDATE_PASSWORD": "Cập nhật mật khẩu",
            "requiredAction.UPDATE_PROFILE": "Cập nhật hồ sơ",
            "requiredAction.VERIFY_EMAIL": "Xác nhận email",
            "requiredAction.CONFIGURE_RECOVERY_AUTHN_CODES": "Tạo mã khôi phục",

            "linkExpirationFormatter.timePeriodUnit.seconds":
                "{0,choice,0#giây|1#giây|1<giây}",
            "linkExpirationFormatter.timePeriodUnit.minutes":
                "{0,choice,0#phút|1#phút|1<phút}",
            "linkExpirationFormatter.timePeriodUnit.hours":
                "{0,choice,0#giờ|1#giờ|1<giờ}",
            "linkExpirationFormatter.timePeriodUnit.days":
                "{0,choice,0#ngày|1#ngày|1<ngày}"
        };
    } else {
        return {
            "requiredAction.CONFIGURE_TOTP": "Configure OTP",
            "requiredAction.TERMS_AND_CONDITIONS": "Terms and Conditions",
            "requiredAction.UPDATE_PASSWORD": "Update Password",
            "requiredAction.UPDATE_PROFILE": "Update Profile",
            "requiredAction.VERIFY_EMAIL": "Verify Email",
            "requiredAction.CONFIGURE_RECOVERY_AUTHN_CODES": "Generate Recovery Codes",

            "linkExpirationFormatter.timePeriodUnit.seconds":
                "{0,choice,0#seconds|1#second|1<seconds}",
            "linkExpirationFormatter.timePeriodUnit.minutes":
                "{0,choice,0#minutes|1#minute|1<minutes}",
            "linkExpirationFormatter.timePeriodUnit.hours":
                "{0,choice,0#hours|1#hour|1<hours}",
            "linkExpirationFormatter.timePeriodUnit.days":
                "{0,choice,0#days|1#day|1<days}"
        };
    }
};
