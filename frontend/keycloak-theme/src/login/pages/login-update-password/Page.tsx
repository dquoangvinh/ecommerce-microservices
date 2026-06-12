import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { LogoutOtherSessions } from "@/login/components/LogoutOtherSessions";
import { PasswordVisibilityButton } from "@/login/components/PasswordVisibilityButton";
import { useI18n } from "@/login/i18n";
import { useKcContext } from "@/login/KcContext";
import { kcSanitize } from "keycloakify/lib/kcSanitize";
import { assert } from "tsafe/assert";
import { Template } from "../../components/Template";

const STRENGTH_COLORS = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-lime-500', 'bg-green-500'];
const STRENGTH_LABELS = ['Rất yếu', 'Yếu', 'Trung bình', 'Tốt', 'Mạnh'];

function calcStrength(value: string): number {
    if (!value) return 0;
    let score = 0;
    if (value.length >= 8) score++;
    if (value.length >= 12) score++;
    if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
    if (/[0-9]/.test(value)) score++;
    if (/[^A-Za-z0-9]/.test(value)) score++;
    if (/123|abc|qwerty|password/i.test(value)) score = Math.max(0, score - 1);
    return Math.min(4, score);
}

export function Page() {
    const { kcContext } = useKcContext();
    assert(kcContext.pageId === "login-update-password.ftl");

    const { msg, msgStr } = useI18n();
    const { url, messagesPerField, isAppInitiatedAction } = kcContext;

    const [password, setPassword] = useState('');
    const confirmRef = useRef<HTMLInputElement>(null);
    const strength = calcStrength(password);

    // Sync password-new → hidden password-confirm
    useEffect(() => {
        if (confirmRef.current) {
            confirmRef.current.value = password;
        }
    }, [password]);

    return (
        <Template
            displayMessage={!messagesPerField.existsError("password", "password-confirm")}
            headerNode={msg("updatePasswordTitle")}
        >
            <form
                id="kc-passwd-update-form"
                className="space-y-6"
                action={url.loginAction}
                method="post"
            >
                <Field>
                    <FieldLabel htmlFor="password-new">{msg("passwordNew")}</FieldLabel>
                    <InputGroup>
                        <InputGroupInput
                            type="password"
                            id="password-new"
                            name="password-new"
                            autoFocus
                            autoComplete="new-password"
                            aria-invalid={messagesPerField.existsError("password")}
                            aria-describedby="password-strength"
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
                        />
                        <InputGroupAddon align="inline-end">
                            <PasswordVisibilityButton passwordInputId="password-new" />
                        </InputGroupAddon>
                    </InputGroup>

                    {/* Password strength meter */}
                    {password && (
                        <div id="password-strength" className="space-y-1.5 mt-2">
                            <div className="flex gap-1">
                                {[0, 1, 2, 3, 4].map((level) => (
                                    <div
                                        key={level}
                                        className={`h-1.5 flex-1 rounded-full transition-colors ${level <= strength ? STRENGTH_COLORS[strength] : 'bg-muted'}`}
                                    />
                                ))}
                            </div>
                            <p className="text-xs text-muted-foreground" aria-live="polite">
                                Độ mạnh: <span className="font-medium">{STRENGTH_LABELS[strength]}</span>
                            </p>
                        </div>
                    )}

                    {messagesPerField.existsError("password") && (
                        <FieldError>
                            <span
                                id="input-error"
                                aria-live="polite"
                                dangerouslySetInnerHTML={{
                                    __html: kcSanitize(
                                        messagesPerField.getFirstError("password")
                                    )
                                }}
                            />
                        </FieldError>
                    )}
                </Field>

                {/* Hidden confirm field — synced with password-new via useEffect */}
                <input
                    type="hidden"
                    id="password-confirm"
                    name="password-confirm"
                    ref={confirmRef}
                />

                {messagesPerField.existsError("password-confirm") && (
                    <FieldError>
                        <span
                            aria-live="polite"
                            dangerouslySetInnerHTML={{
                                __html: kcSanitize(
                                    messagesPerField.getFirstError("password-confirm")
                                )
                            }}
                        />
                    </FieldError>
                )}

                <LogoutOtherSessions />

                <div className="space-y-3">
                    <Button className="w-full" type="submit">
                        {msgStr("doSubmit")}
                    </Button>
                    {isAppInitiatedAction && (
                        <Button
                            variant="outline"
                            className="w-full"
                            type="submit"
                            name="cancel-aia"
                            value="true"
                        >
                            {msg("doCancel")}
                        </Button>
                    )}
                </div>
            </form>
        </Template>
    );
}
