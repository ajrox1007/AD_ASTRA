# AD ASTRA Setup Guide

This document provides detailed instructions for setting up and running the AD ASTRA application.

## System Requirements

- **Node.js**: v14.0.0 or higher
- **NPM**: v6.0.0 or higher (or Yarn v1.22.0+)
- **Browser**: Chrome, Firefox, or Edge with WebRTC support
- **Operating System**: Windows 10+, macOS 10.15+, or Linux

## Environment Setup

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/ad-astra.git
cd ad-astra
```

### 2. Setup Environment Variables

Create a `.env` file in the backend directory:

```bash
cd backend
touch .env
```

Add the following variables to your `.env` file:

```
PORT=8001
OPENAI_API_KEY=your_openai_api_key
ALLOWED_ORIGINS=http://localhost:3000
```

Note: You'll need a valid OpenAI API key with access to the GPT-4o model.

## Frontend Setup

### 1. Install Dependencies

```bash
cd ../frontend
npm install
```

### 2. Configure Frontend

The frontend is pre-configured to connect to the backend at `http://localhost:8001`. If you need to change this:

Edit `frontend/components/WebRTCChat.js` and update the API endpoints:

```javascript
// Around line 440
const response = await axios.post("http://localhost:8001/analyze_document", formData, {
```

```javascript
// Around line 1182
const response = await axios.post("http://localhost:8001/chat", requestBody, {
```

### 3. Start Development Server

```bash
npm run dev
```

The frontend will be available at `http://localhost:3000`.

## Backend Setup

### 1. Install Dependencies

```bash
cd ../backend
npm install
```

Or if using Python:

```bash
pip install -r requirements.txt
```

### 2. Start the Backend Server

For Node.js:

```bash
npm start
```

For Python:

```bash
python app.py
```

The backend server will run on port 8001 by default.

## WebRTC Configuration

The application uses WebRTC for real-time communication. To ensure proper functionality:

1. Make sure your browser allows microphone access
2. The backend and frontend must be on a secure context (HTTPS or localhost)
3. STUN servers should be accessible (configured by default)

## Testing the Installation

1. Open your browser and navigate to `http://localhost:3000`
2. You should see the AD ASTRA interface
3. Type a message and send it to test basic functionality
4. Click the microphone button to test voice input
5. Upload a test document to verify document analysis

## Troubleshooting

### Connection Issues

If you see "Connection not available. Using REST API fallback":

1. Check that the backend server is running
2. Verify that the OpenAI API key is valid
3. Ensure there are no network restrictions blocking WebRTC

### Voice Recognition Issues

If voice input isn't working:

1. Check browser microphone permissions
2. Try using Chrome if other browsers don't support speech recognition
3. Ensure you're in a quiet environment

### Document Upload Issues

If document upload fails:

1. Check that the file format is supported
2. Verify file size is reasonable (< 10MB recommended)
3. Check backend console for specific error messages

## Production Deployment

For production deployment, additional steps are recommended:

1. Build the frontend:
   ```bash
   cd frontend
   npm run build
   ```

2. Set up HTTPS for both frontend and backend
3. Configure proper CORS settings in the backend
4. Use environment variables for all configuration
5. Set up proper error logging and monitoring

## Local Development Tips

- Use the browser's developer console to monitor WebRTC connections
- Check the Network tab for API request/response details
- For backend debugging, monitor the console output for issues
- Test in incognito/private mode to avoid extension interference

## Updates and Maintenance

To update the application:

1. Pull the latest changes:
   ```bash
   git pull origin main
   ```

2. Install any new dependencies:
   ```bash
   cd frontend
   npm install
   cd ../backend
   npm install
   ```

3. Restart both frontend and backend servers 