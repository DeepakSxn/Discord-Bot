# Environment Variables

Copy these to your `.env` file in the `admin-web` directory:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_supabase_service_role_key

# Admin Authentication
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_secure_password_here
```

## Required Variables

- `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL (starts with `https://`)
- `SUPABASE_SERVICE_KEY` - Your Supabase service role key (⚠️ Keep this secret!)
- `ADMIN_EMAIL` - Email address for admin login
- `ADMIN_PASSWORD` - Password for admin login

## Security Notes

- Never commit `.env` file to Git
- Use strong passwords in production
- Consider using environment variable management in your hosting platform (Vercel, etc.)
