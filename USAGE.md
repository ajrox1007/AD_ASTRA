# AD ASTRA User Guide

This guide explains how to use all the features of the AD ASTRA application effectively.

## Basic Interaction

### Starting a Conversation

1. When you first open AD ASTRA, you'll see a welcome message from the AI assistant.
2. Type your message in the input field at the bottom of the screen and press Enter or click the send button.
3. The assistant will respond to your query in the chat interface.

### Understanding the Interface

The interface consists of several key areas:

- **Header Bar**: Shows the AD ASTRA logo and mode controls
- **Chat Area**: Displays the conversation history
- **Document Panel**: Shows uploaded document content (when available)
- **Input Area**: For typing messages and accessing controls
- **Mode Indicators**: Show current status (API Mode, Voice Mode, etc.)

## Document Analysis

### Uploading Documents

There are two ways to upload documents:

1. **Drag and Drop**:
   - Simply drag a supported file (PDF, DOCX, TXT) and drop it into the chat area
   - A blue overlay will appear when you're dragging over the drop area

2. **Click to Upload**:
   - Click the upload button (cloud icon) next to the message input
   - Select a file from your file browser

### Working with Documents

Once a document is uploaded:

1. The document panel will appear showing document content
2. You'll see quick-action buttons for common analyses:
   - **SUMMARIZE**: Generate a concise summary
   - **KEY_POINTS**: Extract the most important points
   - **QUESTIONS**: Generate questions about the content
   - **CONCEPTS**: Explain complex terms or concepts
   - **MCQ.TEST**: Create interactive multiple-choice questions

3. You can also ask specific questions about the document in the chat input

### Interactive MCQ Tests

When you generate MCQ tests:

1. Each question will be displayed with multiple-choice options
2. Click an answer to select it
3. The system will indicate if your answer is correct or incorrect
4. If incorrect, the correct answer will be highlighted
5. Results are remembered during your session

## Voice Features

### Using Voice Input

To use voice input:

1. Click the microphone button in the input area
2. When the button turns red, it's actively listening
3. Speak clearly and at a normal pace
4. The system will automatically detect pauses in speech
5. After a pause, your transcribed message will be sent
6. To stop recording manually, click the microphone button again

### Real-time Voice Conversation (WebRTC Mode)

To use real-time voice conversation:

1. Make sure you're in RTC Mode (toggle in the header if needed)
2. Click the microphone button to activate voice mode
3. When the "VOICE.ON" indicator appears, you can speak naturally
4. The AI will respond with both text and voice (using Alloy voice)
5. The conversation will flow naturally like talking to a person
6. You can interrupt the AI's response by speaking

## Switching Modes

### API Mode vs. RTC Mode

AD ASTRA has two primary operating modes:

1. **API Mode**:
   - Text-only communication
   - Uses standard REST API
   - More reliable but less interactive
   - Best for document analysis and complex queries
   - Toggle on by clicking "API.MODE" in the header

2. **RTC Mode** (WebRTC):
   - Enables real-time voice conversation
   - Uses WebRTC for low-latency communication
   - More interactive experience
   - Toggle on by clicking "RTC.MODE" in the header

If WebRTC fails to connect, the system will automatically switch to API Mode.

## Advanced Features

### Document Management

- Toggle the document panel on/off using the "SHOW.DOC"/"HIDE.DOC" button
- The document remains in context even when the panel is hidden
- Upload a new document at any time to switch context

### Conversation Management

- Conversations are maintained within a session
- The assistant remembers previous context
- Long documents are summarized in the interface but fully analyzed in the background

### Error Recovery

If you encounter connection issues:

1. The error will be displayed at the bottom of the screen
2. The system will automatically try to recover
3. If using voice, you can click the microphone again to retry
4. If problems persist, try switching to API Mode

## Example Workflows

### Educational Document Analysis

1. Upload a textbook chapter or academic paper
2. Ask for a summary: "Summarize this document"
3. Request key concepts: "What are the main concepts in this document?"
4. Generate study materials: "Create a set of questions to test understanding"
5. Create an interactive quiz: "Generate multiple choice questions based on this content"

### Voice-Based Learning

1. Switch to RTC Mode
2. Click the microphone to start voice conversation
3. Ask questions naturally: "Can you explain quantum computing?"
4. Follow up with deeper questions based on responses
5. Request the AI to expand on complex topics

### Document Comparison

1. Upload a document
2. Ask specific questions about it
3. Upload a different document
4. Ask comparative questions: "How does this document differ from the previous one?"
5. Request synthesis: "Combine the key ideas from both documents"

## Keyboard Shortcuts

- **Enter**: Send message
- **Shift+Enter**: Add new line in message
- **Esc**: Cancel current voice input

## Best Practices

- Use clear, specific questions for best results
- For document analysis, give the AI time to process before asking questions
- When using voice, speak clearly and in complete sentences
- Use API Mode for complex document analysis
- Use RTC Mode for interactive conversation and tutoring
- Try the preset buttons for quick document insights 