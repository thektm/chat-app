# Chat App Frontend MVP

A premium, production-minded frontend MVP for a 1-to-1 chat application built with Next.js 15, React 19, and TypeScript. This app uses mock data and HTTP API calls for messaging functionality.

## Features

- Single-page application with custom navigation (no Next.js routing)
- GSAP-based screen transitions
- Mock authentication and real-time chat simulation
- Responsive design with Tailwind CSS
- Dark mode support
- Accessible components

## Tech Stack

- Next.js 15
- React 19
- TypeScript
- Tailwind CSS v4
- GSAP for animations
- Framer Motion for micro-interactions
- BroadcastChannel for mock real-time communication

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the development server:
   ```bash
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

- Login with username `user1` and password `pass`
- View your chats
- Click on a chat to open it
- Send messages (simulated real-time)
- Access settings from the chats screen

## Project Structure

- `src/AppContainer.tsx`: Main SPA container
- `src/contexts/`: React contexts for state management
- `src/screens/`: Screen components
- `src/lib/`: Utilities and mock data
- `src/styles/`: Styling files

## Mock Data

The app uses seeded mock data for users, chats, and messages. Real-time events are simulated using BroadcastChannel.

## Future Integration

This frontend is designed to easily integrate with the Django backend by swapping mock API calls with actual fetch requests. WebSocket functionality can be added back if real-time messaging is required.

## Scripts

- `npm run dev`: Start development server
- `npm run build`: Build for production
- `npm run start`: Start production server
- `npm run lint`: Run ESLint
