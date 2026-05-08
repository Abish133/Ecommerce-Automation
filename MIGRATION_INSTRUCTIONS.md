# Product Drag & Drop Migration

## Database Migration Required

A new `sortOrder` field has been added to the Product model to enable drag-and-drop ordering in the WhatsApp menu.

### Steps to Apply Migration:

1. Navigate to backend directory:
```bash
cd backend
```

2. Generate Prisma migration:
```bash
npm run db:generate
```

3. Push changes to database:
```bash
npm run db:push
```

4. Restart backend server:
```bash
npm run dev
```

### What's New:

- **Drag & Drop Products**: When viewing products filtered by category, you can now drag and drop products to reorder them
- **WhatsApp Menu Order**: The order you set will be reflected in the WhatsApp interactive menu when customers browse products
- Products are now sorted by `sortOrder` first, then by creation date

### Usage:

1. Go to Products page
2. Filter by a specific category
3. Drag products up or down to reorder them
4. The order is automatically saved
5. Customers will see products in this order when browsing via WhatsApp
