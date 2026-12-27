
import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import { Listing, Category, User, Message, ChatSession, CompanySummary } from '../types';
import { SearchIcon, MapPinIcon, PlusIcon, MinusIcon, ArrowLeftIcon, UserIcon, MessageCircleIcon, SaveIcon, CameraIcon, SettingsIcon, HelpCircleIcon, LogOutIcon, HammerIcon, PhoneIcon, XIcon, ChevronLeftIcon, ChevronRightIcon, SunIcon, MoonIcon, TrashIcon, BookmarkIcon, TumbiLogo, RefreshCwIcon, ShareIcon, EyeIcon, VerifiedIcon, BellIcon, NewspaperIcon } from './Icons';
import { getCategories, getSubCategories, getMeasurementUnits, getCities, getUnitDisplay, CATEGORIES_DATA, SUB_CATEGORIES_DATA } from '../constants';
import { translations, Language } from '../translations';
import { Share } from '@capacitor/share';
import { setPageSeo } from '../src/seo';
import NotificationSettings from './NotificationSettings';

const API_URL = import.meta.env.VITE_API_URL || "https://tumbi-backend.bekalu77.workers.dev";

// --- Number Formatter ---
export const formatViews = (count: number = 0) => {
    if (count >= 1000) {
        return (count / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    }
    return count.toString();
};

// --- Linkify Helper ---
export const LinkifiedText = ({ text, className = "" }: { text: string, className?: string }) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const phoneRegex = /(\+?251\s?\d{9}|0\d{9})/g;
    const parts = text.split(/((?:https?:\/\/[^\s]+)|(?:\+?251\s?\d{9}|0\d{9}))/g);

    return (
        <div className={className}>
            {parts.map((part, i) => {
                if (part.match(urlRegex)) {
                    return <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-tumbi-600 dark:text-tumbi-400 hover:underline break-all">{part}</a>;
                }
                if (part.match(phoneRegex)) {
                    const cleanPhone = part.replace(/\s/g, '');
                    return <a key={i} href={`tel:${cleanPhone}`} className="text-tumbi-600 dark:text-tumbi-400 hover:underline">{part}</a>;
                }
                return part;
            })}
        </div>
    );
};

// --- Avatar Component ---
export const Avatar = ({ src, name, size = "md" }: { src?: string, name: string, size?: "sm" | "md" | "lg" | "xl" }) => {
    const sizeClasses = {
        sm: "w-8 h-8 text-xs",
        md: "w-10 h-10 text-sm",
        lg: "w-16 h-16 text-xl",
        xl: "w-20 h-20 text-2xl"
    };

    if (src) {
        return (
            <div className={`${sizeClasses[size]} rounded-full overflow-hidden border-2 border-white dark:border-dark-border shadow-sm flex-shrink-0 bg-gray-50`}>
                <img src={src} alt={name} className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            </div>
        );
    }

    const initial = name ? name.charAt(0).toUpperCase() : '?';
    return (
        <div className={`${sizeClasses[size]} rounded-full bg-tumbi-100 dark:bg-tumbi-900/50 flex items-center justify-center font-bold text-tumbi-700 dark:text-tumbi-300 border-2 border-white dark:border-dark-border shadow-sm flex-shrink-0 uppercase`}>
            {initial}
        </div>
    );
};

// --- Upgrade / About Modals ---
const InfoModal = ({ title, onClose, children }: { title: string, onClose: () => void, children: React.ReactNode }) => (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
        <div className="bg-white dark:bg-dark-card w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl relative animate-in zoom-in-95 duration-200">
            <header className="bg-tumbi-500 p-4 flex justify-between items-center text-white">
                <h2 className="font-bold text-lg">{title}</h2>
                <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-full transition-colors"><XIcon className="w-6 h-6" /></button>
            </header>
            <div className="p-8">{children}</div>
        </div>
    </div>
);

// --- About / Help Content ---
export const AboutContent = ({ language }: { language: Language }) => {
    const t = translations[language];
    const PHONE = '0993550504';
    const TELEGRAM_GROUP = 'https://t.me/+7SxvEqsVjFM0Yjc8';
    const TELEGRAM_CHANNEL = 'https://t.me/tumbi_conmart';
    const WEBSITE = 'https://www.tumbi.com.et/';

    return (
        <div className="space-y-5">
            <p className="text-sm text-gray-700 dark:text-dark-subtext leading-relaxed">{t.aboutTagline}</p>
            <p className="text-sm text-gray-700 dark:text-dark-subtext leading-relaxed">{t.aboutCta}</p>
            <p className="text-sm font-bold text-tumbi-600 dark:text-tumbi-400">{t.aboutGrow}</p>

            <div className="border-t border-gray-100 dark:border-dark-border pt-5 space-y-3">
                <h3 className="font-bold text-xs uppercase text-gray-400 flex items-center gap-2"><HelpCircleIcon className="w-4 h-4" />{t.aboutHelp}</h3>
                <a href={`tel:${PHONE}`} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-dark-bg rounded-xl border border-gray-100 dark:border-dark-border hover:border-tumbi-300 transition-colors group">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-tumbi-100 dark:bg-tumbi-900/30 rounded-lg flex items-center justify-center text-tumbi-600 dark:text-tumbi-400 flex-shrink-0"><PhoneIcon className="w-5 h-5" /></div>
                        <div>
                            <p className="text-xs text-gray-400">{t.aboutCall}</p>
                            <p className="font-bold text-gray-900 dark:text-dark-text">{PHONE}</p>
                        </div>
                    </div>
                    <ChevronRightIcon className="w-5 h-5 text-gray-300 group-hover:text-tumbi-500 transition-colors" />
                </a>
                <a href={TELEGRAM_GROUP} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-4 bg-gray-50 dark:bg-dark-bg rounded-xl border border-gray-100 dark:border-dark-border hover:border-tumbi-300 transition-colors group">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-sky-100 dark:bg-sky-900/30 rounded-lg flex items-center justify-center text-sky-600 dark:text-sky-400 flex-shrink-0"><MessageCircleIcon className="w-5 h-5" /></div>
                        <div>
                            <p className="text-xs text-gray-400">{t.aboutTelegramGroup}</p>
                            <p className="font-bold text-gray-900 dark:text-dark-text text-sm">t.me/+7SxvEqsVjFM0Yjc8</p>
                        </div>
                    </div>
                    <ChevronRightIcon className="w-5 h-5 text-gray-300 group-hover:text-tumbi-500 transition-colors" />
                </a>
                <a href={TELEGRAM_CHANNEL} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-4 bg-gray-50 dark:bg-dark-bg rounded-xl border border-gray-100 dark:border-dark-border hover:border-tumbi-300 transition-colors group">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-sky-100 dark:bg-sky-900/30 rounded-lg flex items-center justify-center text-sky-600 dark:text-sky-400 flex-shrink-0"><MessageCircleIcon className="w-5 h-5" /></div>
                        <div>
                            <p className="text-xs text-gray-400">{t.aboutTelegramChannel}</p>
                            <p className="font-bold text-gray-900 dark:text-dark-text text-sm">t.me/tumbi_conmart</p>
                        </div>
                    </div>
                    <ChevronRightIcon className="w-5 h-5 text-gray-300 group-hover:text-tumbi-500 transition-colors" />
                </a>
                <a href={WEBSITE} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-4 bg-gray-50 dark:bg-dark-bg rounded-xl border border-gray-100 dark:border-dark-border hover:border-tumbi-300 transition-colors group">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-tumbi-100 dark:bg-tumbi-900/30 rounded-lg flex items-center justify-center text-tumbi-600 dark:text-tumbi-400 flex-shrink-0"><TumbiLogo className="w-5 h-5" color="currentColor" /></div>
                        <div>
                            <p className="text-xs text-gray-400">{t.aboutVisitWebsite}</p>
                            <p className="font-bold text-gray-900 dark:text-dark-text text-sm">tumbi.com.et</p>
                        </div>
                    </div>
                    <ChevronRightIcon className="w-5 h-5 text-gray-300 group-hover:text-tumbi-500 transition-colors" />
                </a>
            </div>
        </div>
    );
};

// --- About / Help Modal ---
export const AboutModal = ({ onClose, language }: { onClose: () => void, language: Language }) => {
    const t = translations[language];

    return (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-dark-card w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl relative animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
                <header className="bg-tumbi-500 p-4 flex justify-between items-center text-white flex-shrink-0">
                    <div className="flex items-center space-x-2">
                        <TumbiLogo className="w-7 h-7" color="white" />
                        <h2 className="font-bold text-lg">{t.aboutTitle}</h2>
                    </div>
                    <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-full transition-colors"><XIcon className="w-6 h-6" /></button>
                </header>
                <div className="p-6 overflow-y-auto">
                    <AboutContent language={language} />
                </div>
            </div>
        </div>
    );
};

// --- Maintenance / Landing View ---
export const MaintenanceView = ({ onRetry, language }: { onRetry: () => void, language: Language }) => {
    const t = translations[language];
    return (
        <div className="min-h-screen bg-white dark:bg-dark-bg flex flex-col animate-in fade-in duration-700">
            <header className="sticky top-0 z-30 bg-gray-900 dark:bg-dark-card shadow-md">
                <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
                    <div className="flex items-center space-x-2 text-white">
                        <TumbiLogo className="w-8 h-8" color="white" />
                        <h1 className="text-xl font-bold tracking-tight uppercase">{t.appName}</h1>
                    </div>
                </div>
            </header>

            <main className="flex-1 flex flex-col items-center justify-center p-6 relative overflow-hidden">
                <div className="absolute top-1/4 -left-20 w-64 h-64 bg-tumbi-500/10 rounded-full blur-3xl animate-pulse"></div>
                <div className="absolute bottom-1/4 -right-20 w-64 h-64 bg-tumbi-500/10 rounded-full blur-3xl animate-pulse delay-700"></div>

                <div className="max-w-md w-full text-center z-10">
                    <div className="mb-10 inline-flex items-center justify-center p-6 bg-tumbi-50 dark:bg-tumbi-900/20 rounded-[2.5rem] shadow-inner">
                        <HammerIcon className="w-16 h-16 text-tumbi-600 dark:text-tumbi-400" />
                    </div>
                    
                    <h2 className="text-4xl font-black text-gray-900 dark:text-dark-text mb-6 tracking-tight">Updating Our Systems</h2>
                    
                    <div className="space-y-4 mb-12">
                        <p className="text-lg text-gray-600 dark:text-dark-subtext font-medium leading-relaxed">
                            We're currently fine-tuning the Tumbi marketplace to bring you a better experience.
                        </p>
                        <p className="text-tumbi-600 dark:text-tumbi-400 font-bold text-sm uppercase tracking-widest">
                            Please check back shortly!
                        </p>
                    </div>
                    
                    <button 
                        onClick={onRetry}
                        className="w-full bg-tumbi-600 hover:bg-tumbi-700 text-white font-bold py-5 rounded-2xl transition-all active:scale-[0.97] flex items-center justify-center shadow-xl shadow-tumbi-200 dark:shadow-none group"
                    >
                        <RefreshCwIcon className="w-5 h-5 mr-3 group-active:animate-spin" /> 
                        Retry Connection
                    </button>
                </div>
            </main>
        </div>
    );
};

// Image optimization function
const resizeImage = (file: File, maxWidth: number, maxHeight: number, quality: number): Promise<File> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          if (width === 0 || height === 0) { resolve(file); return; }
          if (width > height) { if (width > maxWidth) { height *= maxWidth / width; width = maxWidth; } } 
          else { if (height > maxHeight) { width *= maxHeight / height; height = maxHeight; } }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => {
            if (blob && blob.size > 0) {
              const resizedFile = new File([blob], file.name, { type: 'image/jpeg', lastModified: Date.now() });
              resolve(resizedFile);
            } else { resolve(file); }
          }, 'image/jpeg', quality);
        } catch (error) { resolve(file); }
      };
      img.onerror = () => resolve(file);
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
};

// Helper to get labels from slugs
const getCategoryLabel = (mainSlug: string, subValue: string, lang: Language) => {
    const main = CATEGORIES_DATA[mainSlug];
    const sub = SUB_CATEGORIES_DATA[mainSlug]?.find(s => s.value === subValue);
    return { 
        mainLabel: main ? (lang === 'am' ? main.am : main.en) : mainSlug, 
        subLabel: sub ? (lang === 'am' ? sub.am : sub.en) : subValue 
    };
};

// --- Auth Modal ---
export const AuthModal = ({ onClose, onAuthSuccess, language }: { onClose: () => void, onAuthSuccess: (data: { auth: boolean, token: string, user: User }) => void, language: Language }) => {
    const t = translations[language];
    const [isRegister, setIsRegister] = useState(false);
    const [formData, setFormData] = useState({ name: '', email: '', password: '', location: '', phone: '', identifier: '', companyName: '', profileImage: '' });
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const profileInputRef = useRef<HTMLInputElement>(null);

    const handleProfileImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setIsUploadingImage(true);
            try {
                const optimized = await resizeImage(e.target.files[0], 400, 400, 0.7);
                const photoFormData = new FormData();
                photoFormData.append('photos', optimized);
                const res = await fetch(`${API_URL}/api/upload`, { method: 'POST', body: photoFormData });
                const data = await res.json();
                if (res.ok && data.urls && data.urls.length > 0) {
                    setFormData(prev => ({ ...prev, profileImage: data.urls[0] }));
                }
            } catch (err) { console.error("Profile image upload failed", err); } finally { setIsUploadingImage(false); }
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);
        const endpoint = isRegister ? '/register' : '/login';
        const body = isRegister ? { 
            name: formData.name, 
            email: formData.email.trim() || undefined, 
            phone: formData.phone.trim(), 
            password: formData.password.trim(), 
            location: formData.location,
            companyName: formData.companyName.trim() || undefined,
            profileImage: formData.profileImage || undefined
        } : {
            identifier: formData.identifier.trim(),
            password: formData.password.trim()
        };

        try {
            const response = await fetch(`${API_URL}/api${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || t.error);
            onAuthSuccess(data);
        } catch (err: any) { setError(err.message); } finally { setIsLoading(false); }
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 transition-all duration-300 backdrop-blur-sm">
            <div className={`bg-white dark:bg-dark-card w-full sm:max-w-md ${isRegister ? 'sm:max-w-lg' : 'sm:max-w-md'} rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl relative animate-in slide-in-from-bottom sm:slide-in-from-bottom-4 duration-300 max-h-[95vh] flex flex-col`}>
                <button onClick={onClose} className="absolute top-4 right-4 p-2 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-full text-gray-500 z-10"><XIcon className="w-5 h-5" /></button>
                <div className="p-6 sm:p-10 overflow-y-auto">
                    <div className="text-center mb-8">
                        <div className="inline-block p-4 bg-tumbi-100 dark:bg-tumbi-900/50 rounded-2xl mb-4"><TumbiLogo className="w-12 h-12 text-tumbi-600 dark:text-tumbi-300" /></div>
                        <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-dark-text">{isRegister ? t.register : t.login}</h2>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {isRegister && (
                            <div className="flex flex-col items-center mb-6">
                                <div className="relative group">
                                    <Avatar src={formData.profileImage} name={formData.name || 'User'} size="xl" />
                                    {isUploadingImage && <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center"><RefreshCwIcon className="w-6 h-6 text-white animate-spin" /></div>}
                                    <button type="button" onClick={() => profileInputRef.current?.click()} className="absolute bottom-0 right-0 bg-tumbi-600 text-white p-2 rounded-full shadow-lg hover:bg-tumbi-700 transition-all transform hover:scale-110 active:scale-90"><CameraIcon className="w-4 h-4" /></button>
                                </div>
                                <input type="file" ref={profileInputRef} className="hidden" accept="image/*" onChange={handleProfileImageUpload} />
                            </div>
                        )}

                        {isRegister ? (
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1"><label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.fullName}</label><input required className="w-full border border-gray-200 dark:border-dark-border rounded-xl p-3.5 text-sm focus:ring-2 focus:ring-tumbi-500 outline-none bg-gray-50 dark:bg-dark-bg text-gray-900 dark:text-dark-text transition-all" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} /></div>
                                    <div className="space-y-1"><label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.phone}</label><input required type="tel" placeholder="0911..." className="w-full border border-gray-200 dark:border-dark-border rounded-xl p-3.5 text-sm focus:ring-2 focus:ring-tumbi-500 outline-none bg-gray-50 dark:bg-dark-bg text-gray-900 dark:text-dark-text transition-all" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} /></div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1"><label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.companyName}</label><input className="w-full border border-gray-200 dark:border-dark-border rounded-xl p-3.5 text-sm focus:ring-2 focus:ring-tumbi-500 outline-none bg-gray-50 dark:bg-dark-bg text-gray-900 dark:text-dark-text transition-all" value={formData.companyName} onChange={e => setFormData({...formData, companyName: e.target.value})} /></div>
                                    <div className="space-y-1"><label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.location}</label><select required className="w-full border border-gray-200 dark:border-dark-border rounded-xl p-3.5 text-sm bg-gray-50 dark:bg-dark-bg text-gray-900 dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none transition-all" value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})}><option value="">Select City</option>{getCities(language).map(city => <option key={city} value={city}>{city}</option>)}</select></div>
                                </div>
                                <div className="space-y-1"><label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.email}</label><input type="email" className="w-full border border-gray-300 dark:border-dark-border rounded-xl p-3.5 text-sm focus:ring-2 focus:ring-tumbi-500 outline-none bg-gray-50 dark:bg-dark-bg text-gray-900 dark:text-dark-text transition-all" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} /></div>
                            </>
                        ) : (
                            <div className="space-y-1"><label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.phone} / {t.email}</label><input required type="text" className="w-full border border-gray-200 dark:border-dark-border rounded-xl p-3.5 text-sm focus:ring-2 focus:ring-tumbi-500 outline-none bg-gray-50 dark:bg-dark-bg text-gray-900 dark:text-dark-text transition-all" value={formData.identifier} onChange={e => setFormData({...formData, identifier: e.target.value})} /></div>
                        )}
                        <div className="space-y-1"><label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.password}</label><input required type="password" placeholder="••••••••" className="w-full border border-gray-200 dark:border-dark-border rounded-xl p-3.5 text-sm focus:ring-2 focus:ring-tumbi-500 outline-none bg-gray-50 dark:bg-dark-bg text-gray-900 dark:text-dark-text transition-all" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} /></div>
                        {error && <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-lg"><p className="text-red-600 dark:text-red-400 text-xs text-center font-medium">{error}</p></div>}
                        <button type="submit" disabled={isLoading} className="w-full bg-tumbi-600 text-white font-bold py-4 rounded-xl hover:bg-tumbi-700 active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center shadow-lg shadow-tumbi-200 dark:shadow-none mt-4">{isLoading ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : (isRegister ? t.register : t.login)}</button>
                    </form>

                    <div className="mt-8 text-center border-t dark:border-dark-border pt-6"><button onClick={() => { setIsRegister(!isRegister); setError(null); }} className="text-tumbi-600 dark:text-tumbi-400 font-bold ml-2 hover:underline">{isRegister ? t.alreadyHaveAccount : t.dontHaveAccount}</button></div>
                </div>
            </div>
        </div>
    );
};


// --- Listing Card ---
interface ListingCardProps {
  listing: Listing;
  onClick: () => void;
  isSaved?: boolean;
  onToggleSave?: (e: React.MouseEvent) => void;
  onEdit?: (listing: Listing) => void;
  onDelete?: (id: string) => void;
  showActions?: boolean;
  language: Language;
}

export const ListingCard = memo(({ listing, onClick, isSaved = false, onToggleSave, onEdit, onDelete, showActions = false, language }: ListingCardProps) => {
    const firstImage = Array.isArray(listing.imageUrls) && listing.imageUrls.length > 0 ? listing.imageUrls[0] : 'https://picsum.photos/400/300?random=42';
    const { mainLabel, subLabel } = getCategoryLabel(listing.mainCategory, listing.subCategory, language);
    const t = translations[language];

  return (
    <div onClick={onClick} className="mb-0.5 cursor-pointer relative group">
      <div className="bg-white dark:bg-dark-card rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow">
        <div className="aspect-square overflow-hidden bg-gray-100 dark:bg-dark-border relative">
            <img src={firstImage} alt={listing.title} className="w-full h-full object-cover" loading="lazy" />
            {listing.isVerified && <div className="absolute top-1 right-1 flex items-center px-1 py-0.5 bg-white/90 dark:bg-dark-card/90 rounded-full text-blue-500 shadow-sm z-10"><VerifiedIcon className="w-3 h-3" /></div>}
            {listing.views !== undefined && <div className="absolute bottom-1 right-1 flex items-center space-x-1 px-1 py-0.5 rounded bg-black/40 backdrop-blur-sm text-white text-[8px] font-bold z-10"><EyeIcon className="w-2.5 h-2.5" /><span>{formatViews(listing.views)}</span></div>}
            {onToggleSave && !showActions && (
                <button onClick={onToggleSave} className="absolute top-1 left-1 p-1 rounded-full bg-white/80 dark:bg-dark-card/80 hover:bg-white dark:hover:bg-dark-card transition-colors z-10 shadow-sm">
                    <BookmarkIcon className={`w-3.5 h-3.5 ${isSaved ? 'text-tumbi-600 fill-current' : 'text-gray-400 dark:text-dark-subtext'}`} filled={isSaved} />
                </button>
            )}
            {showActions && (
                <div className="absolute top-1 right-1 flex space-x-1.5 z-10">
                    <button onClick={(e) => { e.stopPropagation(); onEdit?.(listing); }} className="p-1 rounded-full bg-white/90 text-gray-700 hover:bg-white shadow-sm"><SettingsIcon className="w-3.5 h-3.5" /></button>
                    <button onClick={(e) => { e.stopPropagation(); onDelete?.(String(listing.id)); }} className="p-1 rounded-full bg-red-500/90 text-white hover:bg-red-500 shadow-sm"><TrashIcon className="w-3.5 h-3.5" /></button>
                </div>
            )}
        </div>
        <div className="p-1.5">
          <h3 className="font-medium text-xs text-gray-800 dark:text-dark-text line-clamp-1 leading-tight">{listing.title}</h3>
          <p className="text-sm font-black text-tumbi-600 dark:text-tumbi-400 mt-0.5">{t.currency} {listing.price.toLocaleString()} <span className="text-[10px] font-normal text-gray-500 dark:text-dark-subtext">/{getUnitDisplay(listing.unit, language)}</span></p>
          <div className="text-[9px] text-gray-500 dark:text-dark-subtext mt-1 space-y-0.5">
            <div className="flex items-center"><MapPinIcon className="w-2.5 h-2.5 mr-1 flex-shrink-0" /><span className="truncate">{listing.location}</span></div>
            <div className="flex flex-wrap gap-1 mt-1">
                <span className="bg-gray-100 dark:bg-dark-border px-1 py-0.5 rounded-[3px] font-bold text-gray-600 dark:text-dark-subtext">{mainLabel}</span>
                <span className="bg-tumbi-50 dark:bg-tumbi-900/30 px-1 py-0.5 rounded-[3px] font-bold text-tumbi-600 dark:text-tumbi-400 truncate">{subLabel}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// --- Recommended Card ---
export const RecommendedCard: React.FC<{category: any, onClick: () => void}> = ({ category, onClick }) => (
    <div onClick={onClick} className="flex-shrink-0 w-32 h-24 bg-white dark:bg-dark-card rounded-lg shadow-sm overflow-hidden flex flex-col items-center justify-center text-center p-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-dark-border transition-colors">
        <div className="text-tumbi-500 dark:text-tumbi-400">{category.icon}</div>
        <p className="text-xs font-medium text-gray-700 dark:text-dark-text mt-2">{category.name}</p>
    </div>
);

// --- Recently Added Section (Horizontal Scroll) ---
export const RecentlyAddedSection = ({ listings, onOpenListing, language }: {
    listings: Listing[];
    onOpenListing: (id: string) => void;
    language: Language;
}) => {
    const t = translations[language];
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    const scroll = (direction: 'left' | 'right') => {
        if (scrollContainerRef.current) {
            const { scrollLeft, clientWidth } = scrollContainerRef.current;
            const scrollTo = direction === 'left' ? scrollLeft - clientWidth : scrollLeft + clientWidth;
            scrollContainerRef.current.scrollTo({ left: scrollTo, behavior: 'smooth' });
        }
    };

    if (!listings || listings.length === 0) return null;

    return (
        <div className="mb-8 -mx-4 px-4 sm:mx-0 sm:px-0 group relative">
            <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-base font-bold text-gray-900 dark:text-dark-text flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-tumbi-500 rounded-full animate-pulse"></span>
                    {t.recentlyAdded}
                </h2>
            </div>

            {/* Desktop Arrows - Only visible on hover and lg+ screens */}
            <button
                onClick={() => scroll('left')}
                className="hidden lg:flex absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 z-10 w-10 h-10 bg-white/90 dark:bg-dark-card/90 border border-gray-200 dark:border-dark-border rounded-full shadow-lg items-center justify-center text-tumbi-600 dark:text-tumbi-400 hover:bg-white dark:hover:bg-dark-border transition-all opacity-0 group-hover:opacity-100 group-hover:translate-x-0"
                aria-label="Scroll left"
            >
                <ChevronLeftIcon className="w-6 h-6" />
            </button>

            <div
                ref={scrollContainerRef}
                className="flex gap-2.5 overflow-x-auto scrollbar-hide snap-x snap-mandatory pb-2"
            >
                {listings.map(item => (
                    <div
                        key={item.id}
                        className="flex-shrink-0 w-24 sm:w-28 lg:w-[calc(100%/7-0.75rem)] snap-start cursor-pointer group/card"
                        onClick={() => onOpenListing(String(item.id))}
                    >
                        <div className="bg-white dark:bg-dark-card rounded-xl overflow-hidden shadow-sm border border-gray-100 dark:border-dark-border group-hover/card:border-tumbi-200 transition-all h-full">
                            <div className="aspect-square overflow-hidden bg-gray-50 dark:bg-dark-bg relative">
                                <img
                                    src={Array.isArray(item.imageUrls) && item.imageUrls.length > 0 ? item.imageUrls[0] : 'https://picsum.photos/200/200?random=' + item.id}
                                    alt={item.title}
                                    className="w-full h-full object-cover group-hover/card:scale-110 transition-transform duration-500"
                                    loading="lazy"
                                />
                                {item.isVerified && (
                                    <div className="absolute top-1 right-1 bg-white/90 dark:bg-dark-card/90 rounded-full p-0.5 text-blue-500 shadow-sm">
                                        <VerifiedIcon className="w-2.5 h-2.5" />
                                    </div>
                                )}
                            </div>
                            <div className="p-1.5">
                                <p className="text-[10px] font-bold text-tumbi-600 dark:text-tumbi-400 truncate">
                                    {t.currency} {item.price.toLocaleString()}
                                </p>
                                <h3 className="text-[9px] font-medium text-gray-700 dark:text-dark-text line-clamp-1 leading-tight mt-0.5">
                                    {item.title}
                                </h3>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <button
                onClick={() => scroll('right')}
                className="hidden lg:flex absolute right-0 top-1/2 -translate-y-1/2 translate-x-4 z-10 w-10 h-10 bg-white/90 dark:bg-dark-card/90 border border-gray-200 dark:border-dark-border rounded-full shadow-lg items-center justify-center text-tumbi-600 dark:text-tumbi-400 hover:bg-white dark:hover:bg-dark-border transition-all opacity-0 group-hover:opacity-100 group-hover:translate-x-0"
                aria-label="Scroll right"
            >
                <ChevronRightIcon className="w-6 h-6" />
            </button>
        </div>
    );
};

// --- Ad Banner Component ---
export const AdBanner = ({ 
    imageUrl = 'https://images.unsplash.com/photo-1557821552-17105176677c?w=1200&h=400&fit=crop',
    sponsorUrl = 'https://example.com/sponsor',
    title = 'Featured Sponsor',
    description = 'Discover amazing deals from our partners',
    onClose,
    onPrevious,
    onNext,
    language
}: { 
    imageUrl?: string; 
    sponsorUrl?: string; 
    title?: string;
    description?: string;
    onClose?: () => void;
    onPrevious?: () => void;
    onNext?: () => void;
    language: Language;
}) => {
    const [isDismissed, setIsDismissed] = useState(false);
    const touchStartX = useRef<number | null>(null);
    const didSwipe = useRef(false);

    if (isDismissed) return null;

    const handleClose = () => {
        setIsDismissed(true);
        if (onClose) onClose();
        // Store dismissal in localStorage so it doesn't show again today
        localStorage.setItem('adBannerDismissed', new Date().toDateString());
    };

    const handleClick = () => {
        if (didSwipe.current) {
            didSwipe.current = false;
            return;
        }
        if (sponsorUrl) {
            window.open(sponsorUrl, '_blank', 'noopener,noreferrer');
        }
    };

    const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
        touchStartX.current = event.touches[0]?.clientX ?? null;
        didSwipe.current = false;
    };

    const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
        if (touchStartX.current === null) return;

        const endX = event.changedTouches[0]?.clientX;
        if (endX === undefined) return;

        const distance = endX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(distance) < 50) return;
        didSwipe.current = true;
        if (distance > 0) onPrevious?.();
        else onNext?.();
    };

    return (
        <div className="mb-6 -mx-4 px-4 sm:mx-0 sm:px-0 group relative">
            <div
                className="relative rounded-2xl overflow-hidden shadow-lg hover:shadow-xl transition-shadow duration-300 cursor-pointer bg-gradient-to-br from-tumbi-500/20 to-tumbi-600/20 dark:from-tumbi-900/40 dark:to-tumbi-800/40 border border-tumbi-200 dark:border-tumbi-800/50 touch-pan-y"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
            >
                
                {/* Banner Image */}
                <div 
                    className="relative w-full aspect-video sm:aspect-[16/5] lg:aspect-[21/5] overflow-hidden bg-gradient-to-br from-tumbi-500 to-tumbi-600 dark:from-tumbi-900 dark:to-tumbi-800 cursor-pointer group/banner"
                    onClick={handleClick}
                    title="Click to visit sponsor"
                >
                    <img 
                        src={imageUrl} 
                        alt={title}
                        className="w-full h-full object-cover group-hover/banner:scale-105 transition-transform duration-500"
                        loading="lazy"
                    />
                    {/* Overlay gradient for text readability */}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/40 to-transparent dark:from-black/70 dark:via-black/50 dark:to-transparent group-hover/banner:from-black/70 group-hover/banner:via-black/50 transition-all"></div>
                    
                    {/* Ad Badge - Top Left */}
                    <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 bg-red-500/90 dark:bg-red-600/90 backdrop-blur-sm rounded-full shadow-md hover:shadow-lg transition-all">
                        <span className="inline-flex items-center justify-center w-3 h-3 sm:w-3.5 sm:h-3.5 bg-white/20 rounded-full flex-shrink-0">
                            <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 bg-white rounded-full"></span>
                        </span>
                        <span className="text-xs sm:text-xs font-bold text-white uppercase tracking-wider">Ad</span>
                    </div>

                    {onPrevious && onNext && (
                        <>
                            <button
                                onClick={(event) => { event.stopPropagation(); onPrevious(); }}
                                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 p-2 bg-black/55 text-white rounded-full opacity-100 sm:opacity-0 group-hover/banner:opacity-100 focus-visible:opacity-100 transition-opacity"
                                aria-label="Previous sponsor ad"
                            >
                                <ChevronLeftIcon className="w-5 h-5" />
                            </button>
                            <button
                                onClick={(event) => { event.stopPropagation(); onNext(); }}
                                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 p-2 bg-black/55 text-white rounded-full opacity-100 sm:opacity-0 group-hover/banner:opacity-100 focus-visible:opacity-100 transition-opacity"
                                aria-label="Next sponsor ad"
                            >
                                <ChevronRightIcon className="w-5 h-5" />
                            </button>
                        </>
                    )}
                </div>

                {/* Content Overlay */}
                <div className="absolute inset-0 pointer-events-none flex flex-col justify-end p-4 sm:p-6 lg:p-8">
                    <div className="space-y-1 sm:space-y-2">
                        <p className="text-xs sm:text-sm font-bold text-tumbi-300 dark:text-tumbi-400 uppercase tracking-wide">{title}</p>
                        <h3 className="text-base sm:text-lg lg:text-xl font-bold text-white leading-tight line-clamp-2">
                            {description}
                        </h3>
                    </div>
                </div>

                {/* Call-to-Action Badge */}
                <div className="absolute top-4 right-4 sm:top-6 sm:right-6 pointer-events-auto">
                    <button
                        onClick={handleClick}
                        className="px-3 sm:px-4 py-1.5 sm:py-2 bg-white dark:bg-tumbi-600 text-tumbi-600 dark:text-white text-xs sm:text-sm font-bold rounded-full hover:bg-tumbi-50 dark:hover:bg-tumbi-500 active:scale-95 transition-all shadow-md hover:shadow-lg"
                    >
                        Learn More
                    </button>
                </div>

                {/* Close Button */}
                {onClose && (
                    <button
                        onClick={handleClose}
                        className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 p-2 bg-white/90 dark:bg-dark-card/90 rounded-full text-gray-600 dark:text-gray-300 hover:bg-white dark:hover:bg-dark-border transition-all shadow-md hover:shadow-lg opacity-0 group-hover:opacity-100"
                        title="Dismiss ad"
                    >
                        <XIcon className="w-5 h-5" />
                    </button>
                )}
            </div>
        </div>
    );
};

// --- Desktop Filter Sidebar ---
export const DesktopSidebar = ({
    selectedMainCategory,
    onSelectMain,
    selectedSubCategory,
    onSelectSub,
    language
}: {
    selectedMainCategory: string;
    onSelectMain: (slug: string) => void;
    selectedSubCategory: string;
    onSelectSub: (value: string) => void;
    language: Language;
}) => {
    const t = translations[language];
    const categories = getCategories(language);

    // Manage which main categories are currently expanded
    const [expandedSlugs, setExpandedSlugs] = useState<Set<string>>(new Set());

    // Keep expansion in sync with selected category
    useEffect(() => {
        if (selectedMainCategory !== 'all') {
            setExpandedSlugs(prev => {
                const next = new Set(prev);
                if (!next.has(selectedMainCategory)) {
                    next.add(selectedMainCategory);
                    return next;
                }
                return prev;
            });
        }
    }, [selectedMainCategory]);

    const toggleExpand = (slug: string) => {
        setExpandedSlugs(prev => {
            const next = new Set(prev);
            if (next.has(slug)) next.delete(slug);
            else next.add(slug);
            return next;
        });
    };

    return (
        <div className="hidden lg:block w-72 flex-shrink-0 bg-white dark:bg-dark-card rounded-2xl border border-gray-100 dark:border-dark-border p-4 h-fit sticky top-24 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900 dark:text-dark-text mb-4 px-2">{t.category}</h2>
            <div className="space-y-1.5 max-h-[calc(100vh-160px)] overflow-y-auto scrollbar-hide pr-1">
                {categories.map(cat => {
                    const isMainSelected = selectedMainCategory === cat.slug;
                    const subCats = getSubCategories(language, cat.slug);
                    const hasSubs = subCats.length > 0;
                    const isExpanded = expandedSlugs.has(cat.slug);

                    return (
                        <div key={cat.slug} className="space-y-1">
                            <div
                                className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all duration-200 ${isMainSelected ? 'bg-tumbi-600 text-white shadow-md shadow-tumbi-200 dark:shadow-none' : 'text-gray-600 dark:text-dark-subtext hover:bg-tumbi-50 dark:hover:bg-dark-bg hover:text-tumbi-700 dark:hover:text-tumbi-400'}`}
                                onClick={() => {
                                    onSelectMain(cat.slug);
                                    if (hasSubs) toggleExpand(cat.slug);
                                }}
                            >
                                <div className="flex items-center gap-3">
                                    <span className={isMainSelected ? 'text-white' : 'text-gray-400 group-hover:text-tumbi-500'}>{cat.icon}</span>
                                    <span className={`text-sm ${isMainSelected ? 'font-black' : 'font-bold'}`}>{cat.name}</span>
                                </div>
                                {hasSubs && (
                                    <div className={`p-1 rounded-md transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>
                                        {isExpanded ? (
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>
                                        ) : (
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                                        )}
                                    </div>
                                )}
                            </div>

                            {isExpanded && hasSubs && (
                                <div className="ml-9 space-y-1 py-1 animate-in slide-in-from-top-2 duration-300">
                                    <div
                                        className={`text-xs font-bold p-2.5 rounded-lg cursor-pointer transition-all ${isMainSelected && selectedSubCategory === 'all' ? 'text-tumbi-600 bg-tumbi-50 dark:text-tumbi-400 dark:bg-tumbi-900/30' : 'text-gray-500 dark:text-dark-subtext/70 hover:text-tumbi-600 dark:hover:text-tumbi-400 hover:bg-gray-50 dark:hover:bg-dark-bg'}`}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onSelectMain(cat.slug);
                                            onSelectSub('all');
                                        }}
                                    >
                                        {t.allAds} {cat.name}
                                    </div>
                                    {subCats.map(sub => (
                                        <div
                                            key={sub.value}
                                            className={`text-xs font-medium p-2.5 rounded-lg cursor-pointer transition-all ${isMainSelected && selectedSubCategory === sub.value ? 'text-tumbi-600 bg-tumbi-50 dark:text-tumbi-400 dark:bg-tumbi-900/30 font-bold' : 'text-gray-500 dark:text-dark-subtext/70 hover:text-tumbi-600 dark:hover:text-tumbi-400 hover:bg-gray-50 dark:hover:bg-dark-bg'}`}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onSelectMain(cat.slug);
                                                onSelectSub(sub.value);
                                            }}
                                        >
                                            {sub.label}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

// --- Add/Edit Listing Form ---


interface AddListingProps { onClose: () => void; onSubmit: (listingData: any, imageUrls: string[]) => void; onUploadPhotos: (photos: File[]) => Promise<{ imageUrls: string[] }>; initialData?: Listing; userPhone?: string; isSubmitting?: boolean; language: Language; }
export const AddListingForm = ({ onClose, onSubmit, onUploadPhotos, initialData, userPhone, isSubmitting = false, language }: AddListingProps) => {
    const t = translations[language];
    const [formData, setFormData] = useState({ title: '', price: '', unit: 'pcs', location: getCities(language)[0], mainCategory: '', subCategory: '', description: '', contactPhone: '' });
    const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
    const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [step, setStep] = useState(0);
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const galleryInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (initialData) {
            setFormData({ 
                title: initialData.title, 
                price: initialData.price.toString(), 
                unit: initialData.unit, 
                location: initialData.location, 
                mainCategory: initialData.mainCategory, 
                subCategory: initialData.subCategory, 
                description: initialData.description,
                contactPhone: initialData.contact_phone || initialData.sellerPhone || ''
            });
            if (Array.isArray(initialData.imageUrls)) { setPhotoPreviews(initialData.imageUrls); setUploadedUrls(initialData.imageUrls); }
        } else if (userPhone) {
            setFormData(prev => ({ ...prev, contactPhone: userPhone }));
        }
    }, [initialData, userPhone]);


    const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files) return;
        const filesArray = Array.from(e.target.files);
        const remainingSlots = 5 - photoPreviews.length;
        const filesToAdd = filesArray.slice(0, remainingSlots);
        if (filesToAdd.length === 0) return;
        setIsUploading(true);
        try {
            const optimizedFiles = await Promise.all(filesToAdd.map(file => resizeImage(file, 800, 800, 0.8)));
            const newPreviews = optimizedFiles.map(f => URL.createObjectURL(f));
            setPhotoPreviews(prev => [...prev, ...newPreviews]);
            const uploadResult = await onUploadPhotos(optimizedFiles);
            setUploadedUrls(prev => [...prev, ...uploadResult.imageUrls]);
        } catch (err) { console.error('Upload error', err); } finally {
            setIsUploading(false);
            e.target.value = '';
        }
    };

    const removePhoto = (idx: number) => {
        setPhotoPreviews(prev => prev.filter((_, i) => i !== idx));
        setUploadedUrls(prev => prev.filter((_, i) => i !== idx));
    };

    const mainCategories = getCategories(language).filter(c => c.slug !== 'all');
    const subCats = getSubCategories(language, formData.mainCategory);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (uploadedUrls.length === 0) { alert('Please add at least one photo.'); return; }
        onSubmit({ ...formData, price: Number(formData.price), contact_phone: formData.contactPhone }, uploadedUrls);
    };

    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white dark:bg-dark-bg rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                <div className="p-4 border-b dark:border-dark-border flex items-center justify-between bg-tumbi-500 text-white">
                    <h2 className="text-lg font-bold">{initialData ? t.updateListing : t.postListing}</h2>
                    <button onClick={onClose} disabled={isSubmitting} className="p-1 hover:bg-white/20 rounded-full text-white transition-colors"><XIcon className="w-5 h-5" /></button>
                </div>
                <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
                    {step === 0 && (
                        <div>
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">{t.photos} ({photoPreviews.length}/5)</label>
                            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-3">
                                {photoPreviews.map((p, i) => (
                                    <div key={i} className="relative aspect-square border dark:border-dark-border rounded-lg overflow-hidden">
                                        <img src={p} alt={`Preview ${i}`} className="w-full h-full object-cover" />
                                        <button type="button" onClick={() => removePhoto(i)} className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1"><XIcon className="w-3 h-3" /></button>
                                    </div>
                                ))}
                                {photoPreviews.length < 5 && (
                                    <button
                                        type="button"
                                        onClick={() => cameraInputRef.current?.click()}
                                        className="aspect-square border-2 border-dashed border-gray-300 dark:border-dark-border rounded-lg flex items-center justify-center text-gray-500 hover:border-tumbi-500 hover:text-tumbi-500 transition-colors active:scale-[0.97]"
                                        aria-label="Add product photo"
                                    >
                                        <PlusIcon className="w-8 h-8" />
                                    </button>
                                )}
                            </div>
                            <div className="mt-3 space-y-2 border-t border-gray-200 dark:border-dark-border pt-3">
                                <button type="button" onClick={() => galleryInputRef.current?.click()} className="w-full bg-gray-100 dark:bg-dark-card border border-gray-200 dark:border-dark-border text-gray-700 dark:text-dark-text rounded-lg px-3 py-2.5 text-xs font-bold active:scale-[0.98] transition-all flex items-center justify-center">
                                    <PlusIcon className="w-4 h-4 mr-2" />
                                    {t.chooseGallery}
                                </button>
                            </div>
                            <input type="file" multiple ref={galleryInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
                            <input type="file" multiple ref={cameraInputRef} onChange={handleImageChange} accept="image/*" capture="environment" className="hidden" />
                        </div>
                    )}
                    {step === 1 && (
                        <div><label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">{t.title}</label>
                            <input required className="w-full border border-gray-300 dark:border-dark-border rounded-lg p-3 bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} /></div>
                    )}
                    {step === 2 && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">{t.price}</label><input required type="number" className="w-full border border-gray-300 dark:border-dark-border rounded-lg p-3 bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none text-sm" value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} /></div>
                                <div><label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">{t.unit}</label><select className="w-full border border-gray-300 dark:border-dark-border rounded-lg p-3 bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none text-sm cursor-pointer" value={formData.unit} onChange={e => setFormData({...formData, unit: e.target.value})}>{getMeasurementUnits(language).map(u => (<option key={u.value} value={u.value}>{u.label}</option>))}</select></div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">{t.phone}</label>
                                <input type="tel" placeholder="0911..." className="w-full border border-gray-300 dark:border-dark-border rounded-lg p-3 bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none text-sm" value={formData.contactPhone} onChange={e => setFormData({...formData, contactPhone: e.target.value})} />
                                <p className="text-[10px] text-gray-400 mt-1 ml-1">Defaults to your profile number. Edit to use a different number for this ad.</p>
                            </div>
                        </div>
                    )}
                    {step === 3 && (
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">{t.category}</label><select required className="w-full border border-gray-300 dark:border-dark-border rounded-lg p-3 bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none text-sm cursor-pointer" value={formData.mainCategory} onChange={e => setFormData({...formData, mainCategory: e.target.value, subCategory: ''})}><option value="">Select</option>{mainCategories.map(cat => <option key={cat.slug} value={cat.slug}>{cat.name}</option>)}</select></div>
                            <div><label className="block text-[10px] font-bold text-gray-400 uppercase ml-1">{t.subCategory}</label><select required className="w-full border border-gray-300 dark:border-dark-border rounded-lg p-3 bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none text-sm disabled:opacity-50 cursor-pointer" value={formData.subCategory} onChange={e => setFormData({...formData, subCategory: e.target.value})} disabled={!formData.mainCategory}><option value="">Select</option>{subCats.map(sub => <option key={sub.value} value={sub.value}>{sub.label}</option>)}</select></div>
                        </div>
                    )}
                    {step === 4 && (
                        <div><label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">{t.location}</label><select required className="w-full border border-gray-300 dark:border-dark-border rounded-lg p-3 bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none text-sm cursor-pointer" value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})}>{getCities(language).map(city => <option key={city} value={city}>{city}</option>)}</select><div className="mt-2"><label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">{t.description}</label><textarea required rows={4} className="w-full border border-gray-300 dark:border-dark-border rounded-lg p-3 bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none text-sm" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} /></div></div>
                    )}
                    <div className="flex items-center space-x-2 pt-2">
                        {step > 0 && <button type="button" onClick={() => setStep(s => s - 1)} className="flex-1 bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-lg py-3 font-medium">{t.back}</button>}
                        {step < 4 && (
                            <button
                                type="button"
                                disabled={step === 0 && photoPreviews.length === 0}
                                onClick={() => setStep(s => s + 1)}
                                className="flex-1 bg-tumbi-600 text-white font-bold py-3 rounded-lg hover:bg-tumbi-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {t.next}
                            </button>
                        )}
                        {step === 4 && <button type="submit" disabled={isSubmitting || isUploading} className="flex-1 bg-tumbi-600 text-white font-bold py-3 rounded-lg flex justify-center items-center active:scale-[0.98] transition-all">{isSubmitting ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : t.postListing}</button>}
                    </div>
                </form>
            </div>

        </div>
    );
};

// --- Edit Profile Form ---
export const EditProfileForm = ({ user, onSave, language }: { user: User, onSave: (data: { name: string, email: string, location: string, companyName?: string, profileImage?: string }) => void, language: Language }) => {
    const t = translations[language];
    const [formData, setFormData] = useState({ name: user.name, email: user.email || '', location: user.location, companyName: user.companyName || '', profileImage: user.profileImage || '' });
    const [isLoading, setIsLoading] = useState(false);
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const profileInputRef = useRef<HTMLInputElement>(null);

    const handleProfileImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setIsUploadingImage(true);
            try {
                const optimized = await resizeImage(e.target.files[0], 400, 400, 0.7);
                const photoFormData = new FormData();
                photoFormData.append('photos', optimized);
                const res = await fetch(`${API_URL}/api/upload`, { method: 'POST', body: photoFormData });
                const data = await res.json();
                if (res.ok && data.urls && data.urls.length > 0) { setFormData(prev => ({ ...prev, profileImage: data.urls[0] })); }
            } catch (err) { console.error("Upload failed", err); } finally { setIsUploadingImage(false); }
        }
    };

    return (
        <div className="max-w-xl mx-auto">
            <div className="text-center mb-8">
                <div className="relative inline-block group">
                    <Avatar src={formData.profileImage} name={formData.name} size="xl" />
                    <button type="button" onClick={() => profileInputRef.current?.click()} className="absolute bottom-0 right-0 bg-tumbi-600 text-white p-2 rounded-full shadow-lg hover:scale-110 active:scale-95 transition-all">
                        <CameraIcon className="w-4 h-4" />
                    </button>
                    {isUploadingImage && (
                        <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center">
                            <RefreshCwIcon className="w-6 h-6 text-white animate-spin" />
                        </div>
                    )}
                </div>
                <input type="file" ref={profileInputRef} className="hidden" accept="image/*" onChange={handleProfileImageUpload} />
            </div>
            <form onSubmit={(e) => { e.preventDefault(); setIsLoading(true); onSave(formData); setIsLoading(false); }} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.fullName}</label>
                        <input required className="w-full border border-gray-300 dark:border-dark-border rounded-xl p-3.5 text-sm bg-white dark:bg-dark-bg dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none transition-all" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.companyName}</label>
                        <input className="w-full border border-gray-300 dark:border-dark-border rounded-xl p-3.5 text-sm bg-white dark:bg-dark-bg dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none transition-all" value={formData.companyName} onChange={e => setFormData({...formData, companyName: e.target.value})} />
                    </div>
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.email}</label>
                    <input type="email" className="w-full border border-gray-300 dark:border-dark-border rounded-xl p-3.5 text-sm bg-white dark:bg-dark-bg dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none transition-all" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{t.location}</label>
                    <select className="w-full border border-gray-300 dark:border-dark-border rounded-xl p-3.5 text-sm bg-white dark:bg-dark-bg dark:text-dark-text focus:ring-2 focus:ring-tumbi-500 outline-none transition-all cursor-pointer" value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})}>
                        {getCities(language).map(city => <option key={city} value={city}>{city}</option>)}
                    </select>
                </div>
                <button type="submit" className="w-full bg-tumbi-600 text-white font-bold py-4 rounded-xl flex justify-center shadow-lg shadow-tumbi-200 dark:shadow-none hover:bg-tumbi-700 active:scale-[0.98] transition-all">
                    {isLoading ? <RefreshCwIcon className="w-6 h-6 animate-spin" /> : t.saveChanges}
                </button>
            </form>
        </div>
    );
};

// --- Edit Profile Modal ---
export const EditProfileModal = ({ user, onClose, onSave, language }: { user: User, onClose: () => void, onSave: (data: { name: string, email: string, location: string, companyName?: string, profileImage?: string }) => void, language: Language }) => {
    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white dark:bg-dark-card rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative animate-in zoom-in-95 duration-200">
                <button onClick={onClose} className="absolute top-4 right-4 p-2 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-full text-gray-500 transition-colors z-10"><XIcon className="w-5 h-5" /></button>
                <div className="p-8 pt-10">
                    <EditProfileForm user={user} onSave={onSave} language={language} />
                </div>
            </div>
        </div>
    );
};

// --- Vendor Profile View ---
export const VendorProfileView = ({ vendorId, listings, onBack, onOpenListing, language }: { vendorId: string, listings: Listing[], onBack: () => void, onOpenListing: (id: string) => void, language: Language }) => {
    const [loadedVendorListings, setLoadedVendorListings] = useState<Listing[] | null>(null);
    const vendorListings = loadedVendorListings || listings.filter(l => l.sellerId === vendorId);
    const firstListing = vendorListings[0];

    useEffect(() => {
        const fetchVendorListings = async () => {
            try {
                const response = await fetch(`${API_URL}/api/listings?userId=${encodeURIComponent(vendorId)}`, { cache: 'no-store' });
                if (response.ok) setLoadedVendorListings(await response.json());
            } catch (error) {
                console.error('Failed to fetch company products:', error);
            }
        };
        fetchVendorListings();
    }, [vendorId]);

    const vendorName = firstListing?.sellerName || 'Vendor';
    const vendorCompanyName = firstListing?.sellerCompanyName;
    const vendorImage = firstListing?.sellerImage;
    const vendorPhone = firstListing?.contact_phone || firstListing?.sellerPhone;
    const vendorLocation = firstListing?.location; // or user location if we had it
    const isVerified = firstListing?.isVerified;

    const t = translations[language];

    useEffect(() => {
        if (!firstListing) return;
        const name = vendorCompanyName || vendorName;
        const url = `https://www.tumbi.com.et/seller/${encodeURIComponent(vendorId)}`;
        const description = `${name}${vendorLocation ? ` in ${vendorLocation}` : ''} on Tumbi. Browse ${vendorListings.length} active construction marketplace listings from this ${vendorCompanyName ? 'shop' : 'seller'} in Ethiopia.`;
        setPageSeo({
            title: `${name} | Tumbi`,
            description,
            url,
            image: vendorImage,
            structuredData: {
                '@context': 'https://schema.org',
                '@type': vendorCompanyName ? 'Organization' : 'Person',
                '@id': url,
                name,
                description,
                url,
                image: vendorImage || undefined,
                telephone: vendorPhone || undefined,
                areaServed: { '@type': 'Country', name: 'Ethiopia' },
                hasOfferCatalog: {
                    '@type': 'OfferCatalog',
                    name: `${name} listings`,
                    itemListElement: vendorListings.slice(0, 20).map(listing => {
                        const mainCat = (listing.mainCategory || listing.main_category || 'general').toLowerCase().replace(/[^a-z0-9]+/g, '_');
                        const subCat = (listing.subCategory || listing.sub_category || 'general').toLowerCase().replace(/[^a-z0-9]+/g, '_');
                        const slug = listing.shareSlug || listing.share_slug || listing.id;
                        return {
                            '@type': 'Offer',
                            itemOffered: {
                                '@type': (listing.mainCategory || listing.main_category || '').toLowerCase().includes('service') ? 'Service' : 'Product',
                                name: listing.title,
                                url: `https://www.tumbi.com.et/${encodeURIComponent(mainCat)}/${encodeURIComponent(subCat)}/${encodeURIComponent(slug)}`
                            }
                        };
                    })
                }
            }
        });
    }, [firstListing, vendorCompanyName, vendorImage, vendorListings, vendorId, vendorLocation, vendorName, vendorPhone]);

    return (
        <div className="fixed inset-0 z-[60] bg-gray-50 dark:bg-dark-bg overflow-y-auto animate-in slide-in-from-bottom duration-300">
            {/* Sticky Header */}
            <header className="sticky top-0 z-40 bg-white/95 dark:bg-dark-card/95 backdrop-blur-md border-b border-gray-100 dark:border-dark-border px-4 py-3">
                <div className="max-w-6xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={onBack} className="p-2 -ml-2 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-full transition-colors">
                            <ChevronLeftIcon className="w-6 h-6 text-gray-700 dark:text-dark-text" />
                        </button>
                        <h2 className="font-bold text-gray-900 dark:text-dark-text truncate max-w-[200px] sm:max-w-xs">
                            {vendorCompanyName || vendorName}
                        </h2>
                    </div>
                    {vendorPhone && (
                        <a href={`tel:${vendorPhone}`} className="p-2.5 bg-tumbi-50 dark:bg-tumbi-900/30 text-tumbi-600 dark:text-tumbi-400 rounded-full hover:bg-tumbi-100 transition-colors">
                            <PhoneIcon className="w-5 h-5" />
                        </a>
                    )}
                </div>
            </header>

            <main className="max-w-6xl mx-auto p-4 py-6 sm:py-10">
                {/* Vendor Identity Card */}
                <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-10 mb-10 shadow-sm border border-gray-100 dark:border-dark-border relative overflow-hidden group">
                    {/* Decorative Background Element */}
                    <div className="absolute top-0 right-0 w-64 h-64 bg-tumbi-500/5 rounded-full -mr-32 -mt-32 transition-transform group-hover:scale-110 duration-700"></div>

                    <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-8">
                        {/* Profile Image */}
                        <div className="flex-shrink-0">
                            <Avatar src={vendorImage} name={vendorName} size="xl" />
                        </div>

                        {/* Text Info */}
                        <div className="flex-1 text-center md:text-left space-y-4">
                            <div>
                                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 mb-1.5">
                                    <h1 className="text-2xl sm:text-4xl font-black text-gray-900 dark:text-dark-text leading-tight">
                                        {vendorCompanyName || vendorName}
                                    </h1>
                                    {isVerified && (
                                        <div className="flex items-center gap-1 px-2 py-1 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg">
                                            <VerifiedIcon className="w-4 h-4" />
                                            <span className="text-[10px] font-bold uppercase tracking-wider">{t.verified}</span>
                                        </div>
                                    )}
                                </div>
                                {vendorCompanyName && (
                                    <p className="text-lg text-gray-500 dark:text-dark-subtext font-medium italic">
                                        Owner: {vendorName}
                                    </p>
                                )}
                            </div>

                            <div className="flex flex-wrap justify-center md:justify-start gap-y-3 gap-x-8">
                                {vendorPhone && (
                                    <div className="flex items-center gap-2.5 text-gray-700 dark:text-dark-text">
                                        <div className="w-8 h-8 rounded-lg bg-tumbi-50 dark:bg-tumbi-900/40 flex items-center justify-center text-tumbi-600 dark:text-tumbi-400">
                                            <PhoneIcon className="w-4 h-4" />
                                        </div>
                                        <span className="font-bold tracking-tight">{vendorPhone}</span>
                                    </div>
                                )}
                                {vendorLocation && (
                                    <div className="flex items-center gap-2.5 text-gray-600 dark:text-dark-subtext">
                                        <div className="w-8 h-8 rounded-lg bg-gray-50 dark:bg-dark-bg flex items-center justify-center text-gray-400 dark:text-gray-500">
                                            <MapPinIcon className="w-4 h-4" />
                                        </div>
                                        <span className="text-sm font-medium">{vendorLocation}</span>
                                    </div>
                                )}
                            </div>

                            {/* Divider & Stats */}
                            <div className="pt-6 border-t border-gray-50 dark:border-dark-border flex flex-wrap justify-center md:justify-start gap-12">
                                <div>
                                    <p className="text-3xl font-black text-tumbi-600 dark:text-tumbi-400 leading-none mb-1">
                                        {vendorListings.length}
                                    </p>
                                    <p className="text-[10px] font-bold uppercase text-gray-400 dark:text-gray-500 tracking-[0.2em]">
                                        {t.activeListings}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-3xl font-black text-gray-900 dark:text-dark-text leading-none mb-1">
                                        {vendorListings.reduce((sum, l) => sum + (l.views || 0), 0).toLocaleString()}
                                    </p>
                                    <p className="text-[10px] font-bold uppercase text-gray-400 dark:text-gray-500 tracking-[0.2em]">
                                        Total Views
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* CTA Section */}
                        <div className="flex flex-col gap-3 w-full md:w-auto">
                            {vendorPhone && (
                                <a
                                    href={`tel:${vendorPhone}`}
                                    className="flex items-center justify-center gap-3 px-8 py-4 bg-tumbi-600 hover:bg-tumbi-700 text-white rounded-2xl font-bold shadow-xl shadow-tumbi-200 dark:shadow-none transition-all active:scale-[0.97] group"
                                >
                                    <PhoneIcon className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                                    {t.call} Now
                                </a>
                            )}
                        </div>
                    </div>
                </div>

                {/* Listings Grid */}
                <div className="space-y-6">
                    <div className="flex items-center gap-4">
                        <div className="h-px flex-1 bg-gray-100 dark:bg-dark-border"></div>
                        <h2 className="text-xs font-black uppercase tracking-[0.3em] text-gray-400 dark:text-gray-500">
                            Vendor Inventory
                        </h2>
                        <div className="h-px flex-1 bg-gray-100 dark:bg-dark-border"></div>
                    </div>

                    {vendorListings.length === 0 ? (
                        <div className="text-center py-20 bg-white dark:bg-dark-card rounded-3xl border border-dashed border-gray-200 dark:border-dark-border">
                            <p className="text-gray-500 dark:text-dark-subtext">{t.noItemsFound}</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                            {vendorListings.map(item => (
                                <ListingCard
                                    key={item.id}
                                    listing={item}
                                    onClick={() => onOpenListing(String(item.id))}
                                    language={language}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

// --- Saved View ---
export const SavedView = ({ listings, onOpen, savedIds, onToggleSave, language }: { listings: Listing[], onOpen: (id: string) => void, savedIds: Set<string>, onToggleSave: (id: string) => void, language: Language }) => {
    const savedListings = listings.filter(l => savedIds.has(String(l.id)));
    const t = translations[language];
    return (
        <div className="max-w-4xl mx-auto p-4 pb-24">
             <h2 className="text-2xl font-bold mb-4 dark:text-dark-text">{t.saved}</h2>
             {savedListings.length === 0 ? <div className="text-center py-20 text-gray-500 dark:text-dark-subtext"><p>{t.noSavedItems}</p></div> :
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">{savedListings.map(item => (<ListingCard key={item.id} listing={item} onClick={() => onOpen(String(item.id))} isSaved={true} onToggleSave={(e) => { e.stopPropagation(); onToggleSave(String(item.id)); }} language={language} />))}</div>}
        </div>
    );
};

// --- Company Search Card ---
export const CompanyCard = ({ company, onClick, language }: { company: CompanySummary; onClick: () => void; language: Language }) => {
    return (
        <button onClick={onClick} className="w-full text-left bg-white dark:bg-dark-card border border-gray-100 dark:border-dark-border rounded-2xl p-4 shadow-sm hover:border-tumbi-300 dark:hover:border-tumbi-700 hover:shadow-md transition-all group">
            <div className="flex items-center gap-3">
                <Avatar src={company.image} name={company.name} size="lg" />
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                        <h3 className="font-bold text-gray-900 dark:text-dark-text truncate">{company.name}</h3>
                        {company.isVerified && <VerifiedIcon className="w-4 h-4 text-blue-500 flex-shrink-0" />}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-dark-subtext truncate">Owner: {company.ownerName}</p>
                    <p className="text-xs text-tumbi-600 dark:text-tumbi-400 font-semibold mt-1">{company.productCount} product{company.productCount === 1 ? '' : 's'}</p>
                </div>
                <ChevronRightIcon className="w-5 h-5 text-gray-300 group-hover:text-tumbi-500 group-hover:translate-x-0.5 transition-all" />
            </div>
        </button>
    );
};

// --- Messages View ---
export const MessagesView = ({ user, onOpenChat, onUnreadCountChange, language }: { user: User, onOpenChat: (session: ChatSession) => void, onUnreadCountChange?: (count: number) => void, language: Language }) => {
    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const t = translations[language];
    const loadConversations = useCallback(async () => {
        const token = localStorage.getItem('token');
        if (!token) { setLoading(false); return; }
        setLoading(true);
        setLoadError('');
        try {
            const res = await fetch(`${API_URL}/api/conversations`, { headers: { 'x-access-token': token } });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || t.failedToLoadMessages);
            if (!Array.isArray(data)) throw new Error(t.failedToLoadMessages);
            setSessions(data);
            onUnreadCountChange?.(data.reduce((sum: number, s: ChatSession) => sum + (s.unreadCount || 0), 0));
        } catch (error) {
            console.error(error);
            setLoadError(error instanceof Error ? error.message : t.failedToLoadMessages);
        } finally {
            setLoading(false);
        }
    }, [onUnreadCountChange, t.failedToLoadMessages]);

    useEffect(() => { void loadConversations(); }, [loadConversations, user.id]);

    return (
        <section className="mx-auto my-2 flex h-[calc(100dvh-220px)] min-h-[360px] max-w-4xl flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-md dark:border-dark-border dark:bg-dark-card">
            <header className="flex items-center justify-between border-b bg-gray-50 p-4 dark:border-dark-border dark:bg-dark-bg">
                <h2 className="text-lg font-bold dark:text-dark-text">{t.messages}</h2>
                {!loading && !loadError && <span className="text-sm text-gray-500">{sessions.length}</span>}
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto">
                {loading ? (
                    <div className="flex h-full items-center justify-center gap-3 text-gray-500">
                        <RefreshCwIcon className="h-5 w-5 animate-spin" />
                        <span>{t.loading}</span>
                    </div>
                ) : loadError ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                        <p className="text-sm text-red-600">{loadError}</p>
                        <button onClick={() => void loadConversations()} className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-gray-50 dark:border-dark-border dark:hover:bg-dark-bg">{t.retry}</button>
                    </div>
                ) : sessions.length === 0 ? (
                    <div className="flex h-full items-center justify-center p-6 text-center text-gray-500">{t.noMessages}</div>
                ) : (
                    <div className="divide-y dark:divide-dark-border">
                        {sessions.map(session => (
                            <button key={session.conversationId} type="button" onClick={() => { setSessions(current => current.map(item => item.conversationId === session.conversationId ? { ...item, unreadCount: 0 } : item)); onOpenChat(session); }} className="flex w-full items-center space-x-3 p-4 text-left transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-tumbi-600 dark:hover:bg-dark-bg">
                                <div className="relative shrink-0">
                                    <Avatar src={session.otherUserImage} name={session.otherUserName} size="md" />
                                    {!!session.unreadCount && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-tumbi-600 dark:border-dark-card" />}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h3 className="truncate text-sm font-bold dark:text-dark-text">{session.otherUserName}</h3>
                                    <p className="truncate text-xs text-tumbi-600">{session.listingTitle}</p>
                                    <p className="truncate text-xs text-gray-500">{session.lastMessage}</p>
                                </div>
                                {!!session.unreadCount && <span className="shrink-0 rounded-full bg-tumbi-600 px-2 py-0.5 text-xs font-semibold text-white">{session.unreadCount}</span>}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
};

// --- Profile View ---
export const ProfileView = ({ user, listings, onLogout, onOpenListing, onEditListing, onDeleteListing, onEditProfile, onSaveProfile, onOpenAbout, onManageAds, onManageNews, language }: { user: User, listings: Listing[], onLogout: () => void, onOpenListing: (id: string) => void, onEditListing: (listing: Listing) => void, onDeleteListing: (id: string) => void, onEditProfile: () => void, onSaveProfile: (data: any) => void, onOpenAbout: () => void, onManageAds: () => void, onManageNews: () => void, language: Language }) => {
    const [subPage, setSubPage] = useState<'main' | 'my-listings' | 'settings' | 'notifications' | 'about'>('main');
    const [userListings, setUserListings] = useState<Listing[]>([]);
    const t = translations[language];
    
    useEffect(() => {
        const fetchUserListings = async () => {
            const token = localStorage.getItem('token');
            const url = user?.isAdmin ? `${API_URL}/api/listings?limit=1000` : `${API_URL}/api/listings?userId=${user?.id}`;
            const response = await fetch(url, { headers: { 'x-access-token': token || '' } });
            if (response.ok) { setUserListings(await response.json()); }
        };
        if (user) fetchUserListings();
    }, [user]);
    
    const myListings = userListings.length > 0 ? userListings : listings.filter(l => l.sellerId === String(user.id));
    
    const menuItems = [
        { id: 'my-listings', label: user?.isAdmin ? t.allAds : t.myAds, icon: <BookmarkIcon className="w-5 h-5" /> },
        { id: 'settings', label: t.editProfile, icon: <UserIcon className="w-5 h-5" /> },
        { id: 'notifications', label: t.notificationSettingsTitle, icon: <BellIcon className="w-5 h-5" /> },
        { id: 'about', label: t.aboutHelp, icon: <HelpCircleIcon className="w-5 h-5" /> },
        ...(user.isAdmin ? [{ id: 'manage-ads', label: t.manageSponsorAds, icon: <ShareIcon className="w-5 h-5" /> }] : []),
        ...(user.isAdmin ? [{ id: 'manage-news', label: t.manageConstructionNews, icon: <NewspaperIcon className="w-5 h-5" /> }] : []),
    ];

    const renderMobileView = () => {
        if (subPage === 'notifications') {
            return (
                <div className="mx-auto max-w-4xl p-4 pb-24 lg:hidden">
                    <div className="mb-6 flex items-center gap-4">
                        <button onClick={() => setSubPage('main')} aria-label={t.back} className="rounded-full p-2 transition-colors hover:bg-gray-100 dark:hover:bg-dark-bg"><ChevronLeftIcon className="h-6 w-6 dark:text-dark-text" /></button>
                        <h2 className="text-2xl font-bold dark:text-dark-text">{t.notificationSettingsTitle}</h2>
                    </div>
                    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-dark-border dark:bg-dark-card">
                        <NotificationSettings language={language} />
                    </div>
                </div>
            );
        }

        if (subPage === 'my-listings') {
            return (
                <div className="max-w-4xl mx-auto p-4 pb-24">
                    <div className="flex items-center space-x-4 mb-6"><button onClick={() => setSubPage('main')} className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-full transition-colors"><ChevronLeftIcon className="w-6 h-6 dark:text-dark-text" /></button><h2 className="text-2xl font-bold dark:text-dark-text">{user?.isAdmin ? t.allAds : t.myAds}</h2></div>
                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">{myListings.map(item => (<ListingCard key={item.id} listing={item} onClick={() => onOpenListing(String(item.id))} showActions={true} onEdit={onEditListing} onDelete={onDeleteListing} language={language} />))}</div>
                </div>
            );
        }

        return (
            <div className="max-w-4xl mx-auto p-4 pb-24 lg:hidden">
                <div className="bg-white dark:bg-dark-card rounded-xl p-6 mb-6 flex items-center space-x-4 shadow-sm border border-gray-100 dark:border-dark-border">
                    <Avatar src={user.profileImage} name={user.name} size="xl" />
                    <div className="flex-1 min-w-0">
                        <h2 className="text-xl font-bold dark:text-dark-text truncate">{user.companyName || user.name}</h2>
                        <p className="text-gray-400 text-xs mt-1">{user.location} • {user.phone}</p>
                    </div>
                    <button onClick={onEditProfile} className="p-2 bg-gray-50 dark:bg-dark-bg rounded-full text-gray-500 hover:text-tumbi-600 transition-colors"><SettingsIcon className="w-5 h-5" /></button>
                </div>
                <div className="space-y-2">
                    {menuItems.map(item => (
                        <button key={item.id} onClick={() => {
                            if (item.id === 'settings') onEditProfile();
                            else if (item.id === 'about') onOpenAbout();
                            else if (item.id === 'manage-ads') onManageAds();
                            else if (item.id === 'manage-news') onManageNews();
                            else setSubPage(item.id as any);
                        }} className="w-full flex items-center justify-between p-4 bg-white dark:bg-dark-card rounded-xl border border-gray-100 dark:border-dark-border font-bold text-gray-700 dark:text-dark-text hover:border-tumbi-200 transition-all group">
                            <div className="flex items-center gap-3">
                                <span className="text-gray-400 group-hover:text-tumbi-600 transition-colors">{item.icon}</span>
                                <span>{item.label}</span>
                            </div>
                            <ChevronRightIcon className="w-5 h-5 opacity-30" />
                        </button>
                    ))}
                    <button onClick={onLogout} className="w-full flex items-center p-4 bg-white dark:bg-dark-card rounded-xl border border-red-100 dark:border-red-900/30 text-red-600 font-bold hover:bg-red-50 dark:hover:bg-red-950/20 transition-all">
                        <div className="flex items-center gap-3">
                            <LogOutIcon className="w-5 h-5" />
                            <span>{t.logout}</span>
                        </div>
                    </button>
                </div>
            </div>
        );
    };

    const renderDesktopView = () => {
        const activeItem = subPage === 'main' ? 'my-listings' : subPage;

        return (
            <div className="hidden lg:flex max-w-7xl mx-auto gap-8 p-4 pt-8">
                {/* Sidebar */}
                <div className="w-80 flex-shrink-0 space-y-4">
                    <div className="bg-white dark:bg-dark-card rounded-2xl border border-gray-100 dark:border-dark-border p-8 text-center relative shadow-sm">
                        <div className="absolute top-4 right-4 flex items-center gap-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                            <span>{t.select}</span>
                            <SettingsIcon className="w-4 h-4" />
                        </div>
                        <div className="inline-block relative mb-4">
                            <Avatar src={user.profileImage} name={user.name} size="xl" />
                        </div>
                        <h2 className="text-xl font-black text-gray-900 dark:text-dark-text truncate px-2">{user.companyName || user.name}</h2>
                        <p className="text-gray-400 text-sm mt-1">{user.phone}</p>
                    </div>

                    <div className="bg-white dark:bg-dark-card rounded-2xl border border-gray-100 dark:border-dark-border overflow-hidden shadow-sm">
                        <div className="divide-y divide-gray-50 dark:divide-dark-border">
                            {menuItems.map(item => (
                                <button
                                    key={item.id}
                                    onClick={() => {
                                        if (item.id === 'settings') onEditProfile();
                                        else if (item.id === 'about') onOpenAbout();
                                        else if (item.id === 'manage-ads') onManageAds();
                                        else if (item.id === 'manage-news') onManageNews();
                                        else setSubPage(item.id as any);
                                    }}
                                    className={`w-full flex items-center gap-3 px-6 py-4 transition-all ${activeItem === item.id ? 'bg-tumbi-50 text-tumbi-700 dark:bg-tumbi-900/30 dark:text-tumbi-400' : 'text-gray-600 dark:text-dark-subtext hover:bg-gray-50 dark:hover:bg-dark-bg'}`}
                                >
                                    <span className={activeItem === item.id ? 'text-tumbi-600' : 'text-gray-400'}>{item.icon}</span>
                                    <span className="text-sm font-bold">{item.label}</span>
                                </button>
                            ))}
                            <button
                                onClick={onLogout}
                                className="w-full flex items-center gap-3 px-6 py-4 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 transition-all font-bold"
                            >
                                <LogOutIcon className="w-5 h-5" />
                                <span className="text-sm">{t.logout}</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Content Area */}
                <div className="flex-1 bg-white dark:bg-dark-card rounded-3xl border border-gray-100 dark:border-dark-border shadow-sm min-h-[600px] flex flex-col">
                    <header className="px-8 py-6 border-b border-gray-50 dark:border-dark-border">
                        <h2 className="text-2xl font-black text-gray-900 dark:text-dark-text">
                            {menuItems.find(i => i.id === activeItem)?.label}
                        </h2>
                    </header>
                    <div className="flex-1 p-8 overflow-y-auto">
                        {activeItem === 'my-listings' && (
                            <>
                                {myListings.length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
                                        <div className="w-64 h-48 bg-gray-50 dark:bg-dark-bg rounded-full flex items-center justify-center relative opacity-50">
                                             <svg className="w-32 h-32 text-gray-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L2 22"/><path d="M2 2l20 20"/></svg>
                                             <div className="absolute -top-4 right-0 w-24 h-12 bg-tumbi-100 dark:bg-tumbi-900/40 rounded-full blur-xl animate-pulse"></div>
                                        </div>
                                        <div>
                                            <p className="text-lg font-bold text-gray-500 dark:text-dark-subtext">There are no adverts yet.</p>
                                            <p className="text-sm text-gray-400">Create new one now!</p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
                                        {myListings.map(item => (
                                            <ListingCard
                                                key={item.id}
                                                listing={item}
                                                onClick={() => onOpenListing(String(item.id))}
                                                showActions={true}
                                                onEdit={onEditListing}
                                                onDelete={onDeleteListing}
                                                language={language}
                                            />
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                        {activeItem === 'settings' && (
                            <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                                <EditProfileForm user={user} onSave={onSaveProfile} language={language} />
                            </div>
                        )}
                        {activeItem === 'notifications' && (
                            <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                                <NotificationSettings language={language} />
                            </div>
                        )}
                        {activeItem === 'about' && (
                            <div className="animate-in fade-in slide-in-from-right-4 duration-300 max-w-2xl mx-auto">
                                <AboutContent language={language} />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <>
            {renderMobileView()}
            {renderDesktopView()}
        </>
    );
};

// --- Chat Conversation View ---
export const ChatConversationView = ({ session, user, onBack, language }: { session: ChatSession; user: User; onBack: () => void; language: Language }) => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isSending, setIsSending] = useState(false);
    const [error, setError] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const t = translations[language];

    const loadMessages = useCallback(async () => {
        const token = localStorage.getItem('token');
        if (!user || !token) {
            setIsLoading(false);
            setError(t.failedToLoadMessages);
            return;
        }
        try {
            const res = await fetch(`${API_URL}/api/conversations/${session.conversationId}/messages`, { headers: { 'x-access-token': token }, cache: 'no-store' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || t.failedToLoadMessages);
            if (!Array.isArray(data)) throw new Error(t.failedToLoadMessages);
            setMessages(data);
            setError('');
        } catch(error) {
            console.error(error);
            setError(error instanceof Error ? error.message : t.failedToLoadMessages);
        } finally {
            setIsLoading(false);
        }
    }, [session.conversationId, t.failedToLoadMessages, user]);

    useEffect(() => {
        void loadMessages();
        const interval = setInterval(() => void loadMessages(), 5000);
        return () => clearInterval(interval);
    }, [loadMessages]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length]);

    const handleSend = async () => {
        const token = localStorage.getItem('token');
        const content = newMessage.trim();
        if (!content || !user || !token || isSending) return;
        setIsSending(true);
        setError('');
        try {
            const res = await fetch(`${API_URL}/api/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-access-token': token }, body: JSON.stringify({ conversationId: parseInt(session.conversationId), receiverId: parseInt(session.otherUserId), content }) });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || t.failedToSendMessage);
            setNewMessage('');
            await loadMessages();
        } catch (error) {
            console.error(error);
            setError(error instanceof Error ? error.message : t.failedToSendMessage);
        } finally {
            setIsSending(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:pointer-events-none sm:items-end sm:justify-end sm:bg-transparent sm:p-6">
            <section role="dialog" aria-label={`${session.otherUserName} ${t.messages}`} className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl dark:bg-dark-bg sm:pointer-events-auto sm:h-[min(680px,calc(100dvh-3rem))] sm:w-[420px] sm:rounded-2xl sm:border sm:border-gray-200 dark:sm:border-dark-border">
                <header className="flex shrink-0 items-center border-b bg-white p-4 dark:border-dark-border dark:bg-dark-card">
                    <button onClick={onBack} aria-label={t.back} className="mr-2 rounded-full p-2 transition-colors hover:bg-gray-100 dark:hover:bg-dark-bg"><ChevronLeftIcon className="h-5 w-5 dark:text-dark-text" /></button>
                    <Avatar src={session.otherUserImage} name={session.otherUserName} size="sm" />
                    <div className="ml-3 min-w-0">
                        <h2 className="truncate font-bold text-gray-900 dark:text-dark-text">{session.otherUserName}</h2>
                        <p className="truncate text-xs text-gray-500">{session.listingTitle}</p>
                    </div>
                </header>
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
                    {isLoading ? (
                        <div className="flex h-full items-center justify-center gap-3 text-gray-500">
                            <RefreshCwIcon className="h-5 w-5 animate-spin" />
                            <span>{t.loading}</span>
                        </div>
                    ) : messages.length === 0 && !error ? (
                        <div className="flex h-full items-center justify-center text-center text-sm text-gray-500">{t.noMessages}</div>
                    ) : messages.map(msg => {
                        const isMe = String(msg.sender_id) === String(user.id);
                        return <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-sm ${isMe ? 'bg-tumbi-600 text-white' : 'bg-gray-100 text-gray-900 dark:bg-dark-card dark:text-dark-text'}`}>{msg.content}</div></div>;
                    })}
                    <div ref={messagesEndRef} />
                </div>
                {error && <div role="alert" className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 text-sm text-red-600"><p>{error}</p><button type="button" onClick={() => void loadMessages()} className="shrink-0 font-semibold underline">{t.retry}</button></div>}
                <form onSubmit={event => { event.preventDefault(); void handleSend(); }} className="flex shrink-0 items-end space-x-2 border-t bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-dark-border dark:bg-dark-card sm:pb-3">
                    <textarea rows={1} maxLength={2000} className="max-h-28 min-h-11 flex-grow resize-y rounded-2xl border px-4 py-3 text-sm leading-5 outline-none focus:border-tumbi-600 dark:border-dark-border dark:bg-dark-bg dark:text-dark-text" placeholder={t.typeMessage} value={newMessage} onChange={event => setNewMessage(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void handleSend(); } }} />
                    <button type="submit" disabled={!newMessage.trim() || isSending} className="min-h-11 rounded-xl bg-tumbi-600 px-4 text-sm font-semibold text-white disabled:opacity-50">{isSending ? <RefreshCwIcon className="h-4 w-4 animate-spin" /> : t.send}</button>
                </form>
            </section>
        </div>
    );
};

// --- Detail View (Redesigned) ---
export const DetailView = ({ listing, onBack, isSaved, onToggleSave, user, onEdit, onChat, onOpenVendor, language }: { listing: Listing | null; onBack: () => void; isSaved: boolean; onToggleSave: (id: string) => void; user: User | null; onEdit: (listing: Listing) => void; onChat: (listing: Listing) => void; onOpenVendor?: (id: string) => void; language: Language }) => {
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchEnd, setTouchEnd] = useState<number | null>(null);
    const [loadedImages, setLoadedImages] = useState<Set<number>>(new Set());
    const t = translations[language];

    // Compute safe defaults from listing or fallbacks - ALL hooks must run before any early return
    const safeListing = listing || {
        id: '0',
        title: '',
        price: 0,
        unit: 'pcs',
        location: '',
        mainCategory: '',
        subCategory: '',
        description: '',
        imageUrls: [],
        createdAt: new Date(),
        sellerName: '',
        sellerId: undefined,
        sellerPhone: undefined,
        sellerImage: undefined,
        sellerCompanyName: undefined,
        isVerified: false,
        contact_phone: undefined
    } as Listing;

    const isOwner = !!(user && safeListing.sellerId && String(user.id) === String(safeListing.sellerId));
    const imageUrls = Array.isArray(safeListing.imageUrls) && safeListing.imageUrls.length > 0 ? safeListing.imageUrls : ['https://picsum.photos/800/600?random=42'];
    const { mainLabel, subLabel } = getCategoryLabel(safeListing.mainCategory, safeListing.subCategory, language);

    // Preload adjacent images for instant swiping
    useEffect(() => {
        if (!listing || imageUrls.length <= 1) return;
        const nextIdx = (currentImageIndex + 1) % imageUrls.length;
        const prevIdx = (currentImageIndex - 1 + imageUrls.length) % imageUrls.length;
        [nextIdx, prevIdx].forEach(idx => {
            if (!loadedImages.has(idx)) {
                const img = new Image();
                img.src = imageUrls[idx];
                img.onload = () => setLoadedImages(prev => new Set(prev).add(idx));
            }
        });
    }, [currentImageIndex, imageUrls, loadedImages, listing]);

    // Swipe Logic
    const minSwipeDistance = 50;
    const onTouchStart = (e: React.TouchEvent) => { setTouchEnd(null); setTouchStart(e.targetTouches[0].clientX); };
    const onTouchMove = (e: React.TouchEvent) => setTouchEnd(e.targetTouches[0].clientX);
    const onTouchEnd = () => {
        if (!touchStart || !touchEnd) return;
        const distance = touchStart - touchEnd;
        if (distance > minSwipeDistance) nextImage();
        if (distance < -minSwipeDistance) prevImage();
    };

    const nextImage = () => imageUrls.length > 1 && setCurrentImageIndex(prev => (prev + 1) % imageUrls.length);
    const prevImage = () => imageUrls.length > 1 && setCurrentImageIndex(prev => (prev - 1 + imageUrls.length) % imageUrls.length);

    // Share logic
    const handleShare = async () => {
        try {
            const mainCat = (safeListing.mainCategory || safeListing.main_category || 'general').toLowerCase().replace(/[^a-z0-9]+/g, '_');
            const subCat = (safeListing.subCategory || safeListing.sub_category || 'general').toLowerCase().replace(/[^a-z0-9]+/g, '_');
            const slug = safeListing.shareSlug || safeListing.share_slug || safeListing.id;
            const shareUrl = `${window.location.origin}/${encodeURIComponent(mainCat)}/${encodeURIComponent(subCat)}/${encodeURIComponent(slug)}`;
            await Share.share({
                title: safeListing.title,
                text: `${safeListing.title} - ${t.currency} ${safeListing.price.toLocaleString()}\nCheck this out on Tumbi!`,
                url: shareUrl,
                dialogTitle: 'Share Listing',
            });
        } catch (err) { console.error("Share failed:", err); }
    };

    // Strict validation function: at least 9 digits
    const isValidPhone = (phone?: string) => {
        if (!phone) return false;
        const digits = phone.replace(/\D/g, '');
        return digits.length >= 9;
    };

    const listingPhone = safeListing.contact_phone;
    const sellerPhone = safeListing.sellerPhone;
    const callNumber = isValidPhone(listingPhone) ? listingPhone : sellerPhone;

    // Format date for "posted X ago"
    const formatTimeAgo = (date: Date | string) => {
        const d = new Date(date);
        const diff = Date.now() - d.getTime();
        const mins = Math.floor(diff / 60000);
        if (mins < 1) return t.justNow;
        if (mins < 60) return `${mins} ${t.minsAgo}`;
        const hours = Math.floor(mins / 60);
        if (hours < 24) return `${hours} ${t.hoursAgo}`;
        const days = Math.floor(hours / 24);
        return `${days} ${t.daysAgo}`;
    };

    // Show loading state when listing is not yet loaded (e.g. external shared link)
    if (!listing) {
        return (
            <div className="fixed inset-0 z-50 bg-white dark:bg-dark-bg flex flex-col items-center justify-center animate-in fade-in duration-200">
                <div className="w-20 h-20 mb-6 rounded-3xl bg-tumbi-50 dark:bg-tumbi-900/30 flex items-center justify-center">
                    <RefreshCwIcon className="w-10 h-10 text-tumbi-600 animate-spin" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-dark-text mb-2">Loading Listing</h2>
                <p className="text-sm text-gray-500 dark:text-dark-subtext max-w-xs text-center">Fetching listing details...</p>
            </div>
        );
    }

    // Shared content blocks used in both mobile and desktop layouts
    const renderContentSection = () => (
        <>
            {/* Category badges + views */}
            <div className="flex items-center justify-between pt-5 pb-3">
                <div className="flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 bg-gray-100 dark:bg-dark-border text-[10px] font-bold uppercase tracking-wide rounded-md text-gray-600 dark:text-dark-text">{mainLabel}</span>
                    <span className="px-2.5 py-1 bg-tumbi-50 dark:bg-tumbi-900/30 text-tumbi-600 dark:text-tumbi-400 text-[10px] font-bold uppercase tracking-wide rounded-md">{subLabel}</span>
                </div>
                {safeListing.views !== undefined && (
                    <div className="flex items-center space-x-1 text-xs text-gray-400 dark:text-dark-subtext">
                        <EyeIcon className="w-3.5 h-3.5" />
                        <span>{formatViews(safeListing.views)}</span>
                    </div>
                )}
            </div>

            {/* Title */}
            <div className="flex items-start gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-dark-text leading-snug flex-1">{safeListing.title}</h1>
                {safeListing.isVerified && <VerifiedIcon className="w-5 h-5 text-blue-500 flex-shrink-0 mt-1" />}
            </div>

            {/* Price */}
            <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-black text-tumbi-600 dark:text-tumbi-400">
                    {t.currency} {safeListing.price.toLocaleString()}
                </span>
                <span className="text-sm text-gray-500 dark:text-dark-subtext font-medium">/{getUnitDisplay(safeListing.unit, language)}</span>
            </div>

            {/* Location + time */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500 dark:text-dark-subtext">
                <span className="flex items-center gap-1.5">
                    <MapPinIcon className="w-4 h-4" />
                    {safeListing.location}
                </span>
                {safeListing.createdAt && (
                    <span className="text-xs text-gray-400 dark:text-dark-subtext/70">
                        {formatTimeAgo(safeListing.createdAt)}
                    </span>
                )}
            </div>

            {/* Phone number highlight */}
            {callNumber && (
                <a 
                    href={`tel:${callNumber}`}
                    className="mt-4 flex items-center gap-3 p-3.5 bg-tumbi-50 dark:bg-tumbi-900/20 border border-tumbi-100 dark:border-tumbi-800 rounded-xl hover:bg-tumbi-100 dark:hover:bg-tumbi-900/30 transition-colors group"
                >
                    <div className="w-9 h-9 bg-tumbi-600 text-white rounded-lg flex items-center justify-center flex-shrink-0">
                        <PhoneIcon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-tumbi-600 dark:text-tumbi-400">{t.phone}</p>
                        <p className="font-bold text-gray-900 dark:text-dark-text text-sm truncate">{callNumber}</p>
                    </div>
                    <ChevronRightIcon className="w-4 h-4 text-tumbi-400 group-hover:translate-x-0.5 transition-transform" />
                </a>
            )}

            {/* Description */}
            <div className="mt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-dark-subtext mb-2">{t.description}</h3>
                <div className="bg-white dark:bg-dark-card border border-gray-100 dark:border-dark-border rounded-xl p-4">
                    <LinkifiedText text={safeListing.description} className="text-sm text-gray-700 dark:text-dark-subtext whitespace-pre-line leading-relaxed" />
                </div>
            </div>

            {/* Vendor Card */}
            {(() => {
                const sellerId = safeListing.sellerId;
                if (!sellerId) return null;
                return (
                    <div className="mt-6">
                        <div 
                            className="bg-white dark:bg-dark-card border border-gray-100 dark:border-dark-border rounded-xl p-4 flex items-center justify-between cursor-pointer hover:border-tumbi-200 dark:hover:border-tumbi-800 transition-colors group"
                            onClick={() => onOpenVendor?.(sellerId)}
                        >
                            <div className="flex items-center space-x-3">
                                <Avatar src={safeListing.sellerImage} name={safeListing.sellerName} size="md" />
                                <div>
                                    <div className="flex items-center gap-1.5">
                                        <p className="font-bold text-gray-900 dark:text-dark-text text-sm">{safeListing.sellerCompanyName || safeListing.sellerName}</p>
                                        {safeListing.isVerified && <VerifiedIcon className="w-4 h-4 text-blue-500" />}
                                    </div>
                                    <p className="text-xs text-tumbi-600 dark:text-tumbi-400 font-medium group-hover:underline">{t.viewVendor}</p>
                                </div>
                            </div>
                            <ChevronRightIcon className="w-5 h-5 text-gray-300 dark:text-dark-border group-hover:text-tumbi-500 transition-colors" />
                        </div>
                    </div>
                );
            })()}
        </>
    );

    // Shared image carousel component
    const renderImageCarousel = () => (
        <div className="relative bg-gray-50 dark:bg-dark-bg select-none">
            <div 
                className="relative w-full aspect-[3/2] sm:aspect-[4/3] overflow-hidden"
                onTouchStart={onTouchStart} 
                onTouchMove={onTouchMove} 
                onTouchEnd={onTouchEnd}
            >
                {/* Blur placeholder while loading */}
                {!loadedImages.has(currentImageIndex) && (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-full h-full bg-gradient-to-br from-tumbi-900/20 via-tumbi-800/10 to-gray-200/30 dark:from-tumbi-900/40 dark:via-tumbi-800/20 dark:to-gray-900/40 animate-pulse"></div>
                        <RefreshCwIcon className="w-8 h-8 text-white/60 dark:text-gray-400/60 animate-spin absolute" />
                    </div>
                )}

                {/* Main image - object-contain for optimized display on big screens */}
                <img 
                    src={imageUrls[currentImageIndex]} 
                    alt={safeListing.title} 
                    className={`w-full h-full object-contain transition-opacity duration-300 ${loadedImages.has(currentImageIndex) ? 'opacity-100' : 'opacity-0'}`}
                    draggable="false"
                    onLoad={() => setLoadedImages(prev => new Set(prev).add(currentImageIndex))}
                />

                {/* Blurred adjacent image as background while loading */}
                {imageUrls.length > 1 && !loadedImages.has(currentImageIndex) && (
                    <img 
                        src={imageUrls[(currentImageIndex + 1) % imageUrls.length]} 
                        alt="" 
                        className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-30"
                        draggable="false"
                        aria-hidden="true"
                    />
                )}

                {/* Image counter badge */}
                {imageUrls.length > 1 && (
                    <div className="absolute top-3 right-3 px-2.5 py-1 bg-black/50 backdrop-blur-sm text-white text-xs font-bold rounded-full">
                        {currentImageIndex + 1} / {imageUrls.length}
                    </div>
                )}

                {/* Navigation arrows (desktop) */}
                {imageUrls.length > 1 && (
                    <>
                        <button 
                            onClick={(e) => { e.stopPropagation(); prevImage(); }} 
                            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 p-2.5 bg-black/30 hover:bg-black/50 text-white rounded-full transition-colors"
                            aria-label="Previous image"
                        >
                            <ChevronLeftIcon className="w-5 h-5" />
                        </button>
                        <button 
                            onClick={(e) => { e.stopPropagation(); nextImage(); }} 
                            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 p-2.5 bg-black/30 hover:bg-black/50 text-white rounded-full transition-colors"
                            aria-label="Next image"
                        >
                            <ChevronRightIcon className="w-5 h-5" />
                        </button>
                    </>
                )}

                {/* Dots indicator */}
                {imageUrls.length > 1 && (
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex space-x-1.5">
                        {imageUrls.map((_, i) => (
                            <button 
                                key={i} 
                                onClick={() => setCurrentImageIndex(i)}
                                className={`h-1.5 rounded-full transition-all duration-300 ${i === currentImageIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/70'}`}
                                aria-label={`Go to image ${i + 1}`}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Thumbnail strip - compact for efficiency */}
            {imageUrls.length > 1 && (
                <div className="flex gap-1.5 px-3 py-2 bg-gray-50 dark:bg-dark-bg overflow-x-auto">
                    {imageUrls.map((url, i) => (
                        <button 
                            key={i}
                            onClick={() => setCurrentImageIndex(i)}
                            className={`relative flex-shrink-0 w-14 h-10 rounded overflow-hidden transition-all duration-200 ${i === currentImageIndex ? 'ring-2 ring-tumbi-400' : 'opacity-50 hover:opacity-100'}`}
                        >
                            <img src={url} alt="" className="w-full h-full object-cover" loading="lazy" />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );

    // Shared bottom action bar
    const renderActionBar = () => (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-dark-card/95 backdrop-blur-md border-t border-gray-100 dark:border-dark-border pb-safe">
            <div className="max-w-3xl mx-auto px-4 py-3">
                {isOwner ? (
                    <button 
                        onClick={() => onEdit(safeListing)} 
                        className="w-full bg-tumbi-600 hover:bg-tumbi-700 text-white font-bold py-3.5 rounded-xl transition-all active:scale-[0.98] shadow-lg shadow-tumbi-200 dark:shadow-none"
                    >
                        {t.edit}
                    </button>
                ) : (
                    <div className="grid grid-cols-2 gap-3">
                        <a 
                            href={`tel:${callNumber}`} 
                            className="flex items-center justify-center gap-2 border-2 border-tumbi-500 text-tumbi-600 dark:text-tumbi-400 font-bold py-3.5 rounded-xl hover:bg-tumbi-50 dark:hover:bg-tumbi-900/20 transition-all active:scale-[0.98]"
                        >
                            <PhoneIcon className="w-4 h-4" />
                            {t.call}
                        </a>
                        <button 
                            onClick={() => onChat(safeListing)} 
                            className="flex items-center justify-center gap-2 bg-tumbi-600 hover:bg-tumbi-700 text-white font-bold py-3.5 rounded-xl transition-all active:scale-[0.98] shadow-lg shadow-tumbi-200 dark:shadow-none"
                        >
                            <MessageCircleIcon className="w-4 h-4" />
                            {t.chat}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="fixed inset-0 z-50 bg-white dark:bg-dark-bg overflow-y-auto animate-in slide-in-from-right duration-300">
            {/* ===== Sticky Top Bar ===== */}
            <header className="sticky top-0 z-40 bg-white/95 dark:bg-dark-card/95 backdrop-blur-md border-b border-gray-100 dark:border-dark-border">
                <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
                    <button 
                        onClick={onBack} 
                        className="p-2 -ml-2 rounded-full hover:bg-gray-100 dark:hover:bg-dark-bg transition-colors text-gray-700 dark:text-dark-text"
                        aria-label="Back"
                    >
                        <ArrowLeftIcon className="w-5 h-5" />
                    </button>
                    <div className="flex items-center space-x-1">
                        <button 
                            onClick={() => onToggleSave(String(safeListing.id))} 
                            className={`p-2 rounded-full transition-colors ${isSaved ? 'text-tumbi-600' : 'text-gray-500 dark:text-dark-subtext hover:bg-gray-100 dark:hover:bg-dark-bg'}`}
                            aria-label="Save"
                        >
                            <BookmarkIcon className="w-5 h-5" filled={isSaved} />
                        </button>
                        <button 
                            onClick={handleShare} 
                            className="p-2 rounded-full text-gray-500 dark:text-dark-subtext hover:bg-gray-100 dark:hover:bg-dark-bg transition-colors"
                            aria-label="Share"
                        >
                            <ShareIcon className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            </header>

            {/* ===== Mobile & Tablet Layout (stacked) ===== */}
            <div className="lg:hidden">
                {renderImageCarousel()}
                <div className="max-w-3xl mx-auto px-4 pb-32">
                    {renderContentSection()}
                </div>
                {renderActionBar()}
            </div>

            {/* ===== Desktop Layout (side-by-side) ===== */}
            <div className="hidden lg:flex max-w-7xl mx-auto gap-2">
                {/* Scrollable Detail Section (Left Sidebar) */}
                <div className="lg:w-[35%] min-h-[calc(100vh-56px)] pb-32 px-4 border-r border-gray-100 dark:border-dark-border">
                    {renderContentSection()}
                </div>

                {/* Fixed Image Section (Large Right Area) */}
                <div className="lg:w-[65%] sticky top-14 h-[calc(100vh-56px)] overflow-y-auto bg-gray-50/50 dark:bg-dark-bg/50">
                    {renderImageCarousel()}
                </div>
            </div>

            {/* Desktop Action Bar */}
            <div className="hidden lg:block">
                {renderActionBar()}
            </div>
        </div>
    );
}



