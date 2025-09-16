# AD ASTRA - AI Document Analysis & Speech-Enabled Teaching Assistant
<img width="1624" height="1003" alt="Screenshot 2025-09-16 at 10 37 51 AM" src="https://github.com/user-attachments/assets/ae91f7e3-4854-4551-b586-bcf99f8fa04d" />

AD ASTRA is an advanced AI assistant designed for educational purposes, featuring real-time voice conversation, document analysis, and interactive learning tools.

## Features

### Core Capabilities
- **Intelligent Chat Interface**: Natural language conversation with advanced AI
- **Document Analysis**: Upload and analyze PDFs, text files, and other documents
- **Real-time Voice Conversation**: Talk directly to the AI using microphone input
- **Interactive Learning Tools**: Generate summaries, key points, and interactive quizzes

### Technical Highlights
- **WebRTC Integration**: Uses real-time communication for voice conversations
- **REST API Fallback**: Automatically switches to REST API when WebRTC isn't available
- **Voice Recognition**: Uses browser's speech recognition or WebRTC audio
- **Interactive MCQ Generation**: Creates styled, interactive multiple-choice quizzes

## Getting Started

### Prerequisites
- Node.js (v14+)
- npm or yarn
- Backend server running (see Backend Setup)

### Frontend Setup
1. Navigate to the frontend directory:
   ```
   cd frontend
   ```

2. Install dependencies:
   ```
   npm install
   ```
   or
   ```
   yarn install
   ```

3. Start the development server:
   ```
   npm run dev
   ```
   or
   ```
   yarn dev
   ```

4. Open your browser and visit `http://localhost:3000`

### Backend Setup
1. Navigate to the backend directory:
   ```
   cd backend
   ```

2. Install dependencies:
   ```
   npm install
   ```
   or if using Python:
   ```
   pip install -r requirements.txt
   ```

3. Start the backend server:
   ```
   npm start
   ```
   or if using Python:
   ```
   python app.py
   ```

## Usage Guide

### Chat Interface
- Type your message in the input field and press Enter or click the send button
- Use the preset buttons when analyzing documents to quickly generate different types of content

### Voice Input
1. Click the microphone button to activate voice input
2. Speak clearly - your voice will be transcribed to text
3. When in WebRTC mode, you'll get real-time responses with Alloy voice

### Document Analysis
1. Upload a document by clicking the upload button or drag and drop
2. Once uploaded, the document content will be processed
3. Use the preset buttons to:
   - Generate a summary
   - Extract key points
   - Create questions about the content
   - Explain complex concepts
   - Generate interactive multiple-choice questions

### WebRTC Mode vs. API Mode
- **RTC Mode**: Enables real-time voice conversation with Alloy voice
- **API Mode**: Uses REST API for communication (no voice output)

## Troubleshooting

### Connection Issues
- If WebRTC fails to connect, the system automatically falls back to REST API mode
- Check your microphone permissions if voice input doesn't work
- Ensure the backend server is running at the expected address

### Voice Recognition
- For best results, speak clearly in a quiet environment
- Some browsers may have limited speech recognition support
- Click anywhere on the page if you see "Autoplay blocked" message for voice output

## Architecture

The application consists of two main components:

### Frontend
- React/Next.js based UI
- WebRTC client for real-time communication
- Browser speech recognition integration
- Interactive UI components

### Backend
- Handles document processing and analysis
- Manages chat sessions and history
- Interfaces with AI models for responses
- Provides WebRTC signaling and ephemeral key generation

## License
[Your license information here]

## Acknowledgments
- Built with OpenAI technologies
- Uses WebRTC for real-time communication 
