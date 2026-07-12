# Use official Node.js LTS image
FROM node:20-alpine


RUN apk add --no-cache git


# Set working directory
WORKDIR /app

# Copy both package managers' lock files if they exist

COPY package.json ./

# Install dependencies using npm
RUN npm install


# Copy the rest of the application code
COPY . .

# Build the Next.js app
RUN npm run build

# Expose the port the app runs on
EXPOSE 3000

# Start the application
CMD [ "npm", "start" ]
