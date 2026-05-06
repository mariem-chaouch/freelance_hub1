# Vercel Deployment Checklist

## Missing Vercel Config & Environment

- [ ] Create `frontend/vercel.json` with build config (www output)
- [ ] Update `frontend/src/environments/environment.prod.ts` with production API URL
- [ ] Create `frontend/.vercelignore`
- [ ] Commit changes to Git
- [ ] Run `vercel --prod` from `frontend/` directory
