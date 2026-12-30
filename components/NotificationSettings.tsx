import { useEffect, useState } from 'react';
import { Language, translations } from '../translations';

const API_URL = import.meta.env.VITE_API_URL || (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:8787'
    : 'https://tumbi-backend.bekalu77.workers.dev');

const getPromptResponseKey = (userId?: string) => `tumbi:notification-prompt-responded:${userId || 'device'}`;

const hasAnsweredBrowserPermission = (permission: NotificationPermission): boolean => permission === 'granted' || permission === 'denied';

type NotificationPreferences = {
    notifyMessages: boolean;
    dailyListingReminder: boolean;
};

const decodeApplicationServerKey = (key: string): ArrayBuffer => {
    const padding = '='.repeat((4 - key.length % 4) % 4);
    const base64 = (key + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = window.atob(base64);
    const bytes = new Uint8Array(new ArrayBuffer(raw.length));
    for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
    return bytes.buffer;
};

const getResponseMessage = async (response: Response, fallback: string): Promise<string> => {
    const data = await response.json().catch(() => null) as { message?: string } | null;
    return data?.message || fallback;
};

export default function NotificationSettings({ language, promptOnMissing = false, userId }: { language: Language; promptOnMissing?: boolean; userId?: string }) {
    const t = translations[language];
    const [preferences, setPreferences] = useState<NotificationPreferences>({
        notifyMessages: false,
        dailyListingReminder: false
    });
    const [subscription, setSubscription] = useState<PushSubscription | null>(null);
    const [permission, setPermission] = useState<NotificationPermission>('default');
    const [isSupported, setIsSupported] = useState(true);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isPromptDismissed, setIsPromptDismissed] = useState(() => {
        if (!promptOnMissing) return false;
        try {
            return localStorage.getItem(getPromptResponseKey(userId)) === 'true';
        } catch (storageError) {
            console.error('Failed to read notification prompt response:', storageError);
            return false;
        }
    });
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;
        const loadPreferences = async () => {
            if (!('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') {
                setIsSupported(false);
                setIsLoading(false);
                return;
            }

            setPermission(Notification.permission);
            try {
                const registration = await navigator.serviceWorker.ready;
                const currentSubscription = await registration.pushManager.getSubscription();
                if (!isMounted) return;
                setSubscription(currentSubscription);

                if (currentSubscription) {
                    const token = localStorage.getItem('token');
                    const response = await fetch(`${API_URL}/api/notifications/preferences?endpoint=${encodeURIComponent(currentSubscription.endpoint)}`, {
                        headers: { 'x-access-token': token || '' },
                        cache: 'no-store'
                    });
                    if (!response.ok) throw new Error(await getResponseMessage(response, t.notificationSettingsError));
                    const data = await response.json() as NotificationPreferences;
                    if (isMounted) setPreferences(data);
                }
            } catch (loadError) {
                console.error('Failed to load notification preferences:', loadError);
                if (isMounted) setError(loadError instanceof Error ? loadError.message : t.notificationSettingsError);
            } finally {
                if (isMounted) setIsLoading(false);
            }
        };

        void loadPreferences();
        return () => { isMounted = false; };
    }, [t.notificationSettingsError]);

    const savePreferences = async (nextPreferences: NotificationPreferences) => {
        setIsSaving(true);
        setError('');

        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error(t.sessionExpired);

            if ((nextPreferences.notifyMessages || nextPreferences.dailyListingReminder) && Notification.permission !== 'granted') {
                const result = await Notification.requestPermission();
                setPermission(result);
                if (result !== 'granted') throw new Error(result === 'denied' ? t.notificationsPermissionBlocked : t.notificationsPermissionRequired);
            }

            let currentSubscription = subscription;
            if (nextPreferences.notifyMessages || nextPreferences.dailyListingReminder) {
                const registration = await navigator.serviceWorker.ready;
                currentSubscription = await registration.pushManager.getSubscription();
                if (!currentSubscription) {
                    const keyResponse = await fetch(`${API_URL}/api/notifications/vapid-public-key`, { cache: 'no-store' });
                    if (!keyResponse.ok) throw new Error(await getResponseMessage(keyResponse, t.notificationSettingsError));
                    const { publicKey } = await keyResponse.json() as { publicKey: string };
                    currentSubscription = await registration.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: decodeApplicationServerKey(publicKey)
                    });
                }

                const response = await fetch(`${API_URL}/api/notifications/subscriptions`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'x-access-token': token },
                    body: JSON.stringify({
                        subscription: currentSubscription.toJSON(),
                        ...nextPreferences,
                        language
                    })
                });
                if (!response.ok) throw new Error(await getResponseMessage(response, t.notificationSettingsError));
                setSubscription(currentSubscription);
            } else if (currentSubscription) {
                const response = await fetch(`${API_URL}/api/notifications/subscriptions`, {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json', 'x-access-token': token },
                    body: JSON.stringify({ endpoint: currentSubscription.endpoint })
                });
                if (!response.ok) throw new Error(await getResponseMessage(response, t.notificationSettingsError));
                await currentSubscription.unsubscribe();
                setSubscription(null);
            }

            setPreferences(nextPreferences);
        } catch (updateError) {
            console.error('Failed to update notification preferences:', updateError);
            setError(updateError instanceof Error ? updateError.message : t.notificationSettingsError);
        } finally {
            setIsSaving(false);
        }
    };

    const updatePreference = (key: keyof NotificationPreferences, enabled: boolean) => {
        void savePreferences({ ...preferences, [key]: enabled });
    };

    const rememberPromptResponse = () => {
        setIsPromptDismissed(true);
        try {
            localStorage.setItem(getPromptResponseKey(userId), 'true');
        } catch (storageError) {
            console.error('Failed to remember notification prompt response:', storageError);
        }
    };

    if (promptOnMissing) {
        const shouldPrompt = !isLoading
            && isSupported
            && !isPromptDismissed
            && !hasAnsweredBrowserPermission(permission)
            && (!preferences.notifyMessages || !preferences.dailyListingReminder);

        if (!shouldPrompt) return null;

        return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" role="presentation">
                <section
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="push-opt-in-title"
                    className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-dark-card"
                >
                    <h2 id="push-opt-in-title" className="text-xl font-bold text-gray-900 dark:text-dark-text">{t.pushOptInTitle}</h2>
                    <p className="mt-2 text-sm text-gray-600 dark:text-dark-subtext">{t.pushOptInDescription}</p>
                    {permission === 'denied' && (
                        <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">{t.notificationsPermissionBlocked}</p>
                    )}
                    {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
                    <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            onClick={rememberPromptResponse}
                            disabled={isSaving}
                            className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-dark-border dark:text-dark-text dark:hover:bg-dark-bg"
                        >
                            {t.notNow}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                rememberPromptResponse();
                                void savePreferences({ notifyMessages: true, dailyListingReminder: true });
                            }}
                            disabled={isSaving || permission === 'denied'}
                            className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                        >
                            {isSaving ? t.savingNotifications : t.enableBothNotifications}
                        </button>
                    </div>
                </section>
            </div>
        );
    }

    return (
        <section className="max-w-2xl space-y-5">
            <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-dark-text">{t.notificationSettingsTitle}</h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-dark-subtext">{t.notificationSettingsDescription}</p>
            </div>

            {!isSupported ? (
                <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">{t.notificationsUnsupported}</p>
            ) : (
                <div className="divide-y rounded-xl border border-gray-100 bg-white dark:divide-dark-border dark:border-dark-border dark:bg-dark-bg">
                    <label className="flex cursor-pointer items-center justify-between gap-4 p-4">
                        <span>
                            <span className="block font-semibold text-gray-900 dark:text-dark-text">{t.newMessageNotifications}</span>
                            <span className="mt-1 block text-sm text-gray-500 dark:text-dark-subtext">{t.newMessageNotificationsDescription}</span>
                        </span>
                        <input
                            type="checkbox"
                            className="h-5 w-5 accent-orange-600"
                            checked={preferences.notifyMessages}
                            disabled={isLoading || isSaving || (permission === 'denied' && !preferences.notifyMessages)}
                            onChange={event => void updatePreference('notifyMessages', event.target.checked)}
                        />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between gap-4 p-4">
                        <span>
                            <span className="block font-semibold text-gray-900 dark:text-dark-text">{t.dailyListingReminder}</span>
                            <span className="mt-1 block text-sm text-gray-500 dark:text-dark-subtext">{t.dailyListingReminderDescription}</span>
                        </span>
                        <input
                            type="checkbox"
                            className="h-5 w-5 accent-orange-600"
                            checked={preferences.dailyListingReminder}
                            disabled={isLoading || isSaving || (permission === 'denied' && !preferences.dailyListingReminder)}
                            onChange={event => void updatePreference('dailyListingReminder', event.target.checked)}
                        />
                    </label>
                </div>
            )}

            {isLoading && <p className="text-sm text-gray-500">{t.loading}</p>}
            {isSupported && permission === 'denied' && <p className="text-sm text-amber-700 dark:text-amber-300">{t.notificationsPermissionBlocked}</p>}
            {isSupported && permission === 'default' && !isLoading && <p className="text-sm text-gray-500 dark:text-dark-subtext">{t.notificationsPermissionRequired}</p>}
            {preferences.dailyListingReminder && <p className="text-sm text-gray-500 dark:text-dark-subtext">{t.dailyListingReminderTime}</p>}
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            {isSaving && <p className="text-sm text-gray-500">{t.savingNotifications}</p>}
        </section>
    );
}
