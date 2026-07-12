#!/bin/bash
echo "Starting AI-vBrain development environment (fast start)..."
echo

# Stop existing containers
echo "Stopping existing containers..."
docker compose -f docker-compose.dev.yml down

echo
echo "Starting all services (using existing images)..."
docker compose -f docker-compose.dev.yml up

echo
echo "Development environment stopped."