
# 🚀 Welcome to AI-vBrain backend

Welcome! This repository contains code and resources for the backend of the deployed AI-vBrain application.  
If you wish to work on and edit the backend, please follow the set up instructions below.

**Important** If you are going to be editing the backend, please follow the Git development best practices outlined in the second section of this README.

---

## 📦 Getting Started - Running Locally

### 1. **Clone the Repository**

```bash
git clone <YOUR-REPOSITORY-URL>
cd backend_v0
```

### 2. **Make a feature branch**

Before you make any changes, run
```bash 
git pull
git checkout "develop"
git pull
git branch "my_feature_name"
git checkout "my_feature_name"
```

to get up to date with the remote repository and start a new branch. See the Git Workflow Guidelines in the second section of this ReadMe.


### 3. **Download and Place Required Models**

Download the required models from the HPC. They must be in SavedModel format (the contents of the pickle files are in this format) and stored under model_name/1  .
Put them in the root directory of the repository under this file structure. 

backend_v0/    
└── saved_models_serving/    
&nbsp;&nbsp;├── ADC  
&nbsp;&nbsp;&nbsp;&nbsp;├──  1  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;├──  assets  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;├──  variables  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;keras_metadata.pb  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;saved_model.pb  
&nbsp;&nbsp;├── DWI  
&nbsp;&nbsp;&nbsp;&nbsp;├──  1  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;├──  assets  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;├──  variables  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;keras_metadata.pb  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;saved_model.pb  
&nbsp;&nbsp;├── FLAIR  
&nbsp;&nbsp;&nbsp;&nbsp;├──  1  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;├──  assets  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;├──  variables  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;keras_metadata.pb  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;saved_model.pb   
&nbsp;&nbsp;├── MRA_LATENT  
&nbsp;&nbsp;&nbsp;&nbsp;├──  1  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;...  
&nbsp;&nbsp;├── MRASAG  
&nbsp;&nbsp;&nbsp;&nbsp;├──  1  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;... 
&nbsp;&nbsp;├── PD  
&nbsp;&nbsp;&nbsp;&nbsp;├──  1  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;... 
&nbsp;&nbsp;├── SWI  
&nbsp;&nbsp;&nbsp;&nbsp;├──  1  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;... 
&nbsp;&nbsp;├── T2  
&nbsp;&nbsp;&nbsp;&nbsp;├──  1  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;... 
&nbsp;&nbsp;├── UB2  
&nbsp;&nbsp;&nbsp;&nbsp;├──  1  
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;... 
&nbsp;└── ...    


Also add  

backend_v0/    
└── saved_models/    
&nbsp;&nbsp;└── saved_mramodels/    
&nbsp;&nbsp;&nbsp;&nbsp;├── mra_model  

**Important!** Make sure these folders are "greyed-out" by Git and their directories are in the .gitignore.

### 4. **Configure Secrets**

This version of the backend is designed to load secrets in the way expected by a Docker compose file.  
All you need to do is create a folder secrets/ and add the following files.

backend_v0/    
└── secrets/    
&nbsp;&nbsp;├── SECRET_KEY.txt  
&nbsp;&nbsp;├── POSTGRES_PWD.txt  

SECRET_KEY.txt should contain only the value of the encryption secret key used for password management (take the one form the config.py file on the HPC).

POSTGRES_PWS.txt is only necessary if you are running the development project (see next step) with a Postgres database as a Docker Image. It can contain any password you choose for your local test database.

**Important!** The secrets folder is in the .gitignore so will not be uploaded to github, provided you have created it in the right place. Verify you have put the folder in the correct place by checking it is "greyed out" by git, and if not, add its directory to the .gitignore.   



### 5. **Dockerising and running with Docker**
The AI-vBrain web app must be ran with Docker.

Full documentation for installing Docker Desktop and configuring memory limits can be found in the [AI-vBrain Deployment Documentation](https://drive.google.com/drive/folders/1Zm0wLqZLTo7POMqQtlx-om8eY3WxptLF?usp=sharing)   -- please request access and read this document.   


**For local development with hot reload:**

1. Make sure you also have the frontend repository, so that you can make calls to the backend. Follow the ReadMe of the frontend, and make sure that in the .env file, NEXT_PUBLIC_DOMAIN is set to http://localhost:8000/   
2.  If it doesn't already exist create a .env file in the root of this repository, and set  
```bash
FRONTEND_DEV_REPO_PATH=<insert-path-to-your-local-repo-of-the-frontend>
```   

You also must copy all of the fields in the .env.example file into the .env file, and fill in the details. The necessary values can be found in [AI-vBrain Deployment Documentation](https://drive.google.com/drive/folders/1Zm0wLqZLTo7POMqQtlx-om8eY3WxptLF?usp=sharing)


3. **Quick start with hot reload (recommended for development):**
```bash
# Windows
.\dev-start.bat

# Linux/Mac
./dev-start.sh
```

**Or manually:**
```bash
docker compose -f docker-compose.dev.yml build backend
docker compose -f docker-compose.dev.yml build frontend
docker compose -f docker-compose.dev.yml up
```  

This will run a local version the complete application (frontend, backend, database, paralell worker management) inside a Docker project with **hot reload enabled**. 
You can access it at http://localhost:3000/login.

**Hot Reload Features:**
- Backend code changes in `./app/` automatically restart the FastAPI server
- Frontend code changes automatically trigger Next.js hot reload
- Worker code changes automatically restart Celery workers 



See the [AI-vBrain Deployment Documentation](https://drive.google.com/drive/folders/1Zm0wLqZLTo7POMqQtlx-om8eY3WxptLF?usp=sharing) for Troubleshooting documentation, particularly regarding the app crashing due to resource contraints. You may need to adjust some fields in the docker compose files to suit your set up.

**For deployment to AWS EC2 instance:**

1. When you are ready to deploy a new version that has been tested locally, go to your local frontend repo and change the .env file variables to point to the EC2 backend domain (http://scanner.ai-vbrain.com:8000/).
2. Rebuild the production-ready (GPU-enabled) frontend and backend images by running in this repo
```bash
docker compose build backend
docker compose build frontend
```  

3. See the [AI-vBrain Deployment Documentation](https://drive.google.com/drive/folders/1Zm0wLqZLTo7POMqQtlx-om8eY3WxptLF?usp=sharing) on how to push the production frontend and backend Docker images to the EC2 istance, SSH into the instance to pull the new images, and run the updated app in the cloud.


4. NOTE: the docker-compose.deploy.yml folder in this backend_v0 repo is designed to keep track of changes to the docker compose file held on the EC2. So if you make any changes to EC2 project deployment, make sure to copy them across to here for records.

5. If you have a local GPU with sufficient VRAM, you can try running the application on GPU locally, but will need to create a new Docker-compose which keeps the gpu version of tensorflow-serving (as in the docker-compose.deploy.yml), and has USE_GPU=True, but keeps the local Postgres database server from docker-compose.yml.




### 6. Inspecting Docker
You can use the command
```bash
docker stats
```   
to inspect the CPU and memory usage of each container service running, and see if any have crashed. 

# 🧠 Git Workflow Guidelines

Welcome to our development workflow! Follow these instructions to help maintain a clean, consistent, and reliable codebase across all contributors.

---

## 🌿 Branch Strategy

- `main`: Contains **production-ready** code. Changes here should be stable and deployable.
- `develop`: Used for **integrating tested features**. Features are merged into this branch when complete and reviewed.
- Direct changes to `main` or `develop` are **not allowed** - you must ALWAYS make sure you are in a new feature branch before making changes to the code.

---

## 🛠️ Workflow Steps

Once you are in your local repo and want to change the code, follow these steps.

1. **Start from `develop`**
   ```bash
   git checkout develop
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
   - Open a PR from `your-feature-name` → `develop`. You must make sure the PR is between these two branches.
   - Add a clear title and description
   - Assign reviewers if needed

8. **Review & Merge**
   - The main developer will review and merge approved PRs into `develop`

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

