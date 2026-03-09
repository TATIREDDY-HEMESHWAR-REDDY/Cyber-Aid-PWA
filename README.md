# CyberAid PWA (Progressive Web App)

## 🎯 Overview
CyberAid is a comprehensive Progressive Web Application (PWA) built to function seamlessly across mobile and desktop environments. It serves as a unified digital platform providing cyber hygiene guidance, incident reporting, and safety resources. 

## 🚀 Key Features
- **PWA Capabilities**: Installable directly to mobile home screens with offline capabilities via service workers.
- **Incident Reporting**: A secure form-based reporting system allowing users to log cyber incidents efficiently.
- **Resource Hub**: Interactive dashboard providing the latest cybersecurity advice and aid mechanisms.
- **Modern MERN Architecture**: Scalable Javascript backend directly integrated with a dynamic React interface.

## 🛠️ Technology Stack
- **Frontend**: React.js with Service Workers for PWA support.
- **Backend**: Node.js & Express.js.
- **Features**: RESTful Routing, Offline-first design principles.

## 💻 How to Run

### Backend API Server
1. Navigate into the `backend` folder and install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Start the express application:
   ```bash
   npm start
   # API will be running on your configured local port (e.g., http://localhost:5000)
   ```

### Frontend PWA Server
1. Open a new terminal and navigate to the `frontend` folder:
   ```bash
   cd frontend
   npm install
   ```
2. Launch the frontend React app:
   ```bash
   npm start
   # The application should automatically launch at http://localhost:3000
   ```
   *Note: To fully test PWA features locally, you may need to build the app and serve it over HTTPS or test using Lighthouse tools.*
