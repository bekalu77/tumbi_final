# Sponsor Ad Examples

This is the app's local sponsor ad source. Add one object per sponsor inside a ```tsx``` block.

```tsx
{
  imageUrl: 'https://images.unsplash.com/photo-1557821552-17105176677c?w=1200&h=400&fit=crop&auto=format&q=80',
  sponsorUrl: 'https://example.com/sponsor',
  title: 'Featured Partner',
  description: 'Discover amazing deals from our trusted sponsors and partners'
}
```

```tsx
{
  imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1200&h=400&fit=crop&auto=format&q=80',
  sponsorUrl: 'https://techstore.example.com',
  title: 'Tech & Electronics',
  description: 'Latest phones, laptops, and gadgets at unbeatable prices'
}
```

```tsx
{
  imageUrl: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=1200&h=400&fit=crop&auto=format&q=80',
  sponsorUrl: 'https://fashionbrand.example.com',
  title: 'Fashion Collection',
  description: 'Fresh styles and exclusive offers for your everyday look'
}
```

Rules:
- Use one ad object per code block.
- Keep imageUrl, sponsorUrl, title, and description.
- Add more blocks to rotate more ads.
- The app reads all blocks from this file in order.
