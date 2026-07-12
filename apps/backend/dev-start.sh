#!/bin/bash

echo "Starting AI-vBrain development environment with hot reload..."
echo

# Stop and remove existing containers
echo "Stopping existing containers..."
docker compose -f docker-compose.dev.yml down

# Build the development images
echo "Building backend with hot reload..."
docker compose -f docker-compose.dev.yml build backend

echo "Building frontend with hot reload..."
docker compose -f docker-compose.dev.yml build frontend

echo "Building worker..."
docker compose -f docker-compose.dev.yml build worker

echo
echo "Starting all services..."
docker compose -f docker-compose.dev.yml up

echo
echo "Development environment stopped."