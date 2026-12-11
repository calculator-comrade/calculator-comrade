import { useEffect, useId, useRef, useState } from "react";
import type { CalculatorAppActions } from "../../platforms/calculatorAppActions.ts";
import type { CalculatorAppSettings } from "./calculatorAppSettings.ts";

interface SettingsDialogProps {
    settings: CalculatorAppSettings;
    vibrationAvailable: boolean;
    appVersion: string;
    coreVersion: string;
    appActions: CalculatorAppActions;
    onSoundEnabledChange: (enabled: boolean) => void;
    onVibrationEnabledChange: (enabled: boolean) => void;
    onClose: () => void;
}

export function SettingsDialog({
    settings,
    vibrationAvailable,
    appVersion,
    coreVersion,
    appActions,
    onSoundEnabledChange,
    onVibrationEnabledChange,
    onClose,
}: SettingsDialogProps) {
    const dialogRef = useRef<HTMLElement | null>(null);
    const contentRef = useRef<HTMLDivElement | null>(null);
    const scrollbarTrackRef = useRef<HTMLDivElement | null>(null);
    const [scrollbarState, setScrollbarState] = useState({
        visible: false,
        thumbHeight: 0,
        thumbTop: 0,
    });

    const [dialogFontSize, setDialogFontSize] = useState<string | undefined>(undefined);

    useEffect(() => {
        const dialog = dialogRef.current;

        if (!dialog) {
            return undefined;
        }

        const updateDialogFontSize = () => {
            const width = dialog.getBoundingClientRect().width;

            const minFontSize = 4;      // 0.25rem при root 16px
            const maxFontSize = 18.4;   // 1.15rem при root 16px
            const preferredFontSize = width / 28;

            const nextFontSize = Math.min(
                maxFontSize,
                Math.max(minFontSize, preferredFontSize),
            );

            setDialogFontSize(`${nextFontSize}px`);
        };

        updateDialogFontSize();

        const resizeObserver = new ResizeObserver(updateDialogFontSize);
        resizeObserver.observe(dialog);

        window.addEventListener("resize", updateDialogFontSize);

        return () => {
            window.removeEventListener("resize", updateDialogFontSize);
            resizeObserver.disconnect();
        };
    }, []);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== "Escape") {
                return;
            }

            event.preventDefault();
            onClose();
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [onClose]);

    useEffect(() => {
        const content = contentRef.current;

        if (!content) {
            return undefined;
        }

        const updateScrollbar = () => {
            const content = contentRef.current;
            const track = scrollbarTrackRef.current;

            if (!content) {
                return;
            }

            const { clientHeight, scrollHeight, scrollTop } = content;
            const maxScrollTop = scrollHeight - clientHeight;

            if (maxScrollTop <= 1 || !track) {
                setScrollbarState({
                    visible: false,
                    thumbHeight: 0,
                    thumbTop: 0,
                });
                return;
            }

            const trackHeight = track.clientHeight;

            const fontSize = Number.parseFloat(window.getComputedStyle(content).fontSize);
            const minThumbHeight = Number.isFinite(fontSize) ? fontSize * 1.75 : 28;

            const thumbHeight = Math.max(
                minThumbHeight,
                (clientHeight / scrollHeight) * trackHeight,
            );

            const maxThumbTop = trackHeight - thumbHeight;

            const thumbTop =
                maxScrollTop > 0
                    ? (scrollTop / maxScrollTop) * maxThumbTop
                    : 0;

            setScrollbarState({
                visible: true,
                thumbHeight,
                thumbTop,
            });
        };
        updateScrollbar();

        const resizeObserver = new ResizeObserver(updateScrollbar);
        resizeObserver.observe(content);

        content.addEventListener("scroll", updateScrollbar, { passive: true });
        window.addEventListener("resize", updateScrollbar);

        return () => {
            content.removeEventListener("scroll", updateScrollbar);
            window.removeEventListener("resize", updateScrollbar);
            resizeObserver.disconnect();
        };
    }, [vibrationAvailable]);

    const runWithTapFeedback = (action: () => void) => {
        appActions.playAppButtonTapSound();
        appActions.vibrateAppButtonTap();
        action();
    };

    const runDeferredWithTapFeedback = (action: () => void) => {
        runWithTapFeedback(() => {
            window.setTimeout(action, 0);
        });
    };

    return (
        <div className="settings-dialog-backdrop" role="presentation">
            <section
                ref={dialogRef}
                className="settings-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="settings-dialog-title"
                style={{
                    fontSize: dialogFontSize,
                }}
            >
                <header className="settings-dialog__header">
                    <button
                        className="settings-dialog__back-button"
                        type="button"
                        aria-label="Close settings"
                        onClick={() => runWithTapFeedback(onClose)}
                    >
                        <SettingsBackIcon />
                    </button>
                    <h1 id="settings-dialog-title" className="settings-dialog__title">
                        SETTINGS
                    </h1>
                </header>

                <div ref={contentRef} className="settings-dialog__content">
                    <div className="settings-group" aria-label="Feedback settings">
                        <SettingSwitch
                            title="Sound"
                            enabledWarning="Bluetooth may delay sound"
                            checked={settings.soundEnabled}
                            onChange={(enabled) =>
                                runWithTapFeedback(() => onSoundEnabledChange(enabled))
                            }
                        />

                        <div hidden={!vibrationAvailable}>
                            <SettingSwitch
                                title="Vibration"
                                checked={settings.vibrationEnabled}
                                onChange={(enabled) =>
                                    runWithTapFeedback(() => onVibrationEnabledChange(enabled))
                                }
                            />
                        </div>
                    </div>

                    <div className="settings-group" aria-label="Documents">
                        <SettingLink
                            title="License"
                            onClick={() => runDeferredWithTapFeedback(appActions.openLicense)}
                        />
                        <SettingLink
                            title="Privacy Policy"
                            onClick={() => runDeferredWithTapFeedback(appActions.openPrivacyPolicy)}
                        />
                        <SettingLink
                            title="Terms of Use"
                            onClick={() => runDeferredWithTapFeedback(appActions.openTermsOfUse)}
                        />
                    </div>

                    <div className="settings-group" aria-label="Version information">
                        <SettingValue title="Core version" value={coreVersion} />
                        <SettingValue title="App version" value={appVersion} />
                    </div>
                </div>

                <div
                    ref={scrollbarTrackRef}
                    className={[
                        "settings-dialog__scrollbar",
                        scrollbarState.visible ? "settings-dialog__scrollbar--visible" : "",
                    ].join(" ")}
                    aria-hidden="true"
                >
                    <div
                        className="settings-dialog__scrollbar-thumb"
                        style={{
                            height: `${scrollbarState.thumbHeight}px`,
                            transform: `translateY(${scrollbarState.thumbTop}px)`,
                        }}
                    />
                </div>
            </section>
        </div>
    );
}

function SettingsBackIcon() {
    return (
        <svg
            className="settings-dialog__back-icon"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
        </svg>
    );
}

function SettingsChevronRightIcon() {
    return (
        <svg
            className="settings-dialog__chevron-right-icon"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="m16 18 6-6-6-6" />
        </svg>
    );
}

interface SettingSwitchProps {
    title: string;
    enabledWarning?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}

function SettingSwitch({ title, enabledWarning, checked, onChange }: SettingSwitchProps) {
    const warningId = useId();

    return (
        <label className="settings-row settings-row--switch">
            <span
                className="settings-row__text"
                data-warning-visible={enabledWarning ? checked : undefined}
            >
                <span className="settings-row__title">{title}</span>
                {enabledWarning && (
                    <span
                        id={warningId}
                        className="settings-row__description settings-row__description--warning"
                        aria-hidden={!checked}
                    >
                        {enabledWarning}
                    </span>
                )}
            </span>

            <span className="settings-switch-control">
                <input
                    className="settings-switch"
                    type="checkbox"
                    aria-label={title}
                    aria-describedby={checked && enabledWarning ? warningId : undefined}
                    checked={checked}
                    onChange={(event) => onChange(event.target.checked)}
                />

                <SettingsToggleIcon checked={checked} />
            </span>
        </label>
    );
}

interface SettingsToggleIconProps {
    checked: boolean;
}

function SettingsToggleIcon({ checked }: SettingsToggleIconProps) {
    if (checked) {
        return (
            <svg
                className="settings-switch-icon"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <rect
                    // className="settings-switch-icon__knob"
                    width="20"
                    height="14"
                    x="2"
                    y="5"
                    rx="7"
                />
                <circle
                    className="settings-switch-icon__knob"
                    cx="15"
                    cy="12"
                    r="4"
                    // fill="red"
                    stroke="none"
                />
            </svg>
        );
    }

    return (
        <svg
            className="settings-switch-icon"
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="9" cy="12" r="3" />
            <rect width="20" height="14" x="2" y="5" rx="7" />
        </svg>
    );
}

interface SettingLinkProps {
    title: string;
    onClick: () => void;
}

function SettingLink({ title, onClick }: SettingLinkProps) {
    return (
        <button className="settings-row settings-row--link" type="button" onClick={onClick}>
            <span className="settings-row__title">{title}</span>
            <SettingsChevronRightIcon />
        </button>
    );
}

interface SettingValueProps {
    title: string;
    value: string;
}

function SettingValue({ title, value }: SettingValueProps) {
    return (
        <div className="settings-row settings-row--value">
            <span className="settings-row__title">{title}</span>
            <span className="settings-row__value">{value}</span>
        </div>
    );
}
