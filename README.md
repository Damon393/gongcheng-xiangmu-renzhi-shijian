# 食品能量检测管理系统 (Food Energy Detection Management System)

A full-stack web application for food energy detection and nutritional data management, designed for laboratory use, teaching, and research.

## Project Structure

```
.
├── backend/
│   ├── config/
│   │   ├── constants.ts        # JWT, server config
│   │   └── passport.ts         # JWT + local auth strategy
│   ├── db/
│   │   ├── index.ts            # Drizzle DB connection
│   │   ├── schema.ts           # Users + Foods + Uploads tables
│   │   └── migrations/
│   │       ├── 0_init_add_user_model.sql
│   │       └── 1773452375313_add_foods_table.sql
│   ├── middleware/
│   │   ├── auth.ts             # authenticateJWT, authenticateLocal
│   │   └── errorHandler.ts     # Global error handler
│   ├── repositories/
│   │   ├── users.ts            # User CRUD
│   │   └── foods.ts            # Food CRUD + stats + chart data
│   ├── routes/
│   │   ├── auth.ts             # /api/auth/signup, login, me
│   │   └── foods.ts            # /api/foods CRUD + stats + chart
│   └── server.ts               # Express entry point
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── custom/
│       │   │   ├── Login.tsx   # Login page
│       │   │   ├── Signup.tsx  # Signup page
│       │   │   └── OmniflowBadge.tsx
│       │   └── ui/             # shadcn/ui components
│       ├── contexts/
│       │   └── AuthContext.tsx  # JWT auth state management
│       ├── lib/
│       │   └── api.ts          # apiService (foods CRUD, stats, chart)
│       ├── pages/
│       │   └── Index.tsx       # Main app (dashboard, foods, records, analytics)
│       ├── types/
│       │   └── index.ts        # Food, FoodStats, ViewType, FOOD_CATEGORIES
│       ├── App.tsx             # HashRouter + AuthProvider + routes
│       └── index.css           # Tech Green Lab theme (oklch tokens)
```

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS v4, shadcn/ui, React Router DOM (HashRouter)
- **Backend**: Express.js, TypeScript, Drizzle ORM, Passport.js (JWT + local)
- **Database**: Local MySQL (via `mysql2`), with JSON fallback for zero-config development
- **Auth**: JWT tokens, bcrypt password hashing

## Key Features

1. **User Authentication** - JWT-based login/signup with protected routes
2. **Food Management** - CRUD for food records (name, category, weight, protein, fat, carbs)
3. **Serving-based Energy Calculation** - Uses standard `kcal/100g` when available, otherwise falls back to `(4×protein + 9×fat + 4×carbs) × weight / 100`
4. **Hybrid Nutrition Recognition** - Local high-confidence presets, optional USDA FoodData Central lookup, then optional model estimation
5. **Detection Records** - Searchable/filterable table with pagination
6. **Data Visualization** - Bar chart (energy distribution) + Pie chart (category breakdown)
7. **Daily Intake Monitor** - Editable calorie goal, progress bar, and serving-adjusted macro totals
8. **Smart Daily Suggestions** - AI-generated suggestions with a built-in local rules fallback
9. **Dashboard** - Stats cards + quick energy calculator (with AI fill) + recent records
10. **Review Warnings** - Composite dishes and low-confidence estimates require explicit user confirmation
11. **Recipe Ingredient Calculator** - Breaks complex dishes into editable main ingredients, sides, oil, sugar, sauces, salt, soy sauce, and vinegar
12. **Traceable Recipe Records** - Saves the ingredient snapshot used for each complex-dish calculation

## API Routes

### Auth
- `POST /api/auth/signup` - Register (body: `{ name, email, password, confirmPassword }`)
- `POST /api/auth/login` - Login (body: `{ email, password }`)
- `GET /api/auth/me` - Get current user (requires Bearer token)

### Foods (all require Bearer token)
- `GET /api/foods` - List foods (query: `search`, `category`)
- `GET /api/foods/stats` - Dashboard stats
- `GET /api/foods/chart` - Chart data (bar + pie)
- `GET /api/foods/daily` - Today's serving-adjusted calorie and macro summary
- `GET /api/foods/trends` - Serving-adjusted calorie and macro trends
- `POST /api/foods` - Create food (energy auto-calculated)
- `PUT /api/foods/:id` - Update food
- `DELETE /api/foods/:id` - Delete food

### Nutrition AI (requires Bearer token)
- `POST /api/nutrition/analyze` - AI or local nutrition lookup by food name
- `POST /api/nutrition/recipe-analyze` - Analyze an editable recipe ingredient list, or generate a common template from a dish name
- `POST /api/nutrition/insight` - AI or local daily nutrition suggestions
- `GET /api/nutrition/status` - Shows which server-side recognition providers are enabled

## Local Setup

```bash
cp .env.example .env
npm run dev
npm run dev:frontend
```

The app works without a database and without an AI key. Local development falls
back to `backend/data/app-data.json`, a built-in nutrition preset library, and
rule-based daily suggestions. To enable model calls, set `OMNIFLOW_API_KEY` in
your local `.env` file. To query USDA FoodData Central before using model
estimation, add a data.gov key as `USDA_FDC_API_KEY`. Never put a real key into
source code or commit it.

## Local MySQL Setup

The backend uses MySQL when `DATABASE_URL` is set. If it is left empty, the app
continues to use `backend/data/app-data.json`.

```bash
# Start your local MySQL server first.
/usr/local/mysql-9.7.0-macos15-arm64/bin/mysql -u root -p \
  < backend/db/mysql-bootstrap.sql

# Put this in .env and replace the password manually.
DATABASE_URL=mysql://root:YOUR_MYSQL_PASSWORD@127.0.0.1:3306/food_energy

# Create or update tables from backend/db/schema.ts.
npm run db:push
```

If the password contains reserved URL characters such as `@`, `:` or `/`,
URL-encode it before placing it in `DATABASE_URL`.

## Optional Nutrition APIs

All provider integration code is already implemented. Only the server-side keys
need to be added manually:

```dotenv
USDA_FDC_API_KEY=
OMNIFLOW_API_KEY=
OMNIFLOW_API_BASE_URL=https://app.omniflow.team/api
LLM_MODEL_NAME=
# Optional fast model for interactive nutrition JSON:
NUTRITION_LLM_MODEL_NAME=
# Optional for OpenAI-compatible providers:
AI_CHAT_COMPLETIONS_PATH=
MODEL_API_TIMEOUT_MS=30000
MODEL_MAX_TOKENS=1200
MODEL_TEMPERATURE=0.1
NUTRITION_API_TIMEOUT_MS=6000
```

Recognition order is: trusted local preset, USDA FoodData Central, model
estimation, then visible low-confidence category fallback. Recipe analysis
resolves every ingredient separately and the model can generate ingredient
lists for dishes that have no built-in template.

For Zhipu BigModel, use:

```dotenv
OMNIFLOW_API_BASE_URL=https://open.bigmodel.cn/api/paas/v4
LLM_MODEL_NAME=glm-5.1
NUTRITION_LLM_MODEL_NAME=glm-4-flash-250414
```

The backend detects this provider automatically and uses
`chat/completions`. For other OpenAI-compatible providers, set
`AI_CHAT_COMPLETIONS_PATH=/v1/chat/completions` when needed.

## Calorie Accuracy Notes

- Packaged-food label calories or trusted database `kcal/100g` values take priority.
- When no standard energy value exists, the app falls back to the common Atwater
  general-factor estimate: `4 kcal/g` protein, `9 kcal/g` fat, and `4 kcal/g`
  carbohydrate.
- No name-only lookup can guarantee an exact result for every possible food.
  Brand, recipe, cooking oil, edible portion, and serving weight can materially
  change calories. The UI marks uncertain matches and asks the user to confirm
  the package label or actual recipe before saving.
- For cooked dishes, use the recipe calculator and enter actual ingredient
  weights whenever possible. It explicitly tracks commonly omitted oil, sugar,
  sauces, salt, soy sauce, and vinegar.

## Database Schema

### Foods Table
```sql
CREATE TABLE `Foods` (
  `id` VARCHAR(36) PRIMARY KEY NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `category` VARCHAR(32) NOT NULL,
  `weight` FLOAT NOT NULL,
  `protein` FLOAT NOT NULL,
  `fat` FLOAT NOT NULL,
  `carbs` FLOAT NOT NULL,
  `energy_per_100g` FLOAT,
  `energy` FLOAT NOT NULL,
  `ingredients` JSON,
  `detected_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## Design Theme

Tech Green Lab aesthetic: deep navy backgrounds (`#0D1B2A`), vibrant green accents (`#00C896`), structured data-dense layouts. All CSS tokens use `oklch()` format in `frontend/src/index.css`.

## Code Generation Guidelines

- All food routes require `authenticateJWT` middleware
- Serving energy is always calculated server-side from standard `kcal/100g`
  when present, with `(4*protein + 9*fat + 4*carbs) * weight / 100` as fallback
- Frontend uses `apiService` from `frontend/src/lib/api.ts` for all API calls
- Auth token stored in `localStorage` under key `'token'`
- Use `HashRouter` for all routing (never `BrowserRouter`)
- Food categories: `grain`, `protein`, `vegetable`, `fruit`, `dairy`, `fat`, `other`
