#!/bin/bash
set -e
echo "🚀 ChatFlow Setup Script"
echo "========================"

echo ""
echo "📦 Installing backend dependencies..."
cd backend
npm install

echo ""
echo "🗄️  Setting up database..."
echo "Make sure PostgreSQL is running and DATABASE_URL is set in .env"
npx prisma generate
npx prisma db push

echo ""
echo "🌱 Seeding demo data..."
node src/database/seed.js

cd ..

echo ""
echo "📦 Installing frontend dependencies..."
cd frontend
npm install
cd ..

echo ""
echo "✅ Setup complete!"
echo ""
echo "To start:"
echo "  Terminal 1: cd backend && npm run dev"
echo "  Terminal 2: cd frontend && npm run dev"
echo ""
echo "Demo logins:"
echo "  Salon (Starter):    salon@chatflow.demo / salon123"
echo "  Grocery (Growth):   grocery@chatflow.demo / grocery123"
echo "  Fashion (Pro):      ecom@chatflow.demo / ecom123"
echo "  Staff:              staff@chatflow.demo / staff123"
