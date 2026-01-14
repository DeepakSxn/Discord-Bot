# Upgrade Notes - Next.js 15 & React 19

## Changes Made

1. **Updated Next.js**: `14.0.0` → `15.1.6`
2. **Updated React**: `18.2.0` → `19.0.0`
3. **Updated Supabase**: `2.38.0` → `2.47.10`
4. **Added `jsconfig.json`**: Configured path aliases (`@/*` → `./*`)
5. **Fixed imports**: All API routes now use `@/lib/...` instead of relative paths
6. **Updated `next.config.js`**: Removed explicit `env` config (automatic in Next.js 15)

## Breaking Changes to Watch

### React 19
- React 19 has some breaking changes, but our code should be compatible
- If you see warnings about deprecated APIs, update accordingly

### Next.js 15
- Environment variables are automatically available (no need for `env` in config)
- Server Components are the default (we're using Client Components where needed with `'use client'`)

## Installation

After pulling these changes:

```bash
cd admin-web
rm -rf node_modules package-lock.json
npm install
npm run dev
```

## Verification Checklist

- [x] `jsconfig.json` created with path aliases
- [x] All API routes use `@/lib/...` imports
- [x] `next.config.js` updated for Next.js 15
- [x] Package versions updated to latest
- [ ] Test `/api/agents` endpoint
- [ ] Test `/api/knowledge` endpoint
- [ ] Test agent creation/editing
- [ ] Test PDF upload
