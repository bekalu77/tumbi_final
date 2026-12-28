import React from 'react';

export interface User {
  id: string;
  name: string;
  email: string;
  location: string;
  phone: string;
  companyName?: string;
  profileImage?: string;
  isVerified?: boolean;
  isAdmin?: boolean;
  joinedDate: Date;
}

export interface Listing {
  id: string;
  title: string;
  price: number;
  unit: string;
  location: string;
  mainCategory: string;
  subCategory: string;
  description: string;
  imageUrls: string[];
  createdAt: Date;
  sellerName: string;
  sellerId?: string;
  sellerPhone?: string;
  sellerImage?: string;
  sellerCompanyName?: string;
  isVerified?: boolean;
  status?: string;
  views?: number;
  shareSlug?: string;
  main_category?: string;
  sub_category?: string;
  share_slug?: string;
  contact_phone?: string;
}

export interface SponsorAd {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  imageKey?: string;
  sponsorUrl: string;
  isActive: boolean;
}

export interface NewsArticle {
  id: string;
  slug: string;
  title: string;
  summary: string;
  author: string;
  publishedAt: string;
  type: 'article' | 'news' | 'tender';
  image?: string;
  content?: string;
}

export interface CompanySummary {
  id: string;
  name: string;
  ownerName: string;
  phone?: string;
  image?: string;
  location?: string;
  isVerified?: boolean;
  productCount: number;
}

export interface Category {
  id: string;
  name: string;
  icon: React.ReactNode;
  slug: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  timestamp: Date;
  is_read?: boolean;
}

export interface ChatSession {
  conversationId: string; 
  listingId: string;
  otherUserId: string;
  otherUserName: string;
  otherUserImage?: string;
  listingTitle: string;
  listingImage: string;
  lastMessage: string;
  lastMessageDate: Date;
  unreadCount?: number;
}

export type ViewState = 'home' | 'sell' | 'edit' | 'details' | 'saved' | 'messages' | 'chat-conversation' | 'profile' | 'admin-ads' | 'admin-news' | 'news' | 'news-article' | 'register' | 'vendor-profile';
