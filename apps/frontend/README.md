
# 🚀 Welcome to AI-vBrain frontend

Welcome! This repository contains code and resources for the fronted of the deployed AI-vBrain application.  

This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

If you wish to work on and edit the frontend, please follow the set up instructions below.

---

## 📦 Getting Started

### 1. **Clone the Repository (make sure your git account is invited to the repo first)**

```bash
git clone <YOUR-REPOSITORY-URL>
cd mri-scanner-frontend
```

### 2. **Before making changes or updating installed modules, create and move into a new branch**

See the Git Workflow Guidelines in the next sections.  

### 3. **Configure Environment Variables**

Sensitive settings (e.g. secret keys, domain names) are handled via environment variables.

- Copy the example environment file:
```bash
cp .env.example .env
```
- Open .env and fill in the required values

CAUTION: do not edit env.example. Make sure anything sensitive you enter into the repository is in .env, or in another file which is explicitly ignored in the .gitignore

The domain name of the backend needs to be set in an .env file under the variable NEXT_PUBLIC_DOMAIN.  
If you are running the backend on the same PC, the domain will be http(s)://localhost:8000/  
If you are containerising the applciation for deployment, this needs to be http://the-deployed-backend-domain:8000/


##  Running with Docker

If you need to test the frontend with the backend, the recommended method is to run the full application as a Docker project.

Go to the ai-vbrain backend_v0 repository and follow the instructions in the ReadMe there to learn how to do this.

##  Running without Docker

If you are purely making frontend edits, or have a correct backend running at a public API which you entered into the .env file in step 2, you can run a quick development server locally.

### 1. **Make sure Node and npm are installed**
You can use a package manager like nvm if you use different Node versions for multiple projects.  
Otherwise download an installer ['here'](https://nodejs.org/en/download).  
You will want to re-start VS-Code or any other IDE after it is installed.  
Run 
```bash
npm -v
```  
to check the install was successful.



### 2. **Install dependencies**
Inside the respository folder, run
```bash
npm install
```


### 3. **Run the development server**
Use the following command to run the backend at https://localhost:3000
```bash
npm run dev
```  

# 🧠 Git Workflow Guidelines

Welcome to our development workflow! Follow these instructions to help maintain a clean, consistent, and reliable codebase across all contributors.

---

## 🌿 Branch Strategy

- `main`: Contains old **vercel-deployed** code. We won't touch this for now.
- `staged`: Contains **production-ready** code. Changes here should be stable and deployable.
- `dev`: Used for **integrating tested features**. Features are merged into this branch when complete and reviewed.
- Direct changes to `main`, `staged` or `dev` are **not allowed** - you must ALWAYS make sure you are in a new feature branch before making changes to the code.

---

## 🛠️ Workflow Steps

Once you are in your local repo and want to change the code, follow these steps.

1. **Start from `dev`**
   ```bash
   git checkout dev
   git pull
   ```

2. **Create your feature branch and move into it**
   ```bash
   git branch your-feature-name
   git checkout your-feature-name
   ```

3. **Make your changes**  
   Write clean, modular code. Each feature branch should implement a small, complete, working change which achieves one thing (not many unrelated things). Commit only working and completed features.

4. **Check for large files or secrets that are not in the .gitignore**
    You must never commit your local branch if it containes large files or secrets which are not ignored by git. Files and folders which are ignored by git should be "greyed out" in VS code, and explictly mentioned in the .gitignore file. If they are not, add them to .gitignore before committing.

5. **Add & commit changes once the feature is complete**
   ```bash
   git add .
   git commit -m "Add descriptive message about the feature"
   ```

6. **Push your feature branch to the remote repository**
   ```bash
   git push -u origin your-feature-name
   ```

7. **Create a Pull Request**  
   - Open a PR from `your-feature-name` → `dev`. You must make sure the PR is between these two branches.
   - Add a clear title and description
   - Assign reviewers if needed

8. **Review & Merge**
   - The main developer will review and merge approved PRs into `dev`, and then move things in to `staged` when deployment ready.

---

## 📋 Best Practices

### 💡 Pull Often
- Always `git pull` before starting work to avoid conflicts.
- Pull before creating a PR to ensure your branch is up to date.

### 🧼 Push Purposefully
- Push when you have complete, working features.
- Avoid pushing broken or experimental code directly.

### 🎯 Commit Messages
- Use descriptive messages:
  - ✅ Good: `Add responsive layout to dashboard`
  - ❌ Bad: `Fix stuff`

### 🚫 Avoid
- Committing generated files (e.g. `.DS_Store`, `node_modules`)
- Large commits with multiple unrelated changes


Happy coding! 🎉 Let’s keep things clean, simple, and scalable.





# Learn More


This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## 🚀 Deploy on Google Cloud Platform (GCP)

This application is deployed on **Google Cloud Platform** using **Cloud Run** for containerized deployment.

### Deployment Overview

The application was migrated from AWS to GCP and uses the following services:

- **Cloud Run**: Hosts the containerized Next.js frontend
- **Container Registry/Artifact Registry**: Stores Docker images
- **Cloud Build**: Automates the build and deployment pipeline

### Deployment Steps

1. **Build the Docker image**
   ```bash
   docker build -t gcr.io/YOUR-PROJECT-ID/ai-vbrain-frontend:latest .
   ```

2. **Push to Google Container Registry**
   ```bash
   docker push gcr.io/YOUR-PROJECT-ID/ai-vbrain-frontend:latest
   ```

3. **Deploy to Cloud Run**
   ```bash
   gcloud run deploy ai-vbrain-frontend \
     --image gcr.io/YOUR-PROJECT-ID/ai-vbrain-frontend:latest \
     --platform managed \
     --region asia-east2 \
     --allow-unauthenticated
   ```

### Environment Variables for Production

Make sure to set the following environment variables in Cloud Run:

- `NEXT_PUBLIC_DOMAIN`: Backend API URL (e.g., `https://api.ai-vbrain.com/`)
- `NEXT_PUBLIC_HOST`: Backend host
- `NEXT_PUBLIC_SERVERSIDE_API`: Server-side API URL for middleware validation

### Continuous Deployment

The project uses Cloud Build for automated deployments. The `cloudbuild.yaml` file defines the build and deployment pipeline.

For more details on GCP deployment, see the [Cloud Run documentation](https://cloud.google.com/run/docs).
