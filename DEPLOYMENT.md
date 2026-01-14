# Deployment Guide

This guide covers deploying both the Discord bot (backend) and admin web interface (frontend).

## Frontend Deployment (Admin Web) - Vercel

The admin web interface is a Next.js app and can be deployed to Vercel.

### Prerequisites
- Vercel account (free tier works)
- GitHub/GitLab/Bitbucket account (for connecting to Vercel)

### Steps

1. **Push your code to GitHub:**
   ```bash
   cd admin-web
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin <your-github-repo-url>
   git push -u origin main
   ```

2. **Deploy to Vercel:**
   - Go to https://vercel.com
   - Click "Add New Project"
   - Import your GitHub repository
   - Set **Root Directory** to `admin-web`
   - Configure environment variables:
     ```
     NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
     SUPABASE_SERVICE_KEY=your_supabase_service_key
     ADMIN_EMAIL=admin@example.com
     ADMIN_PASSWORD=your_admin_password
     ```
   - Click "Deploy"

3. **After deployment:**
   - Your admin console will be live at `https://your-project.vercel.app`
   - Vercel automatically deploys on every push to main branch

### Alternative: Manual Vercel CLI Deployment
```bash
cd admin-web
npm install -g vercel
vercel login
vercel
# Follow prompts, set environment variables when asked
```

---

## Backend Deployment (Discord Bot)

Discord bots need to run continuously. Here are the best options:

### Option 1: Railway (Recommended - Easy & Free Tier)

**Why Railway:**
- Free tier: $5/month credit (usually enough for a bot)
- Easy setup, auto-deploys from GitHub
- Built-in environment variables
- Auto-restarts on crash

**Steps:**

1. **Create Railway account:**
   - Go to https://railway.app
   - Sign up with GitHub

2. **Create new project:**
   - Click "New Project"
   - Select "Deploy from GitHub repo"
   - Choose your repository
   - Railway will detect Node.js automatically

3. **Configure:**
   - Set **Root Directory** to `.` (root of your bot project, not admin-web)
   - Add environment variables in Railway dashboard:
     ```
     DISCORD_TOKEN=your_discord_token
     OPENAI_API_KEY=your_openai_key
     SUPABASE_URL=your_supabase_url
     SUPABASE_SERVICE_KEY=your_supabase_service_key
     AI_API_URL=https://api.openai.com/v1/chat/completions
     AI_MODEL=gpt-3.5-turbo
     ```
   - Set **Start Command** to: `npm start`

4. **Deploy:**
   - Railway will auto-deploy
   - Check logs to ensure bot connects to Discord

### Option 2: Render (Free Tier Available)

**Steps:**

1. Go to https://render.com
2. Create new **Web Service**
3. Connect GitHub repository
4. Configure:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment:** Node
5. Add environment variables (same as Railway)
6. Deploy

**Note:** Free tier sleeps after 15 min inactivity. Upgrade to paid for 24/7 uptime.

### Option 3: DigitalOcean App Platform

**Steps:**

1. Go to https://cloud.digitalocean.com
2. Create new App
3. Connect GitHub repository
4. Configure:
   - **Type:** Web Service
   - **Build Command:** `npm install`
   - **Run Command:** `npm start`
5. Add environment variables
6. Deploy

**Pricing:** ~$5/month for basic plan

### Option 4: VPS (Most Control)

**Providers:**
- DigitalOcean Droplet ($6/month)
- Linode ($5/month)
- AWS EC2 (pay-as-you-go)
- Hetzner (€4/month)

**Steps:**

1. **Create VPS:**
   - Ubuntu 22.04 LTS recommended
   - Minimum: 1GB RAM, 1 CPU

2. **SSH into server:**
   ```bash
   ssh root@your-server-ip
   ```

3. **Install Node.js:**
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```

4. **Install PM2 (Process Manager):**
   ```bash
   sudo npm install -g pm2
   ```

5. **Clone and setup bot:**
   ```bash
   git clone <your-repo-url>
   cd bot
   npm install
   ```

6. **Create `.env` file:**
   ```bash
   nano .env
   # Add all environment variables
   ```

7. **Start with PM2:**
   ```bash
   pm2 start src/index.js --name discord-bot
   pm2 save
   pm2 startup  # Auto-start on server reboot
   ```

8. **Monitor:**
   ```bash
   pm2 logs discord-bot
   pm2 status
   ```

### Option 5: Heroku (Legacy - Not Recommended)

Heroku removed free tier, but still works:
- Go to https://heroku.com
- Create new app
- Connect GitHub
- Add environment variables
- Deploy

**Pricing:** ~$7/month for basic dyno

---

## Environment Variables Checklist

### Backend (Discord Bot)
```
DISCORD_TOKEN=your_discord_bot_token
OPENAI_API_KEY=your_openai_api_key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key
AI_API_URL=https://api.openai.com/v1/chat/completions (optional)
AI_MODEL=gpt-3.5-turbo (optional)
```

### Frontend (Admin Web)
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_admin_password
```

---

## Recommended Setup

**Best for beginners:**
- **Frontend:** Vercel (free, easy)
- **Backend:** Railway (free tier, auto-deploy)

**Best for production:**
- **Frontend:** Vercel (free tier is great)
- **Backend:** Railway paid ($5/month) or VPS with PM2 ($6/month)

---

## Post-Deployment Checklist

### Backend:
- [ ] Bot appears online in Discord
- [ ] Can respond to mentions
- [ ] Database connections working
- [ ] Logs show no errors
- [ ] Auto-restart on crash (PM2/Railway)

### Frontend:
- [ ] Admin console loads
- [ ] Can login with password
- [ ] Can view/edit agent configs
- [ ] Can upload PDFs
- [ ] Can view running chats

---

## Troubleshooting

### Bot not connecting:
- Check `DISCORD_TOKEN` is correct
- Check bot has proper Discord permissions
- Check server logs for errors

### Frontend not loading:
- Check environment variables in Vercel
- Check browser console for errors
- Verify Supabase URL is correct

### Database errors:
- Verify Supabase URL and service key
- Check database migrations ran
- Verify tables exist in Supabase

---

## Cost Estimate

**Free Tier Setup:**
- Frontend (Vercel): $0/month
- Backend (Railway free tier): $0/month (if under $5 credit)
- Supabase: $0/month (free tier: 500MB database, 1GB storage)
- **Total: $0/month** (for small-scale usage)

**Production Setup:**
- Frontend (Vercel): $0/month (free tier is generous)
- Backend (Railway): $5/month or VPS: $6/month
- Supabase: $0-25/month (depends on usage)
- **Total: ~$5-30/month**
