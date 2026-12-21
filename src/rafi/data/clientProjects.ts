/**
 * Client Projects — factual fields for Ashraful Islam's production client commissions.
 */
export const featuredClient = {
  id: 'flembe-essence',
  number: '001',
  name: 'FLEMBE ESSENCE',
  classification: 'CLIENT PROJECT / BOUTIQUE FASHION & JEWELLERY',
  domain: 'flembe-essence-frontend.onrender.com',
  url: 'https://flembe-essence-frontend.onrender.com/',
  image: '/assets/client-projects/flembe-essence-showcase.webp',
  original: '/assets/client-projects/flembe-essence-showcase.webp',
  tagline: 'Modern elegance, built for real customers.',
  description: 'A responsive, production client e-commerce platform built for a boutique fashion and jewellery brand. Features dynamic catalog browsing, instant Cash on Delivery (COD) and campus delivery checkout, WhatsApp customer support, and a robust Django REST Framework backend.',
  editorialNotes: [
    { label: 'THE CLIENT', value: 'Boutique Fashion & Jewellery Brand' },
    { label: 'THE STACK', value: 'React 19 · Django REST · PostgreSQL' },
    { label: 'THE STATUS', value: 'Live in Production on Render' },
  ],
} as const;
