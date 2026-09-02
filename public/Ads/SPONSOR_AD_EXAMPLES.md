# Sponsor Ad Examples

This is the app's local sponsor ad source. Add one object per sponsor inside a ```tsx``` block.

```tsx
{
  imageUrl: 'https://www.shutterstock.com/shutterstock/photos/2394396633/display_1500/stock-vector-ethiopian-new-year-wish-greetings-with-ethiopian-new-year-seasonal-flower-adey-abeba-vector-2394396633.jpg',
  sponsorUrl: 'https://example.com/sponsor',
  title: 'እንኳን ለአዲሱ አመት በሰላም አደረሳችሁ 🌻',
  description: 'Discover amazing deals from our trusted construction material and equipment suppliers'
}
```

```tsx
{
  imageUrl: 'https://pub-25f3cf3dc59b4f1fa816bf53ab90ffd8.r2.dev/NIQU%20plc.jpeg',
  sponsorUrl: 'https://techstore.example.com',
  title: 'NIQU design - Build',
  description: 'We Consult, design, supervise even construct your buildings'
}
```

```tsx
{
  imageUrl: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=1200&h=400&fit=crop&auto=format&q=80',
  sponsorUrl: 'https://fashionbrand.example.com',
  title: 'Fashion Collection',
  description: 'wagawan styles and exclusive offers for your everyday look'
}
```

Rules:
- Use one ad object per code block.
- Keep imageUrl, sponsorUrl, title, and description.
- Add more blocks to rotate more ads.
- The app reads all blocks from this file in order.