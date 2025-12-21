#!/bin/bash

# Function to kill processes on exit
cleanup() {
    echo "Stopping servers..."
    kill $(jobs -p) 2>/dev/null
    exit
}

# Function to free up ports
free_ports() {
    echo "Checking for ports in use..."
    
    # Kill process on port 8000 (Backend)
    PID_8000=$(lsof -ti:8000)
    if [ ! -z "$PID_8000" ]; then
        echo "Killing existing process on port 8000 (PID: $PID_8000)..."
        kill -9 $PID_8000
    fi

    # Kill process on port 5173 (Frontend)
    PID_5173=$(lsof -ti:5173)
    if [ ! -z "$PID_5173" ]; then
        echo "Killing existing process on port 5173 (PID: $PID_5173)..."
        kill -9 $PID_5173
    fi
}

# Trap SIGINT (Ctrl+C)
trap cleanup SIGINT

# Free up ports before starting
free_ports

echo "Starting Backend (Django)..."
cd backend
python manage.py runserver 0.0.0.0:8000 &
BACKEND_PID=$!
cd ..

echo "Starting Frontend (Vite)..."
npm run dev &
FRONTEND_PID=$!

echo "Both servers are running."
echo "Backend: http://localhost:8000"
echo "Frontend: http://localhost:5173"
echo "Press Ctrl+C to stop."

# Wait for process to exit
wait
