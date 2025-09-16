# AD ASTRA Components

This document explains the key components of the AD ASTRA application and how they interact with each other.

## Core Components

### WebRTCChat Component

The central component of the frontend application, responsible for:

- Managing the chat interface
- Handling WebRTC communication for real-time voice
- Processing document uploads
- Managing the conversation state
- Providing voice input/output capabilities

#### Key Features:

- **Real-time Voice Processing**: Implements WebRTC for bidirectional audio streaming with Alloy voice model
- **Speech Recognition**: Utilizes browser's SpeechRecognition API with pause detection
- **Document Handling**: Provides drag-and-drop and click-to-upload functionality
- **Interactive UI Elements**: Displays chat messages, typing indicators, and voice status
- **API Fallback**: Automatically falls back to REST API when WebRTC fails
- **Microphone Management**: Handles microphone access, enabling/disabling based on mode

#### State Management:

- Tracks connection status, messages, input state, and processing status
- Manages WebRTC peer connection and data channel
- Controls speech recognition and voice modes
- Handles error states and recovery

### Backend Services

The backend consists of several key services:

1. **Document Analysis Service**:
   - Processes uploaded documents (PDF, DOCX, TXT)
   - Extracts text content for AI analysis
   - Returns structured data about the document

2. **Chat Service**:
   - Handles non-WebRTC chat communication
   - Maintains session state for conversations
   - Interfaces with AI models to generate responses

3. **WebRTC Signaling Service**:
   - Generates ephemeral keys for secure WebRTC connections
   - Facilitates WebRTC handshaking and connection establishment
   - Manages voice mode settings for real-time communication

## Component Interactions

### Frontend to Backend Communication

1. **Document Upload Flow**:
   - User uploads document via UI
   - Document sent to backend for processing
   - Backend extracts text and returns content
   - Frontend displays document and enables analysis options

2. **Chat Communication Flow**:
   - In REST API mode:
     - Messages sent via HTTP requests
     - Responses received and displayed in UI
   - In WebRTC mode:
     - Data channel used for text messages
     - Audio streaming for voice input/output
     - Real-time response generation

### Voice Processing Pipeline

1. **Voice Input**:
   - User activates microphone via UI button
   - Audio captured using browser APIs or WebRTC
   - In WebRTC mode, audio sent directly to AI
   - In fallback mode, speech recognition transcribes to text

2. **Voice Output** (WebRTC mode only):
   - AI generates response with voice
   - Audio streamed back via WebRTC
   - Played through browser audio element

## UI Components

### Message Display

- Renders assistant and user messages with appropriate styling
- Formats markdown-like syntax including:
  - Headers, bold, italic
  - Bullet points and numbered lists
  - Code blocks

### MCQ Generation

- Transforms text-based multiple choice questions into interactive components
- Provides real-time feedback on selected answers
- Shows correct answers after selection
- Implements custom styling and interactions via injected JavaScript

### Document Panel

- Shows document content for reference
- Provides quick-action buttons for common document analysis tasks
- Allows collapsing/expanding for better use of screen space

### Input Controls

- Text input field for typing messages
- Microphone button for voice input
- Upload button for documents
- Send button for submitting messages

## Technical Implementation Details

### WebRTC Implementation

- Uses RTCPeerConnection for establishing connections
- Creates data channel for text-based communication
- Adds audio tracks for voice streaming
- Implements STUN servers for NAT traversal
- Handles connection lifecycle and error recovery

### Voice Mode Configuration

```javascript
// Voice mode configuration
channel.send(JSON.stringify({
  type: "session.update",
  session: {
    input_modes: ["audio", "text"],
    output_modes: ["audio", "text"],
    voice: "alloy",
    turn_detection: {
      type: "semantic_vad",
      eagerness: "high",
      create_response: true,
      interrupt_response: true
    }
  }
}));
```

### Speech Recognition Implementation

- Uses Web Speech API with continuous recognition
- Implements pause detection for natural conversation flow
- Automatically stops after extended silence
- Restarts recognition after processing to maintain conversation 