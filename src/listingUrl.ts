type ListingUrlInput = {
  id: string | number;
  mainCategory?: string | null;
  main_category?: string | null;
  subCategory?: string | null;
  sub_category?: string | null;
  shareSlug?: string | null;
  share_slug?: string | null;
};

export function getListingPath(listing: ListingUrlInput): string {
  const mainCategory = (listing.mainCategory || listing.main_category || '').trim() || 'other';
  const subCategory = (listing.subCategory || listing.sub_category || '').trim() || 'misc';
  const slug = listing.shareSlug || listing.share_slug || listing.id;

  return `/${encodeURIComponent(mainCategory.toLowerCase().replace(/[^a-z0-9]+/g, '_'))}/${encodeURIComponent(subCategory.toLowerCase().replace(/[^a-z0-9]+/g, '_'))}/${encodeURIComponent(String(slug))}`;
}
