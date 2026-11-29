# Experiment 10: Push Project to GitHub

This experiment demonstrates initializing Git, ignoring sensitive/generated files with `.gitignore`, and pushing the Node.js + Express + MongoDB Student REST API (`Exp-9`) to GitHub.

## Steps Performed

1. **Create `.gitignore`:**
   ```gitignore
   node_modules/
   .env
   .DS_Store
   ```

2. **Initialize Git and create the initial commit:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Student REST API"
   git branch -M main
   ```

3. **Add the GitHub remote and push:**
   ```bash
   git remote add origin https://github.com/piyushforall/Full-Stack-Development.git
   git push -u origin main.
   ```

## Verification

```bash
git status
git log -1 --stat
git remote -v
git ls-remote origin
```

## Repository

- https://github.com/piyushforall/Full-Stack-Development.git
