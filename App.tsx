
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { getCategories, getSubCategories, getCities } from './constants';
import { Listing, ViewState, User, ChatSession, CompanySummary, SponsorAd } from './types';
import { ListingCard, CompanyCard, AddListingForm, DetailView, SavedView, MessagesView, ProfileView, AuthModal, ChatConversationView, EditProfileModal, VendorProfileView, MaintenanceView, AboutModal, RecentlyAddedSection, DesktopSidebar, AdBanner } from './components/Components';
import AdminAdsManager from './components/AdminAdsManager';
import AdminNewsManager from './components/AdminNewsManager';
import { NewsArticleView, NewsHomeSection, NewsListView } from './components/NewsViews';
import ThemeToggle from './components/ThemeToggle';
import NotificationSettings from './components/NotificationSettings';


import { SearchIcon, PlusIcon, HomeIcon, UserIcon, MessageCircleIcon, SaveIcon, RefreshCwIcon, XIcon, DownloadIcon, ShareIcon, TumbiLogo, HelpCircleIcon, NewspaperIcon } from './components/Icons';
import LanguageToggle from './components/LanguageToggle';
import { translations, Language } from './translations';
import { App as CapApp } from '@capacitor/app';
import { setPageSeo } from './src/seo';
import { getListingPath } from './src/listingUrl';

// Ensure API_URL is strictly from environment or local dev
const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const API_URL = import.meta.env.VITE_API_URL || (isLocal ? "http://localhost:8787" : "https://tumbi-backend.bekalu77.workers.dev");

const PAGE_SIZE = 12;
const PWA_INSTALLED_STORAGE_KEY = 'tumbi:pwa-installed';

function isPwaInstallationRemembered(): boolean {
  try {
    return localStorage.getItem(PWA_INSTALLED_STORAGE_KEY) === 'true';
  } catch (storageError) {
    console.error('Failed to read PWA installation state:', storageError);
    return false;
  }
}

function rememberPwaInstallation(): void {
  try {
    localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, 'true');
  } catch (storageError) {
    console.error('Failed to remember PWA installation state:', storageError);
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [isUserLoading, setIsUserLoading] = useState(true);
  const [language, setLanguage] = useState<Language>('am');
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(isPwaInstallationRemembered);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [showInstallInstructions, setShowInstallInstructions] = useState(false);
  const [dismissedInstall, setDismissedInstall] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  const [listings, setListings] = useState<Listing[]>([]);
  const [recentListings, setRecentListings] = useState<Listing[]>([]);
  const [isListingsLoading, setIsListingsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const t = translations[language];

  const [selectedMainCategory, setSelectedMainCategory] = useState('all');
  const [selectedSubCategory, setSelectedSubCategory] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [selectedCity, setSelectedCity] = useState(t.allCities);
  const [sortBy, setSortBy] = useState('popular');
  
  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    mainCategory: 'all',
    subCategory: 'all',
    city: 'All Cities',
    sortBy: 'popular'
  });

  const [viewState, setViewState] = useState<ViewState>('home');
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [selectedNewsSlug, setSelectedNewsSlug] = useState<string | null>(null);
  const [listingLoadError, setListingLoadError] = useState(false);
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);
  const [activeChat, setActiveChat] = useState<ChatSession | null>(null);
  const [chatReturnView, setChatReturnView] = useState<'details' | 'messages'>('messages');
  const [editingListing, setEditingListing] = useState<Listing | undefined>(undefined);
  const [isSavingListing, setIsSavingListing] = useState(false);
  const [savedListingIds, setSavedListingIds] = useState<Set<string>>(new Set());

  const [sponsorAds, setSponsorAds] = useState<SponsorAd[]>([]);
  
  const [currentAdIndex, setCurrentAdIndex] = useState(0);

  const currentSponsorAd = sponsorAds[currentAdIndex];

  const [isDarkMode, setIsDarkMode] = useState(false);

  const toggleTheme = () => {
    setIsDarkMode(prev => {
      const newVal = !prev;
      if (newVal) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', 'light');
      }
      return newVal;
    });
  };
  const [totalUnreadMessages, setTotalUnreadMessages] = useState(0);

  const loaderRef = useRef<HTMLDivElement>(null);
  const lastBackPressTime = useRef<number>(0);

  const categories = useMemo(() => getCategories(language), [language]);
  const subCategories = useMemo(() => getSubCategories(language, selectedMainCategory), [language, selectedMainCategory]);
  const cities = useMemo(() => getCities(language), [language]);
  const companyResults = useMemo<CompanySummary[]>(() => {
    if (!appliedFilters.search.trim()) return [];

    const companies = new Map<string, CompanySummary>();
    listings.forEach(listing => {
      if (!listing.sellerId) return;
      const existing = companies.get(listing.sellerId);
      if (existing) {
        existing.productCount += 1;
        return;
      }

      companies.set(listing.sellerId, {
        id: listing.sellerId,
        name: listing.sellerCompanyName || listing.sellerName,
        ownerName: listing.sellerName,
        phone: listing.sellerPhone || listing.contact_phone,
        image: listing.sellerImage,
        location: listing.location,
        isVerified: listing.isVerified,
        productCount: 1
      });
    });
    return Array.from(companies.values());
  }, [appliedFilters.search, listings]);

  const openVendor = (vendorId: string, pushState = true) => {
    setSelectedVendorId(vendorId);
    setViewState('vendor-profile');
    if (pushState) {
      window.history.pushState({ sellerId: vendorId }, '', `/seller/${encodeURIComponent(vendorId)}`);
    }
  };

  const closeVendor = () => {
    setSelectedVendorId(null);
    setViewState('home');
    window.history.replaceState({}, '', `${window.location.origin}/`);
  };

  const openNewsArticle = (slug: string, pushState = true) => {
    setSelectedNewsSlug(slug);
    setViewState('news-article');
    if (pushState) {
      window.history.pushState({ newsSlug: slug }, '', `/news/${encodeURIComponent(slug)}`);
    }
  };

  const closeNewsArticle = () => {
    setViewState('news');
    window.history.replaceState({}, '', '/news');
  };

  const openNewsList = (pushState = true) => {
    setViewState('news');
    if (pushState && window.location.pathname !== '/news') {
      window.history.pushState({}, '', '/news');
    }
  };

  const closeNewsList = () => {
    setViewState('home');
    window.history.replaceState({}, '', '/');
  };

  const handleIncomingUrl = useCallback((urlStr: string) => {
    try {
        const url = new URL(urlStr);
        const listingParam = url.searchParams.get('listing');
        if (listingParam) { openListing(listingParam, false); return; }
        const sellerParam = url.searchParams.get('seller');
        if (sellerParam) {
          window.history.replaceState({ sellerId: sellerParam }, '', `/seller/${encodeURIComponent(sellerParam)}`);
          setSelectedListingId(null);
          openVendor(sellerParam, false);
          return;
        }

        const notificationDestination = url.searchParams.get('open');
        if (notificationDestination === 'messages') {
          setSelectedListingId(null);
          setSelectedVendorId(null);
          setViewState('messages');
          return;
        }
        if (notificationDestination === 'recent') {
          setSelectedListingId(null);
          setSelectedVendorId(null);
          setViewState('home');
          return;
        }

        // Handle hierarchical path like /mainCategory/subCategory/slug or /listing/slug or /seller/id
        const pathSegments = url.pathname.split('/').filter(Boolean);
        if (pathSegments.length === 1 && pathSegments[0] === 'news') {
            openNewsList(false);
            return;
        } else if (pathSegments.length === 2 && pathSegments[0] === 'news') {
            openNewsArticle(pathSegments[1], false);
            return;
        } else if (pathSegments.length >= 3) {
            // e.g. /tool_and_equipment/hand_powertools/handjigsaw001
            const slug = pathSegments[2];
            if (slug) { openListing(slug, false); return; }
        } else if (pathSegments.length === 2) {
            if ((pathSegments[0] === 'listing' || pathSegments[0] === 'listings') && pathSegments[1]) {
                openListing(pathSegments[1], false);
                return;
            } else if (pathSegments[0] === 'seller' && pathSegments[1]) {
                setSelectedListingId(null);
                openVendor(pathSegments[1], false);
                return;
            }
        }

        // Handle manifest shortcuts
        const sellParam = url.searchParams.get('sell');
        if (sellParam !== null) { setViewState('sell'); return; }
        const searchParam = url.searchParams.get('search');
        if (searchParam !== null) { (document.querySelector('input[placeholder]') as HTMLInputElement)?.focus(); }
    } catch (e) { console.error("Failed to parse incoming URL", e); }
  }, []);

  const openListing = async (idOrSlug: string, pushState = true) => { 
    setSelectedVendorId(null);
    setViewState('details');
    setListingLoadError(false);
    let targetId = idOrSlug;

    // Extract numeric ID directly if slug ends with -127 or is numeric 127
    const idMatch = idOrSlug.match(/-(\d+)$/) || idOrSlug.match(/^(\d+)$/);
    if (idMatch) {
        targetId = idMatch[1];
    }

    setSelectedListingId(targetId);

    // Try finding in local listings
    const localMatch = listings.find(l => String(l.id) === String(targetId) || l.shareSlug === idOrSlug);
    if (localMatch) {
        setSelectedListingId(String(localMatch.id));
        targetId = String(localMatch.id);
    } else {
        // Resolve slug to ID via backend share endpoint if targetId is still non-numeric
        if (isNaN(Number(targetId))) {
            try {
                const res = await fetch(`${API_URL}/api/share/${encodeURIComponent(idOrSlug)}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.id) {
                        targetId = String(data.id);
                        setSelectedListingId(targetId);
                    }
                }
            } catch (e) {
                console.error("Slug resolution failed", e);
            }
        }
    }

    if (pushState) {
        const targetListing = listings.find(l => String(l.id) === String(targetId));
        if (targetListing) {
            window.history.pushState({ listingId: targetId }, '', getListingPath(targetListing));
        }
    }

    // Always fetch latest data for targetId to ensure listing displays even if not in feed
    if (targetId && !isNaN(Number(targetId))) {
        try {
            const response = await fetch(`${API_URL}/api/listings/${targetId}`, { cache: 'no-store' });
            if (!response.ok) throw new Error(`Listing request failed with status ${response.status}`);
            const data = await response.json();
            if (!data.id) throw new Error('Listing response did not include an ID');
            const formatted: Listing = {
                ...data,
                id: String(data.id),
                mainCategory: data.mainCategory || data.main_category || '',
                subCategory: data.subCategory || data.sub_category || '',
                sellerId: data.sellerId || String(data.user_id || ''),
                shareSlug: data.shareSlug || data.share_slug || ''
            };
            const canonicalPath = getListingPath(formatted);
            const currentPath = `${window.location.pathname}${window.location.search}`;
            if (pushState && !listings.some(l => String(l.id) === String(formatted.id))) {
                window.history.pushState({ listingId: formatted.id }, '', canonicalPath);
            } else if (currentPath !== canonicalPath) {
                window.history.replaceState({ listingId: formatted.id }, '', canonicalPath);
            }
            setSelectedListingId(String(formatted.id));
            setListings(prev => {
                const exists = prev.find(l => String(l.id) === String(formatted.id));
                if (exists) return prev.map(l => String(l.id) === String(formatted.id) ? { ...l, ...formatted } : l);
                return [formatted, ...prev];
            });
        } catch (err) {
            console.error("Failed to fetch listing detail:", err);
            setListingLoadError(true);
        }
    } else {
        setListingLoadError(true);
    }
  };

  const closeListing = () => {
    setViewState('home');
    setSelectedListingId(null);
    setListingLoadError(false);
    const cleanUrl = `${window.location.origin}/`;
    window.history.pushState({}, '', cleanUrl);
  };

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
        const url = new URL(window.location.href);
        const listingId = url.searchParams.get('listing') || event.state?.listingId;
        const sellerId = url.searchParams.get('seller') || event.state?.sellerId;
        const pathSegments = url.pathname.split('/').filter(Boolean);
        const newsMatch = url.pathname.match(/^\/news\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
        if (url.pathname === '/news') { openNewsList(false); }
        else if (listingId) { openListing(listingId, false); }
        else if (sellerId) { setSelectedListingId(null); openVendor(sellerId, false); }
        else if (newsMatch) { openNewsArticle(newsMatch[1], false); }
        else if (pathSegments.length === 2 && pathSegments[0] === 'seller') { setSelectedListingId(null); openVendor(pathSegments[1], false); }
        else if (pathSegments.length === 2 && (pathSegments[0] === 'listing' || pathSegments[0] === 'listings')) { openListing(pathSegments[1], false); }
        else if (pathSegments.length >= 3) { openListing(pathSegments[2], false); }
        else { setViewState('home'); setSelectedListingId(null); setSelectedVendorId(null); }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (viewState === 'vendor-profile') return;
    if (viewState === 'news-article') return;
    const isShowingListing = viewState === 'details' || (viewState === 'chat-conversation' && chatReturnView === 'details');
    const listing = isShowingListing
      ? listings.find(item => String(item.id) === selectedListingId)
      : undefined;
    if (!listing) {
      setPageSeo({
        title: "Tumbi | Ethiopia's Construction Marketplace",
        description: 'Find construction materials, tools, equipment, rentals, and skilled services from sellers across Ethiopia.',
        url: 'https://www.tumbi.com.et/'
      });
      return;
    }

    const url = `https://www.tumbi.com.et${getListingPath(listing)}`;
    const sellerName = listing.sellerCompanyName || listing.sellerName;
    const description = [listing.description, listing.location, sellerName && `Sold by ${sellerName}`]
      .filter(Boolean)
      .join(' - ')
      .slice(0, 300);
    const mainCategory = listing.mainCategory || listing.main_category || '';
    const isService = mainCategory.toLowerCase().includes('service');
    const seller = {
      '@type': listing.sellerCompanyName ? 'Organization' : 'Person',
      name: sellerName
    };
    const price = Number(listing.price);
    const structuredData: Record<string, unknown> | undefined = isService || (Number.isFinite(price) && price > 0) ? {
      '@context': 'https://schema.org',
      '@type': isService ? 'Service' : 'Product',
      name: listing.title,
      description: listing.description || listing.title,
      category: listing.subCategory || listing.sub_category || mainCategory,
      image: listing.imageUrls?.[0] || undefined,
      url,
      ...(isService ? { provider: seller } : price > 0 ? { offers: {
        '@type': 'Offer',
        priceCurrency: 'ETB',
        price,
        availability: 'https://schema.org/InStock',
        seller
      }} : {})
    } : undefined;
    setPageSeo({
      title: `${listing.title} | Tumbi`,
      description: description || 'View this construction marketplace listing on Tumbi.',
      url,
      image: listing.imageUrls?.[0],
      structuredData
    });
  }, [chatReturnView, listings, selectedListingId, viewState]);

  const refreshSponsorAds = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/ads`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Sponsor ad request failed with status ${response.status}`);
      const ads = await response.json() as SponsorAd[];
      if (!Array.isArray(ads)) throw new Error('Sponsor ad response was not an array');
      setSponsorAds(ads.filter(ad => ad.isActive));
      setCurrentAdIndex(0);
    } catch (error) {
      console.error('Failed to fetch sponsor ads:', error);
    }
  }, []);

  useEffect(() => {
    refreshSponsorAds();
  }, [refreshSponsorAds]);

  // Rotate sponsor ads every 10 seconds.
  useEffect(() => {
    if (sponsorAds.length <= 1) return;
    
    const interval = setInterval(() => {
      setCurrentAdIndex(prev => (prev + 1) % sponsorAds.length);
    }, 10000);
    
    return () => clearInterval(interval);
  }, [sponsorAds.length]);

  const fetchListings = useCallback(async (currentOffset: number, filters = appliedFilters, clearExisting = false) => {
    if (!API_URL && !isLocal) return;
    try {
      if (currentOffset === 0) setIsListingsLoading(true);
      else setIsLoadingMore(true);

      const params = new URLSearchParams({
        limit: PAGE_SIZE.toString(),
        offset: currentOffset.toString(),
        mainCategory: filters.mainCategory || 'all',
        subCategory: filters.subCategory || 'all',
        city: filters.city || 'All Cities',
        search: filters.search || '',
        sortBy: filters.sortBy || 'popular'
      });

      const response = await fetch(`${API_URL}/api/listings?${params}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      
      if (!Array.isArray(data)) {
        console.error("API returned non-array data:", data);
        if (clearExisting) setListings([]);
        return;
      }

      if (clearExisting) { setListings(data); }
      else {
        setListings(prev => {
            const existingIds = new Set(prev.map(l => l.id));
            const newItems = data.filter((l: Listing) => !existingIds.has(l.id));
            return [...prev, ...newItems];
        });
      }
      setHasMore(data.length === PAGE_SIZE);
      setOffset(currentOffset + data.length);
      setIsOffline(false);
    } catch (e) {
      console.error("Listing Fetch Failed:", e);
      if (clearExisting) setListings([]);
    } finally {
      setIsListingsLoading(false);
      setIsLoadingMore(false);
      setIsRefreshing(false);
    }
  }, [appliedFilters]);

  const isFilterActive = useMemo(() => {
    return appliedFilters.search !== '' ||
           appliedFilters.mainCategory !== 'all' ||
           appliedFilters.subCategory !== 'all' ||
           appliedFilters.city !== 'All Cities';
  }, [appliedFilters]);

  const fetchRecentListings = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        limit: '30',
        sortBy: 'date-desc'
      });
      const response = await fetch(`${API_URL}/api/listings?${params}`, { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        setRecentListings(data);
      }
    } catch (e) {
      console.error("Recent Listings Fetch Failed:", e);
    }
  }, []);

  useEffect(() => {
    fetchRecentListings();
  }, [fetchRecentListings]);

  const handleRefresh = () => {
    setOffset(0);
    fetchListings(0, appliedFilters, true);
    fetchRecentListings();
  };

  const loadMore = useCallback(() => {
    if (!isLoadingMore && hasMore && viewState === 'home') fetchListings(offset);
  }, [isLoadingMore, hasMore, offset, viewState, fetchListings]);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasMore && !isLoadingMore && !isListingsLoading) loadMore();
    }, { threshold: 0.1 });
    if (loaderRef.current) observer.observe(loaderRef.current);
    return () => observer.disconnect();
  }, [loadMore, hasMore, isLoadingMore, isListingsLoading]);

  useEffect(() => {
    let cityForApi = 'All Cities';
    if (selectedCity !== t.allCities) {
        const cityData = getCities('en').find((c, i) => getCities(language)[i] === selectedCity);
        if (cityData) cityForApi = cityData;
    }

    setAppliedFilters({ 
        search: searchInput, 
        mainCategory: selectedMainCategory, 
        subCategory: selectedSubCategory, 
        city: cityForApi, 
        sortBy: sortBy 
    });
  }, [selectedMainCategory, selectedSubCategory, selectedCity, sortBy, language]);

  useEffect(() => { setOffset(0); fetchListings(0, appliedFilters, true); }, [appliedFilters]);

  const handleApplyFilters = () => setAppliedFilters(prev => ({ ...prev, search: searchInput }));

  const resetAllFilters = () => {
    setSelectedMainCategory('all'); setSelectedSubCategory('all'); setSelectedCity(translations[language].allCities); setSearchInput(''); setSortBy('popular');
    setAppliedFilters({ search: '', mainCategory: 'all', subCategory: 'all', city: 'All Cities', sortBy: 'popular' });
    setViewState('home');
  };

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      if (isPwaInstallationRemembered()) {
        setIsInstalled(true);
        return;
      }
      setDeferredPrompt(e);
      setShowInstallPrompt(true);
    };
    const handleAppInstalled = () => {
      rememberPwaInstallation();
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowInstallPrompt(false);
    };
    const handleStandalone = () => {
      const standalone = window.matchMedia('(display-mode: standalone)').matches
        || window.matchMedia('(display-mode: minimal-ui)').matches
        || window.matchMedia('(display-mode: fullscreen)').matches
        || window.matchMedia('(display-mode: window-controls-overlay)').matches
        || (navigator as any).standalone === true;
      if (standalone) rememberPwaInstallation();
      const installed = standalone || isPwaInstallationRemembered();
      setIsInstalled(installed);
      if (installed) setShowInstallPrompt(false);
    };

    const ua = navigator.userAgent;
    const isIOSDevice = /iPad|iPhone|iPod/.test(ua)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIOS(isIOSDevice);

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    handleStandalone();
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    standaloneQuery.addEventListener('change', handleStandalone);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      standaloneQuery.removeEventListener('change', handleStandalone);
    };
  }, []);

  useEffect(() => {
    if (!isInstalled && !dismissedInstall) {
      const timer = setTimeout(() => setShowInstallPrompt(true), 3000);
      return () => clearTimeout(timer);
    }
  }, [isInstalled, dismissedInstall]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      setShowInstallInstructions(true);
      return;
    }

    const installPrompt = deferredPrompt;
    await installPrompt.prompt();
    const choiceResult = await installPrompt.userChoice;
    setDeferredPrompt(null);
    if (choiceResult.outcome === 'accepted') {
      rememberPwaInstallation();
      setIsInstalled(true);
      setShowInstallPrompt(false);
    } else {
      setShowInstallInstructions(true);
    }
  };

  useEffect(() => {
    const initApp = async () => {
      const token = localStorage.getItem('token');
      const userData = localStorage.getItem('user');
      if (token && userData) { try { setUser(JSON.parse(userData)); } catch (e) { localStorage.removeItem('user'); } }
      setIsUserLoading(false);
      
      const savedLang = localStorage.getItem('language') as Language;
      if (savedLang === 'en' || savedLang === 'am') setLanguage(savedLang);
      else setLanguage('am');

      const theme = localStorage.getItem('theme');
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (theme === 'dark' || (!theme && prefersDark)) {
        document.documentElement.classList.add('dark');
        setIsDarkMode(true);
      } else {
        document.documentElement.classList.remove('dark');
        setIsDarkMode(false);
      }
      handleIncomingUrl(window.location.href);
    };
    initApp();
  }, [handleIncomingUrl]);

  useEffect(() => {
    if (user && API_URL) { 
        const token = localStorage.getItem('token');
        if (token) {
            fetch(`${API_URL}/api/saved`, { headers: { 'x-access-token': token } })
                .then(r => r.json()).then(ids => setSavedListingIds(new Set(ids))).catch(() => {});
            fetch(`${API_URL}/api/conversations`, { headers: { 'x-access-token': token } })
                .then(r => r.json()).then(convs => setTotalUnreadMessages(convs.reduce((sum: number, c: any) => sum + (c.unreadCount || 0), 0))).catch(() => {});
        }
    }
  }, [user]);

  useEffect(() => {
    const backButtonHandler = CapApp.addListener('backButton', () => {
      if (showAuth) { setShowAuth(false); return; }
      if (showEditProfile) { setShowEditProfile(false); return; }
      if (showAbout) { setShowAbout(false); return; }
      if (viewState === 'chat-conversation') {
        setActiveChat(null);
        setViewState(chatReturnView);
      }
      else if (viewState === 'vendor-profile') closeVendor();
      else if (viewState === 'details') closeListing();
      else if (viewState === 'admin-ads') setViewState('profile');
      else if (viewState === 'admin-news') setViewState('profile');
      else if (viewState === 'news-article') closeNewsArticle();
      else if (viewState === 'news') closeNewsList();
      else if (viewState !== 'home') setViewState('home');
      else {
        const now = Date.now();
        if (now - lastBackPressTime.current < 2000) CapApp.exitApp();
        else lastBackPressTime.current = now;
      }
    });
    return () => { backButtonHandler.then(h => h.remove()); };
  }, [viewState, chatReturnView, showAuth, showEditProfile, showAbout]);

  const toggleLanguage = () => {
    setLanguage(prev => {
      const newLang = prev === 'en' ? 'am' : 'en';
      localStorage.setItem('language', newLang);
      return newLang;
    });
  };

  const handleAuthSuccess = (data: { auth: boolean, token: string, user: User }) => {
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setUser(data.user); setShowAuth(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('token'); localStorage.removeItem('user');
    setUser(null); setSavedListingIds(new Set()); setViewState('home');
  };

  const uploadPhotos = async (photos: File[] = []): Promise<{ imageUrls: string[] }> => {
    const token = localStorage.getItem('token');
    const photoFormData = new FormData();
    photos.forEach((photo) => photoFormData.append('photos', photo));

    const uploadRes = await fetch(`${API_URL}/api/upload`, {
        method: 'POST',
        headers: { 'x-access-token': token || '' },
        body: photoFormData
    });

    if (!uploadRes.ok) {
        if (uploadRes.status === 401) {
            handleLogout();
            setShowAuth(true);
            throw new Error(t.sessionExpired);
        }
        const errorData = await uploadRes.json();
        throw new Error(errorData.message || t.failedToUpload);
    }

    const uploadData = await uploadRes.json();
    return {
      imageUrls: uploadData.imageUrls || uploadData.urls || []
    };
  };

  const handleSaveListing = async (data: any, imageUrls: string[]) => {
    const token = localStorage.getItem('token');
    if (!token) { setShowAuth(true); return; }
    const isEditing = !!editingListing;
    setIsSavingListing(true);
    try {
        const listingRes = await fetch(`${API_URL}/api/listings${isEditing ? `/${editingListing?.id}` : ''}`, { method: isEditing ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json', 'x-access-token': token || '' }, body: JSON.stringify({ ...data, imageUrls }) });
        if (listingRes.ok) {
          handleRefresh(); setViewState('home'); setEditingListing(undefined);
        } else {
          if (listingRes.status === 401) {
            handleLogout();
            setShowAuth(true);
            alert(t.sessionExpired);
            return;
          }
          let errText = t.failedToSave;
          try { const errData = await listingRes.json(); errText = errData.message || errText; } catch (e) {}
          alert(errText);
        }
    } catch (error: any) { alert(`${t.error}: ${error.message}`); }
    finally { setIsSavingListing(false); }
  };

  const toggleSave = async (id: string) => {
    const token = localStorage.getItem('token');
    if (!user || !token) { setShowAuth(true); return; }
    const isCurrentlySaved = savedListingIds.has(id);
    setSavedListingIds(prev => {
        const next = new Set(prev);
        if (isCurrentlySaved) next.delete(id); else next.add(id);
        return next;
    });
    await fetch(`${API_URL}/api/saved/${id}`, { method: isCurrentlySaved ? 'DELETE' : 'POST', headers: { 'x-access-token': token } });
  };

  const checkAuthAndGo = (targetView: ViewState) => { if (user) setViewState(targetView); else setShowAuth(true); };

  const handleSaveProfile = async (data: { name: string, email: string, location: string, companyName?: string, profileImage?: string }) => {
    const token = localStorage.getItem('token');
    if (!token || !user) return;

    try {
      const response = await fetch(`${API_URL}/api/users/me`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-access-token': token
        },
        body: JSON.stringify(data)
      });

      if (response.ok) {
        const updatedUser = { ...user, ...data };
        setUser(updatedUser);
        localStorage.setItem('user', JSON.stringify(updatedUser));
        setShowEditProfile(false);
      } else {
        const error = await response.json();
        alert(error.message || t.failedToUpdateProfile);
      }
    } catch (error) {
      console.error('Profile update error:', error);
      alert(t.failedToUpdateProfile);
    }
  };

  return (
    <div className={`min-h-screen bg-gray-50 dark:bg-dark-bg pb-24 transition-colors duration-300`}>
        {showAuth && <AuthModal onClose={() => setShowAuth(false)} onAuthSuccess={handleAuthSuccess} language={language} />}
        {user && !isUserLoading && <NotificationSettings language={language} promptOnMissing userId={String(user.id)} />}
        {showEditProfile && user && <EditProfileModal user={user} onClose={() => setShowEditProfile(false)} onSave={handleSaveProfile} language={language} />}
        {showAbout && <AboutModal onClose={() => setShowAbout(false)} language={language} />}
        {viewState === 'chat-conversation' && activeChat && user && <ChatConversationView session={activeChat} user={user} onBack={() => { setActiveChat(null); setViewState(chatReturnView); }} language={language} />}
        {(viewState === 'details' || (viewState === 'chat-conversation' && chatReturnView === 'details')) && selectedListingId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
                <div className="bg-white dark:bg-dark-card rounded-3xl overflow-hidden shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto relative animate-in zoom-in-95 duration-200 border border-gray-100 dark:border-dark-border">
                    <button onClick={closeListing} className="absolute top-4 right-4 z-20 p-2.5 rounded-full bg-black/50 hover:bg-black/70 text-white transition-colors">
                        <XIcon className="w-5 h-5" />
                    </button>
                    {listings.find(l => String(l.id) === String(selectedListingId)) ? (
                        <DetailView
                            listing={listings.find(l => String(l.id) === String(selectedListingId)) || null}
                            onBack={closeListing}
                            isSaved={savedListingIds.has(selectedListingId)}
                            onToggleSave={toggleSave}
                            user={user}
                            onEdit={(l) => { setEditingListing(l); setViewState('edit'); }}
                            onChat={async (l) => {
                                 const token = localStorage.getItem('token');
                                 if(!user || !token) { setShowAuth(true); return; }

                                 // Get safe listing ID
                                 const listingId = l.id || (l as any).id;
                                 const sellerId = l.sellerId || (l as any).user_id;

                                 if (sellerId && String(user.id) === String(sellerId)) {
                                     alert(t.cantChatSelf || "You cannot chat with yourself on your own listing.");
                                     return;
                                 }
                                 try {
                                     const res = await fetch(`${API_URL}/api/conversations`, {
                                         method: 'POST',
                                         headers: { 'Content-Type': 'application/json', 'x-access-token': token },
                                         body: JSON.stringify({ listingId: listingId })
                                     });
                                     if (res.status === 401) {
                                         localStorage.removeItem('token');
                                         localStorage.removeItem('user');
                                         setUser(null);
                                         setShowAuth(true);
                                         alert("Session expired. Please log in again.");
                                         return;
                                     }
                                     const d = await res.json();
                                     if (!res.ok) {
                                         alert(d.message || "Failed to start chat.");
                                         return;
                                     }
                                     const img = Array.isArray(l.imageUrls) && l.imageUrls.length > 0 ? l.imageUrls[0] : '';
                                     setActiveChat({
                                         conversationId: String(d.id),
                                         listingId: String(listingId),
                                         listingTitle: l.title,
                                         listingImage: img,
                                         otherUserId: String(sellerId || ''),
                                         otherUserName: l.sellerName || 'Seller',
                                         otherUserImage: l.sellerImage,
                                         lastMessage: '',
                                         lastMessageDate: new Date()
                                     });
                                     setChatReturnView('details');
                                     setViewState('chat-conversation');
                                 } catch (err: any) {
                                     console.error("Chat trigger error:", err);
                                     alert(`Failed to start chat: ${err?.message || err || 'Network or server error'}`);
                                 }
                            }}
                            onOpenVendor={(id) => openVendor(id)}
                            language={language}
                        />
                    ) : listingLoadError ? (
                        <div className="flex flex-col items-center justify-center p-12 text-center">
                            <p className="text-sm font-bold text-gray-700 dark:text-dark-text mb-4">{t.listingLoadError}</p>
                            <button onClick={closeListing} className="px-4 py-2 rounded-lg bg-tumbi-600 text-white text-sm font-semibold hover:bg-tumbi-700">
                                {t.back}
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center p-12 text-center">
                            <RefreshCwIcon className="w-8 h-8 text-tumbi-600 animate-spin mb-4" />
                            <p className="text-sm font-bold text-gray-700 dark:text-dark-text">{t.loadingListing}</p>
                        </div>
                    )}
                </div>
            </div>
        )}
        
        {viewState === 'vendor-profile' && selectedVendorId && <VendorProfileView vendorId={selectedVendorId} listings={listings} onBack={closeVendor} onOpenListing={openListing} language={language} />}
        {(viewState === 'sell' || viewState === 'edit') && <AddListingForm initialData={editingListing} userPhone={user?.phone} onClose={() => setViewState('home')} onSubmit={handleSaveListing} onUploadPhotos={uploadPhotos} isSubmitting={isSavingListing} language={language} />}
        
        <header className="sticky top-0 z-30 bg-gray-900 dark:bg-dark-card shadow-md">
            <div className="max-w-6xl mx-auto px-4 py-3">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-2 text-white cursor-pointer" onClick={resetAllFilters}><TumbiLogo className="w-8 h-8" color="white" /><h1 className="text-xl font-bold tracking-tight uppercase">{t.appName}</h1></div>
                    <div className="flex items-center space-x-2">
                        <ThemeToggle isDark={isDarkMode} toggle={toggleTheme} />
                        <button onClick={() => setShowAbout(true)} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-full transition-colors" aria-label={t.aboutHelp}><HelpCircleIcon className="w-5 h-5" /></button>
                        <LanguageToggle language={language} toggle={toggleLanguage} />
                    </div>
                </div>
                <div className="relative w-full mb-3">
                    <input type="text" placeholder={t.searchPlaceholder} className="w-full h-10 pl-4 pr-20 rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text outline-none focus:ring-2 focus:ring-tumbi-700 shadow-sm text-sm" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleApplyFilters()} />
                    <div className="absolute right-0 top-0 h-10 flex items-center pr-1">
                        {isFilterActive && (
                            <button
                                onClick={resetAllFilters}
                                className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                                title={t.clearFilters}
                            >
                                <XIcon className="w-5 h-5" />
                            </button>
                        )}
                        <button onClick={handleApplyFilters} className="p-2 text-gray-400 dark:text-dark-subtext hover:text-tumbi-600 transition-colors">
                            <SearchIcon className="w-5 h-5" />
                        </button>
                    </div>
                </div>
                <div className="flex flex-row gap-1.5 sm:gap-2">
                    <div className="flex-1 lg:flex-none lg:w-48">
                        <select className="w-full h-10 px-2 rounded-lg bg-white dark:bg-dark-bg text-gray-800 dark:text-dark-text text-[10px] sm:text-[11px] font-medium outline-none border-none shadow-sm focus:ring-2 focus:ring-tumbi-700 appearance-none cursor-pointer" value={selectedCity} onChange={e => setSelectedCity(e.target.value)}><option>{t.allCities}</option>{cities.map(city => <option key={city} value={city}>{city}</option>)}</select>
                    </div>
                    <select className="lg:hidden flex-1 h-10 px-2 rounded-lg bg-white dark:bg-dark-bg text-gray-800 dark:text-dark-text text-[10px] sm:text-[11px] font-medium outline-none border-none shadow-sm focus:ring-2 focus:ring-tumbi-700 appearance-none cursor-pointer" value={selectedMainCategory} onChange={e => { setSelectedMainCategory(e.target.value); setSelectedSubCategory('all'); }}>{categories.map(cat => (<option key={cat.slug} value={cat.slug}>{cat.name}</option>))}</select>
                    <select className="lg:hidden flex-1 h-10 px-2 rounded-lg bg-white dark:bg-dark-bg text-gray-800 dark:text-dark-text text-[10px] sm:text-[11px] font-medium outline-none border-none shadow-sm focus:ring-2 focus:ring-tumbi-500 appearance-none cursor-pointer" value={selectedSubCategory} onChange={e => setSelectedSubCategory(e.target.value)}><option value="all">{t.subCategories}</option>{subCategories.map(sub => (<option key={sub.value} value={sub.value}>{sub.label}</option>))}</select>
                </div>
            </div>
        </header>

        {showInstallPrompt && !isInstalled && !dismissedInstall && (
            <div className="fixed bottom-20 left-0 right-0 z-40 flex justify-center px-4">
                <div className="bg-white dark:bg-dark-card rounded-xl shadow-2xl border border-gray-200 dark:border-dark-border p-4 flex items-center gap-3 max-w-sm w-full animate-in slide-in-from-bottom duration-300">
                    <img src="/assets/icon-192.png" alt="Tumbi" className="w-12 h-12 rounded-xl" />
                    <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm text-gray-900 dark:text-dark-text">{t.installApp}</p>
                        <p className="text-[11px] text-gray-500 dark:text-dark-subtext truncate">{t.installSubtitle}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                        <button onClick={() => { setShowInstallPrompt(false); setDismissedInstall(true); }} aria-label={t.installDismiss} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-dark-text transition-colors"><XIcon className="w-4 h-4" /></button>
                        <button onClick={() => void handleInstallClick()} className="bg-tumbi-600 hover:bg-tumbi-700 text-white text-xs font-bold px-4 py-2 rounded-lg active:scale-[0.97] transition-all flex items-center gap-1"><DownloadIcon className="w-3.5 h-3.5" />{t.install}</button>
                    </div>
                </div>
            </div>
        )}

        {showInstallInstructions && !isInstalled && (
            <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/50 backdrop-blur-sm">
                <div className="bg-white dark:bg-dark-card rounded-2xl shadow-2xl border border-gray-200 dark:border-dark-border p-6 max-w-sm w-full animate-in zoom-in-95 duration-200">
                    <div className="flex items-start gap-3 mb-4">
                        <img src="/assets/icon-192.png" alt="Tumbi" className="w-14 h-14 rounded-2xl" />
                        <div className="flex-1">
                            <p className="font-bold text-base text-gray-900 dark:text-dark-text">{t.installApp}</p>
                            <p className="text-xs text-gray-500 dark:text-dark-subtext mt-1">{isIOS ? t.installInstructionsIOS : t.installInstructionsOther}</p>
                        </div>
                        <button onClick={() => setShowInstallInstructions(false)} aria-label={t.installDismiss} className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-dark-text transition-colors"><XIcon className="w-5 h-5" /></button>
                    </div>
                    <button onClick={() => setShowInstallInstructions(false)} className="w-full bg-tumbi-600 hover:bg-tumbi-700 text-white text-sm font-bold py-3 rounded-xl active:scale-[0.98] transition-all">{t.installDismiss}</button>
                </div>
            </div>
        )}

        <main className={`${viewState === 'home' ? 'max-w-[1600px]' : 'max-w-7xl'} mx-auto px-4 py-8`}>
            {viewState === 'home' && (
                <div className="flex flex-col gap-8 lg:flex-row 2xl:gap-10">
                    <DesktopSidebar
                        selectedMainCategory={selectedMainCategory}
                        onSelectMain={(slug) => {
                            setSelectedMainCategory(slug);
                            setSelectedSubCategory('all');
                        }}
                        selectedSubCategory={selectedSubCategory}
                        onSelectSub={setSelectedSubCategory}
                        language={language}
                    />

                    <div className="flex-1 min-w-0 min-h-[500px]">
                        <div className="mb-4 flex justify-end lg:hidden">
                            <button
                                onClick={() => openNewsList()}
                                className="inline-flex items-center gap-2 rounded-xl border border-tumbi-200 bg-white px-4 py-2.5 text-sm font-bold text-tumbi-700 shadow-sm transition hover:bg-tumbi-50 dark:border-tumbi-900/50 dark:bg-dark-card dark:text-tumbi-400 dark:hover:bg-dark-bg"
                            >
                                <NewspaperIcon className="h-5 w-5" />
                                <span>{t.constructionNews}</span>
                            </button>
                        </div>
                        {!isFilterActive && recentListings.length > 0 && (
                            <RecentlyAddedSection
                                listings={recentListings}
                                onOpenListing={openListing}
                                language={language}
                            />
                        )}
                        {!isFilterActive && (
                            <div className="hidden lg:block">
                                <NewsHomeSection
                                    apiUrl={API_URL}
                                    language={language}
                                    onOpenArticle={openNewsArticle}
                                    onOpenNews={() => openNewsList()}
                                />
                            </div>
                        )}

                        {currentSponsorAd && (
                            <>
                                <AdBanner
                                    imageUrl={currentSponsorAd.imageUrl}
                                    sponsorUrl={currentSponsorAd.sponsorUrl}
                                    title={currentSponsorAd.title}
                                    description={currentSponsorAd.description}
                                    onPrevious={() => setCurrentAdIndex(prev => (prev - 1 + sponsorAds.length) % sponsorAds.length)}
                                    onNext={() => setCurrentAdIndex(prev => (prev + 1) % sponsorAds.length)}
                                    onClose={() => console.log('Ad banner dismissed')}
                                    language={language}
                                />

                                {sponsorAds.length > 1 && (
                                    <div className="flex justify-center gap-1.5 mb-4">
                                        {sponsorAds.map((_, index) => (
                                            <button
                                                key={index}
                                                onClick={() => setCurrentAdIndex(index)}
                                                className={`transition-all ${
                                                    index === currentAdIndex
                                                        ? 'w-6 h-1.5 bg-tumbi-600 dark:bg-tumbi-400'
                                                        : 'w-1.5 h-1.5 bg-gray-300 dark:bg-gray-600 hover:bg-gray-400 dark:hover:bg-gray-500'
                                                } rounded-full`}
                                                aria-label={`Sponsor ${index + 1}`}
                                            />
                                        ))}
                                    </div>
                                )}
                            </>
                        )}

                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-gray-900 dark:text-dark-text">
                                {isFilterActive ? t.filtersActive : t.mostPopular}
                            </h2>

                            <div className="flex items-center gap-2">
                                <select
                                    className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-lg px-3 h-10 shadow-sm text-xs font-bold dark:text-dark-text outline-none cursor-pointer focus:ring-2 focus:ring-tumbi-500"
                                    value={sortBy}
                                    onChange={e => setSortBy(e.target.value)}
                                >
                                    <option value="popular">{t.popular}</option>
                                    <option value="date-desc">{t.newest}</option>
                                    <option value="date-asc">{t.oldest}</option>
                                    <option value="price-asc">{t.priceLowHigh}</option>
                                    <option value="price-desc">{t.priceHighLow}</option>
                                </select>
                            </div>
                        </div>

                        {isListingsLoading ? (
                            <div className="flex flex-col items-center justify-center py-32 text-center animate-in fade-in duration-500">
                                <div className="w-16 h-16 bg-tumbi-50 dark:bg-tumbi-900/20 rounded-2xl flex items-center justify-center mb-6">
                                    <RefreshCwIcon className="w-8 h-8 text-tumbi-600 animate-spin" />
                                </div>
                                <h2 className="text-xl font-bold text-gray-900 dark:text-dark-text mb-2">{t.findingDeals}</h2>
                                <p className="text-sm text-gray-500 dark:text-dark-subtext max-w-xs">{t.marketplaceFeed}</p>
                            </div>
                        ) : listings.length > 0 ? (
                          <>
                            {companyResults.length > 0 && (
                              <section className="mb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                                <div className="flex items-center justify-between mb-3">
                                  <h2 className="text-lg font-bold text-gray-900 dark:text-dark-text">Companies</h2>
                                  <span className="text-xs text-gray-500 dark:text-dark-subtext">{companyResults.length} found</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {companyResults.map(company => (
                                    <CompanyCard
                                      key={company.id}
                                      company={company}
                                      onClick={() => { setSelectedListingId(null); openVendor(company.id); }}
                                      language={language}
                                    />
                                  ))}
                                </div>
                              </section>
                            )}
                            <div className="grid grid-cols-2 gap-3 animate-in fade-in slide-in-from-bottom-4 duration-500 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                              {listings.map(item => (
                                <ListingCard
                                  key={item.id}
                                  listing={item}
                                  isSaved={savedListingIds.has(String(item.id))}
                                  onToggleSave={(e) => { e.stopPropagation(); toggleSave(String(item.id)); }}
                                  onClick={() => openListing(String(item.id))}
                                  showActions={user?.isAdmin}
                                  onEdit={user?.isAdmin ? (l) => { setEditingListing(l); setViewState('edit'); } : undefined}
                                  onDelete={user?.isAdmin ? (id) => { if(confirm('Delete?')) fetch(`${API_URL}/api/listings/${id}`, { method: 'DELETE', headers: { 'x-access-token': localStorage.getItem('token') || '' }}).then(() => handleRefresh())} : undefined}
                                  language={language}
                                />
                              ))}
                            </div>
                          </>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-32 text-center bg-white dark:bg-dark-card rounded-3xl border border-dashed border-gray-200 dark:border-dark-border animate-in fade-in duration-500">
                                <div className="w-20 h-20 bg-gray-50 dark:bg-dark-bg rounded-full flex items-center justify-center mb-6">
                                    <SearchIcon className="w-10 h-10 text-gray-300" />
                                </div>
                                <p className="text-xl text-gray-600 dark:text-dark-text font-bold mb-2">{t.noItemsFound}</p>
                                <button onClick={resetAllFilters} className="text-sm text-tumbi-600 dark:text-tumbi-400 font-bold hover:underline">Clear all filters and try again</button>
                            </div>
                        )}
                        <div ref={loaderRef} className="h-20 flex items-center justify-center mt-4">{isLoadingMore && <RefreshCwIcon className="w-6 h-6 text-tumbi-600 animate-spin" />}</div>
                    </div>
                </div>
            )}
            {viewState === 'saved' && user && <SavedView listings={listings} savedIds={savedListingIds} onOpen={openListing} onToggleSave={toggleSave} language={language} />}
            {viewState === 'news' && (
                <NewsListView
                    apiUrl={API_URL}
                    language={language}
                    onBack={closeNewsList}
                    onOpenArticle={openNewsArticle}
                />
            )}
            {viewState === 'news-article' && selectedNewsSlug && (
                <NewsArticleView
                    apiUrl={API_URL}
                    language={language}
                    slug={selectedNewsSlug}
                    onBack={closeNewsArticle}
                />
            )}
            {(viewState === 'messages' || (viewState === 'chat-conversation' && chatReturnView === 'messages')) && user && <MessagesView user={user} onOpenChat={(session) => { setTotalUnreadMessages(count => Math.max(0, count - (session.unreadCount || 0))); setActiveChat(session); setChatReturnView('messages'); setViewState('chat-conversation'); }} onUnreadCountChange={setTotalUnreadMessages} language={language} />}
            {viewState === 'profile' && user && <ProfileView user={user} listings={listings} onLogout={handleLogout} onOpenListing={openListing} onEditListing={(l) => { setEditingListing(l); setViewState('edit'); }} onDeleteListing={(id) => { fetch(`${API_URL}/api/listings/${id}`, { method: 'DELETE', headers: { 'x-access-token': localStorage.getItem('token') || '' }}).then(() => handleRefresh())}} onEditProfile={() => setShowEditProfile(true)} onSaveProfile={handleSaveProfile} onOpenAbout={() => setShowAbout(true)} onManageAds={() => setViewState('admin-ads')} onManageNews={() => setViewState('admin-news')} language={language} />}
            {viewState === 'admin-ads' && user?.isAdmin && (
                <AdminAdsManager
                    apiUrl={API_URL}
                    language={language}
                    onBack={() => setViewState('profile')}
                    onAdsChanged={refreshSponsorAds}
                />
            )}
            {viewState === 'admin-news' && user?.isAdmin && (
                <AdminNewsManager
                    apiUrl={API_URL}
                    language={language}
                    onBack={() => setViewState('profile')}
                />
            )}
        </main>

        <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-dark-card border-t border-gray-200 dark:border-dark-border z-30 pb-safe shadow-[0_-4px_10px_rgba(0,0,0,0.05)]">
            <div className="flex justify-around items-center h-16 max-w-4xl mx-auto px-2">
                <button onClick={resetAllFilters} className={`flex flex-col items-center justify-center w-full h-full ${viewState === 'home' ? 'text-tumbi-600 dark:text-tumbi-400' : 'text-gray-400 dark:text-dark-subtext'}`}><HomeIcon className="w-6 h-6" /></button>
                <button onClick={() => checkAuthAndGo('saved')} className={`flex flex-col items-center justify-center w-full h-full ${viewState === 'saved' ? 'text-tumbi-600 dark:text-tumbi-400' : 'text-gray-400 dark:text-dark-subtext'}`}><SaveIcon className="w-6 h-6" filled={viewState === 'saved'} /></button>
                <div className="relative -top-6"><button onClick={() => { setEditingListing(undefined); checkAuthAndGo('sell'); }} className="w-14 h-14 bg-tumbi-500 hover:bg-tumbi-600 rounded-full flex items-center justify-center text-white shadow-lg border-4 border-white dark:border-dark-bg transition-transform hover:scale-105 active:scale-95"><PlusIcon className="w-7 h-7" /></button></div>
                <button onClick={() => checkAuthAndGo('messages')} className={`flex flex-col items-center justify-center w-full h-full relative ${viewState === 'messages' || (viewState === 'chat-conversation' && chatReturnView === 'messages') ? 'text-tumbi-600 dark:text-tumbi-400' : 'text-gray-400 dark:text-dark-subtext'}`}><MessageCircleIcon className="w-6 h-6" />{totalUnreadMessages > 0 && <div className="absolute top-3 right-1/2 translate-x-4 w-2 h-2 bg-red-500 rounded-full border border-white dark:border-dark-card"></div>}</button>
                <button onClick={() => checkAuthAndGo('profile')} className={`flex flex-col items-center justify-center w-full h-full ${viewState === 'profile' ? 'text-tumbi-600 dark:text-tumbi-400' : 'text-gray-400 dark:text-dark-subtext'}`}><UserIcon className="w-6 h-6" /></button>
            </div>
        </nav>
    </div>
  );
}

